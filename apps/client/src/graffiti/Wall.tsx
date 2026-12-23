// The graffiti wall drawn and solid: a concrete wall and, on its face, its tags in one picture (two draw
// calls). Made once the player is near and its ground is there, let go when far; the picture is drawn
// again only when the tags have changed or an hour has gone (they fade). Mounted inside <Physics>.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder, standingBox, type V3 } from '@elmhood/town-kit';
import { tagStrength } from '@elmhood/protocol';
import { solidMesh } from '../physics/solidMesh.ts';
import { serverNow } from '../net/clock.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { blockedKey } from '../safety/store.ts';
import { me } from '../state.ts';
import { drawnBoards } from '../world/drawnBoards.ts';
import { heightAt } from '../world/terrain.ts';
import { BLOCKED_PAINT, paintTag } from './stencils.ts';
import { graffiti, wallRev, watchWall } from './state.ts';
import { slotAt, TAG_M, WALL, wallPoint } from './wall.ts';

const NEAR = 120, DROP = 160;
const CONCRETE = new Color('#a9a7a0'), CAP = new Color('#8b8a84');

/** The wall's face: poured concrete with its joints and tie holes, and the tags. */
function paint(g: CanvasRenderingContext2D, w: number, h: number) {
    const ppm = w / WALL.w, sec = serverNow() / 1000;
    g.fillStyle = '#b3b1aa'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#9c9a93';
    for (let a = 0; a <= WALL.w; a += WALL.w / 5) g.fillRect(a * ppm - 1, 0, 2, h);
    for (let a = WALL.w / 10; a < WALL.w; a += WALL.w / 5) for (const y of [0.25, 0.75]) { g.beginPath(); g.arc(a * ppm, h * y, 0.035 * ppm, 0, 7); g.fill(); }
    for (const t of graffiti.tags) {
        const k = tagStrength(t.at, sec), at = slotAt(t.slot);
        if (!k) continue;
        g.save();
        g.translate(at.a * ppm, h - (at.y + TAG_M) * ppm);
        if (blockedKey(t.pid)) paintTag(g, t.parts, TAG_M * ppm, 0.5, BLOCKED_PAINT);
        else paintTag(g, t.parts, TAG_M * ppm, k);
        g.restore();
    }
}

export const GraffitiWall = component((ctx) => {
    const root = new Group(), rapier = useRapier();
    root.name = 'graffiti';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    let made: { mesh: Mesh; face: NonNullable<ReturnType<typeof drawnBoards>>; collider: number; drawn: string } | null = null;
    const far = () => Math.hypot(me.position.x - WALL.x, me.position.z - WALL.z);
    /** what the picture shows */
    const shows = () => `${wallRev.v} ${Math.floor(serverNow() / 3_600_000)} ${graffiti.tags.map((t) => +blockedKey(t.pid)).join('')}`;
    const build = () => {
        const R = rapier.rapier, world = rapier.world;
        const ground = [0, 0.25, 0.5, 0.75, 1].flatMap((k) => [0.3, -WALL.d].map((o) => { const p = wallPoint(k * WALL.w, o); return heightAt(p.x, p.z); }));
        if (!R || !world || ground.some((y) => y == null)) return;
        const foot = Math.max(...ground as number[]), low = Math.min(...ground as number[]) - 0.3, o = WALL.out, mid = wallPoint(WALL.w / 2, -WALL.d / 2);
        const m = new MeshBuilder();
        standingBox(m, mid.x, mid.z, low, foot + WALL.h, WALL.w / 2, WALL.d / 2, o.z, -o.x, CONCRETE);
        standingBox(m, mid.x, mid.z, foot + WALL.h, foot + WALL.h + 0.07, WALL.w / 2 + 0.04, WALL.d / 2 + 0.04, o.z, -o.x, CAP);
        const tm = m.trimesh(), collider = solidMesh(world, R, tm);
        const mesh = new Mesh(m.geometry(), mat);
        mesh.castShadow = mesh.receiveShadow = true;
        const end = (a: number): V3 => { const p = wallPoint(a, 0.02); return [p.x, foot, p.z]; };
        const face = drawnBoards([{ from: end(0), to: end(WALL.w), h: WALL.h, ppm: 160, draw: paint }], false);
        if (!face) { dropCollider(world, collider); mesh.geometry.dispose(); return; }
        root.add(mesh, face.mesh);
        made = { mesh, face, collider, drawn: shows() };
    };
    const drop = () => {
        if (!made) return;
        root.remove(made.mesh, made.face.mesh);
        made.mesh.geometry.dispose(); made.face.dispose();
        dropCollider(rapier.world, made.collider);
        made = null;
    };
    let lookIn = 0;
    useTimedFrame('graffiti', (_, dt) => {
        if ((lookIn -= dt) > 0) return;
        lookIn = 0.5;
        const d = far();
        if (made && d > DROP) drop();
        else if (!made && d < NEAR) build();
        if (made && made.drawn !== shows()) { made.drawn = shows(); made.face.repaint(); }
    });
    const stop = watchWall(() => far() < NEAR);
    ctx.onUnmounted(() => { stop(); drop(); mat.dispose(); });
    return () => <primitive object={root} />;
});
