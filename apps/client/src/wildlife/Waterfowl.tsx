// The mallards and swans on the lakes near the player (waterfowl.ts): on the waves as the boats are, a draw call a model there is in view. They keep out of the
// way of whoever swims or rides by, each page's own birds of its own player.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { Color, Euler, Frustum, Group, Matrix4, Quaternion, Sphere, Vector3, type Camera } from 'three';
import { parseTileId } from '@elmhood/protocol';
import { synth } from '../ambience/synth.ts';
import { way as boatWay } from '../boat/route.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { environment } from '../sky/environment.ts';
import { me } from '../state.ts';
import { BATHS } from '../swim/places.ts';
import { track } from '../waterski/track.ts';
import { light, waterAt } from '../world/light/state.ts';
import { heightAt } from '../world/terrain.ts';
import { surfaceAt } from '../world/water/surface.ts';
import { lakesOfTile } from '../world/water/townWater.ts';
import { tileData } from '../world/tileIndex.ts';
import { WHITE, Pool } from './pool.ts';
import { flockIn, fowlPose, liveFowl, newFowlPose, type Bird, type Flock, type Water } from './waterfowl.ts';
import { DOWN, drakeGeometry, fowlMaterial, henGeometry, swanGeometry } from './waterfowlModel.ts';

const OFF = new URLSearchParams(location.search).get('deer') === 'off';
/** Drawn within this of the player (m), and so far they keep from them. */
const VIEW = 170, AWAY = 4.5;
const CELL = 250;

/** Where boats and skiers go, and the jetties: every few metres of them. */
let lanes: [number, number][] | null = null;
function busy(x: number, z: number, r: number): boolean {
    if (!lanes) {
        lanes = [];
        for (const l of [boatWay(), track()]) for (let i = 0; i < l.n; i += 3) lanes.push([l.x[i]!, l.z[i]!]);
        for (const b of BATHS) for (const d of b.decks) for (let s = 0; s <= d.len; s += 2) lanes.push([d.x - Math.sin(d.yaw) * s, d.z - Math.cos(d.yaw) * s]);
    }
    return lanes.some((p) => Math.abs(p[0] - x) < r && Math.abs(p[1] - z) < r && Math.hypot(p[0] - x, p[1] - z) < r);
}
const water: Water = {
    level: waterAt, busy,
    depth: (x, z) => { const l = waterAt(x, z), g = heightAt(x, z); return g === null ? null : l === null ? -1 : l - g; },
};
const baths = BATHS.map((b): [number, number] => { const d = b.decks[b.decks.length - 1]!; return [d.x - Math.sin(d.yaw) * d.len, d.z - Math.cos(d.yaw) * d.len]; });

const voice = synth({ tone: 0.1, hiss: 0.1 });
let quacked = 0;
/** A few quacks now and then from a flock near by, lower for a swan's grunt. */
function quack(kind: Flock['kind'], d: number, now: number) {
    if (now < quacked) return;
    quacked = now + 18 + Math.random() * 40;
    const g = 0.1 * (1 - d / 40);
    if (g > 0) for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) voice.tone(kind === 'swan' ? 210 : 330 - 12 * i, kind === 'swan' ? 0.4 : 0.16, g, 'sawtooth', i * (kind === 'swan' ? 0.7 : 0.24), 0.8);
}

export const Waterfowl = component((ctx) => {
    const root = new Group();
    root.name = 'waterfowl';
    const pools: Partial<Record<Bird['model'], Pool>> = {}, make = { drake: drakeGeometry, hen: henGeometry, swan: swanGeometry };
    const poolOf = (m: Bird['model']) => (pools[m] ??= new Pool(make[m](), fowlMaterial, root, 24, false));
    const flocks = liveFowl;
    const three = useThree(), frustum = new Frustum(), view = new Matrix4(), ball = new Sphere(new Vector3(), 14);
    const pose = newFowlPose(), m = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ'), p = new Vector3(), s = new Vector3(), slope = { dx: 0, dz: 0 };
    const tint: Record<Bird['model'], Color> = DOWN;
    let sync = 0;

    if (!OFF) useTimedFrame('sjöfågel', (_, rawDt) => {
        sync += Math.min(rawDt, 0.1);
        if (sync > 0.25) {
            sync = 0;
            const here = (id: string) => light.shown.has(id) || (tileData.has(id) && !!lakesOfTile(id)?.length);
            for (const id of flocks.keys()) if (!here(id)) flocks.delete(id);
            // one cell a time: it looks at the ground in some thousand places
            for (const id of [...light.shown, ...tileData.keys()]) if (!flocks.has(id) && here(id)) {
                const { tx, ty } = parseTileId(id);
                flocks.set(id, flockIn(id, tx * CELL, -(ty + 1) * CELL, Number(environment.date.slice(5, 7)), water, baths));
                break;
            }
        }
        const cam = three.camera as unknown as Camera, t = serverNow() / 1000, px = me.position.x, pz = me.position.z;
        frustum.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
        for (const f of flocks.values()) {
            if (!f) continue;
            const far = Math.hypot(f.x - px, f.z - pz);
            if (far < 40) quack(f.kind, far, t);
            if (far > VIEW || !frustum.intersectsSphere((ball.center.set(f.x, f.level, f.z), ball))) continue;
            f.birds.forEach((b, i) => {
                fowlPose(f, i, t, pose);
                let { x, z } = pose;
                const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
                if (d < AWAY && d > 0.01) { x += (dx / d) * (AWAY - d) * 0.7; z += (dz / d) * (AWAY - d) * 0.7; }
                const y = f.level + surfaceAt(x, z, t, 1.5, f.level, slope);
                // over with its head down, about its middle; else on the slope of the water
                e.set(-1.35 * pose.dabble + 0.5 * (slope.dx * Math.sin(pose.yaw) + slope.dz * Math.cos(pose.yaw)), pose.yaw, 0);
                q.setFromEuler(e);
                poolOf(b.model).push(m.compose(p.set(x, y - 0.03 * pose.dabble, z), q, s.setScalar(b.size)), b.young ? tint[b.model] : WHITE);
            });
        }
        for (const o of Object.values(pools)) o.flush();
    });
    ctx.onUnmounted(() => { for (const o of Object.values(pools)) o.dispose(); flocks.clear(); });
    return () => <primitive object={root} />;
});
