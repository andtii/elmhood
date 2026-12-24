// The monster truck track in the world (depot.ts, track.ts): a floor of packed earth, the jumps, the crushed
// cars, the tyres round it and the sign over the way in. Made once the ground under it is there and the player
// is within reach; let go farther off. What a truck drives on or into is solid: the jumps, the wrecks, the
// tyres, the sign's posts.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import type RAPIER from '@dimforge/rapier3d-compat';
import { BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { onTick } from '../physics/loop.ts';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { inFrame, onTrack, TRACK } from './depot.ts';
import { JUMPS, tyres, WRECK, WRECKS, type Jump } from './track.ts';

/** Made within this distance of the track's middle (m), let go beyond the second. */
const MAKE = 320, DROP = 420;
const EARTH = '#7a5a3c', RAMP = '#8a6a48', TYRE = '#1d1d1f';

function painted(g: BufferGeometry, c: string): BufferGeometry {
    const n = g.toNonIndexed(), col = new Color(c), k = n.getAttribute('position').count, a = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    n.setAttribute('color', new Float32BufferAttribute(a, 3));
    if (n.getAttribute('uv')) n.deleteAttribute('uv');
    if (g !== n) g.dispose();
    return n;
}

/** A jump's wedge: the corners in the world, its foot 0.3 m into the ground so no edge shows. */
function wedge(j: Jump, ground: number): number[] {
    const back = j.a - (j.way * j.len) / 2, lip = j.a + (j.way * j.len) / 2, pts: number[] = [];
    for (const b of [j.b - j.wide / 2, j.b + j.wide / 2]) {
        const p0 = onTrack(back, b), p1 = onTrack(lip, b);
        pts.push(p0.x, ground - 0.3, p0.z, p1.x, ground - 0.3, p1.z, p1.x, ground + j.high, p1.z);
    }
    return pts;
}
/** Triangles of a wedge from its 6 corners (two side triangles, the slope, the back and the bottom). */
const WEDGE_FACES = [0, 1, 2, 3, 5, 4, 0, 2, 5, 0, 5, 3, 1, 4, 5, 1, 5, 2, 0, 3, 4, 0, 4, 1];

function sign(): { geo: BufferGeometry; mat: MeshStandardMaterial; tex: CanvasTexture } {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 160;
    const g = c.getContext('2d')!;
    g.fillStyle = '#1c2b4a'; g.fillRect(0, 0, 1024, 160);
    g.fillStyle = '#f2c14e'; g.fillRect(0, 0, 1024, 12); g.fillRect(0, 148, 1024, 12);
    g.fillStyle = '#ffffff'; g.font = 'bold 92px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('MONSTERTRUCKBANAN', 512, 84);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    return { geo: new PlaneGeometry(9, 1.4), mat: new MeshStandardMaterial({ map: tex, roughness: 0.7 }), tex };
}

export const Track = component((ctx) => {
    const rapier = useRapier();
    const root = new Group();
    let made: { group: Group; colliders: RAPIER.Collider[]; dispose: () => void } | null = null;
    let tick = 0;

    const make = (world: RAPIER.World): boolean => {
        const R = rapier.rapier!;
        const ground = (x: number, z: number) => heightAt(x, z);
        // (all of it under the track must be there)
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]] as const) {
            const p = onTrack(a * TRACK.half, b * TRACK.wide);
            if (ground(p.x, p.z) === null) return false;
        }
        const parts: BufferGeometry[] = [], colliders: RAPIER.Collider[] = [];
        // the floor: packed earth over the ground, in 2 m squares that follow it
        const nA = Math.ceil(TRACK.half), nB = Math.ceil(TRACK.wide), pos: number[] = [];
        const at = (i: number, k: number) => { const p = onTrack((i / nA) * TRACK.half, (k / nB) * TRACK.wide); return [p.x, ground(p.x, p.z)! + 0.035, p.z]; };
        for (let i = -nA; i < nA; i++) for (let k = -nB; k < nB; k++) {
            const a = at(i, k), b = at(i + 1, k), c = at(i + 1, k + 1), d = at(i, k + 1);
            pos.push(...a, ...d, ...c, ...a, ...c, ...b);
        }
        const floor = new BufferGeometry();
        floor.setAttribute('position', new Float32BufferAttribute(pos, 3));
        floor.computeVertexNormals();
        parts.push(painted(floor, EARTH));
        // the jumps
        for (const j of JUMPS) {
            const mid = onTrack(j.a, j.b), g0 = ground(mid.x, mid.z)!, w = wedge(j, g0), tri: number[] = [];
            for (const f of WEDGE_FACES) tri.push(w[f * 3]!, w[f * 3 + 1]!, w[f * 3 + 2]!);
            const geo = new BufferGeometry();
            geo.setAttribute('position', new Float32BufferAttribute(tri, 3));
            geo.computeVertexNormals();
            parts.push(painted(geo, RAMP));
            const hull = R.ColliderDesc.convexHull(new Float32Array(w));
            if (hull) colliders.push(world.createCollider(hull.setFriction(0.9)));
        }
        // the crushed cars: flat boxes, dented colours
        WRECKS.forEach((wk, i) => {
            const p = onTrack(wk.a, wk.b), g0 = ground(p.x, p.z)!, yaw = TRACK.yaw + wk.yaw;
            const box = new BoxGeometry(WRECK.halfWid * 2, WRECK.high, WRECK.halfLen * 2).rotateY(yaw).translate(p.x, g0 + WRECK.high / 2, p.z);
            parts.push(painted(box, ['#6b7a8f', '#9c3d3d', '#c9c3b5', '#3d5c4a'][i % 4]!));
            const q = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
            colliders.push(world.createCollider(R.ColliderDesc.cuboid(WRECK.halfWid, WRECK.high / 2, WRECK.halfLen).setTranslation(p.x, g0 + WRECK.high / 2, p.z).setRotation(q).setFriction(0.8)));
        });
        // the tyres round the edge: two high, half buried
        for (const t of tyres()) {
            const g0 = ground(t.x, t.z)!;
            for (const up of [0.2, 0.55]) parts.push(painted(new TorusGeometry(0.42, 0.17, 6, 12).rotateX(Math.PI / 2).translate(t.x, g0 + up, t.z), TYRE));
            colliders.push(world.createCollider(R.ColliderDesc.cylinder(0.4, 0.58).setTranslation(t.x, g0 + 0.4, t.z)));
        }
        // the sign over the way in, at the trucks' end
        const posts = [-5, 5].map((b) => onTrack(-TRACK.half, b));
        for (const p of posts) {
            const g0 = ground(p.x, p.z)!;
            parts.push(painted(new CylinderGeometry(0.15, 0.15, 6, 8).translate(p.x, g0 + 3, p.z), '#c9ccd2'));
            colliders.push(world.createCollider(R.ColliderDesc.cylinder(3, 0.18).setTranslation(p.x, g0 + 3, p.z)));
        }
        const geo = mergeGeometries(parts)!;
        for (const p of parts) p.dispose();
        const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: DoubleSide });
        const mesh = new Mesh(geo, mat);
        mesh.receiveShadow = true; mesh.castShadow = true;
        const group = new Group();
        group.add(mesh);
        const s = sign(), board = new Mesh(s.geo, s.mat), mid = onTrack(-TRACK.half, 0), g1 = ground(mid.x, mid.z)!;
        board.position.set(mid.x, g1 + 5.2, mid.z);
        board.rotation.y = TRACK.yaw + Math.PI;   // (read by who drives in: it faces out of the track)
        const back = board.clone();
        back.rotation.y = TRACK.yaw;
        group.add(board, back);
        root.add(group);
        made = { group, colliders, dispose: () => { geo.dispose(); mat.dispose(); s.geo.dispose(); s.mat.dispose(); s.tex.dispose(); } };
        return true;
    };

    const off = onTick('pre', (_dt, world) => {
        if (tick++ % 30) return;
        const f = inFrame(me.position.x, me.position.z), far = Math.hypot(Math.max(0, Math.abs(f.a) - TRACK.half), Math.max(0, Math.abs(f.b) - TRACK.wide));
        if (!made && far < MAKE) make(world);
        else if (made && far > DROP) {
            for (const c of made.colliders) world.removeCollider(c, false);
            root.remove(made.group); made.dispose(); made = null;
        }
    });
    ctx.onUnmounted(() => {
        off();
        if (made) { const w = rapier.world; if (w) for (const c of made.colliders) w.removeCollider(c, false); made.dispose(); }
    });
    return () => <primitive object={root} />;
});
