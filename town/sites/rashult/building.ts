// Linnés Råshult: the cottage and the monument. The cottage: falu-red timber walls between corner and middle
// posts, under a turf roof edged with birch bark and held by poles; two stone chimneys; at the front (the yard)
// a yellow double door in a white casing between two windows, three windows at the back; white window frames.
// The monument of 1866: a granite obelisk on two steps and a pedestal, a gilded star on top. Sizes are estimates: refs.md.
import { Color, Mesh } from 'three';
import { CladWall, LocalFrame, MeshBuilder, addGable, createBuildingMaterial, frameBox, frustum } from '@elmhood/town-kit';
import type { SiteContext, SiteMade } from '../../../apps/client/src/world/light/siteBuild.ts';
import { COTTAGE, HALF_L, HALF_W, MONUMENT, RISE, WALL } from './place.ts';

const TIMBER = new Color('#7a3a26'), POST = new Color('#6b3121'), SILL = new Color('#5a2a1c'), FRAME = new Color('#eeeae0'), SASH = new Color('#6e3423');
const GLASS = new Color('#28313a'), DOOR = new Color('#d9bf6c'), TURF = new Color('#7d8a4a'), BARK = new Color('#cfc6b2'), POLE = new Color('#8a7a60');
const STONE = new Color('#8d8a82'), GRANITE = new Color('#8f8f88'), GRANITE_DARK = new Color('#7c7c76'), GOLD = new Color('#c9a227');
const LOW = -0.8;

/** A small window: white frame, the sash, four panes. */
function window(w: CladWall, a: number, sill: number, wd = 1.1, h = 1.1) {
    w.block(a - wd / 2 - 0.08, a + wd / 2 + 0.08, sill - 0.08, sill + h + 0.08, 0, 0.05, FRAME);
    w.block(a - wd / 2, a + wd / 2, sill, sill + h, 0.05, 0.08, SASH);
    for (const [x0, x1] of [[a - wd / 2 + 0.06, a - 0.03], [a + 0.03, a + wd / 2 - 0.06]]) for (const [y0, y1] of [[sill + 0.06, sill + h / 2 - 0.03], [sill + h / 2 + 0.03, sill + h - 0.06]])
        w.block(x0, x1, y0, y1, 0.08, 0.1, GLASS);
}

function cottage(y: number): MeshBuilder {
    const m = new MeshBuilder(), f = new LocalFrame(COTTAGE.x, COTTAGE.z, COTTAGE.angle, y);
    const posts = (w: CladWall, at: number[]) => { for (const a of at) w.block(a - 0.13, a + 0.13, 0, WALL, 0, 0.1, POST); };
    const wall = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number, open: (w: CladWall) => void) => {
        const L = Math.hypot(u1 - u0, v1 - v0), w = new CladWall(m, f, u0, v0, (u1 - u0) / L, (v1 - v0) / L, nu, nv, L);
        open(w);
        w.plain(0, L, LOW, 0.25, SILL);
        w.plain(0, L, 0.25, WALL, TIMBER);
        w.done();
    };
    const L = 2 * HALF_L;
    // the front, to the yard: a window, the door between two posts, a window; posts at the corners and between
    wall(-HALF_L, HALF_W, HALF_L, HALF_W, 0, 1, (w) => {
        posts(w, [0.15, 3.7, 4.9, 8.9, 10.2, L - 0.15]);
        window(w, 1.9, 1.1);
        window(w, L - 3.0, 1.1);
        w.block(6.9 - 0.95, 6.9 + 0.95, 0, 2.45, 0, 0.05, FRAME);
        w.block(6.9 - 0.8, 6.9 + 0.8, 0, 2.3, 0.05, 0.09, DOOR);
        w.block(6.9 - 0.02, 6.9 + 0.02, 0, 2.3, 0.09, 0.1, SILL);
    });
    // the back, to the railway: three windows
    wall(HALF_L, -HALF_W, -HALF_L, -HALF_W, 0, -1, (w) => {
        posts(w, [0.15, L / 2, L - 0.15]);
        for (const a of [L * 0.2, L * 0.5 + 1.6, L * 0.8]) window(w, a, 1.1);
    });
    wall(HALF_L, HALF_W, HALF_L, -HALF_W, 1, 0, (w) => posts(w, [0.15, 2 * HALF_W - 0.15]));
    wall(-HALF_L, -HALF_W, -HALF_L, HALF_W, -1, 0, (w) => posts(w, [0.15, 2 * HALF_W - 0.15]));
    // the turf roof, the birch bark along its eaves and the poles that hold the turf
    addGable(m, { cx: COTTAGE.x, cz: COTTAGE.z, angle: COTTAGE.angle, u0: -HALF_L, u1: HALF_L, W: HALF_W, h: RISE, open: [true, true] }, y + WALL,
        { roof: TURF, wall: TIMBER, trim: BARK, gutter: null, over: 0.45, gableOver: 0.35, cover: 0 });  // turf: no tiles
    for (const v of [-1, 1]) {
        frameBox(m, f, -HALF_L - 0.35, HALF_L + 0.35, v * (HALF_W + 0.3) - 0.12, v * (HALF_W + 0.3) + 0.12, WALL - 0.12, WALL + 0.02, BARK);
        frameBox(m, f, -HALF_L - 0.45, HALF_L + 0.45, v * (HALF_W + 0.25) - 0.06, v * (HALF_W + 0.25) + 0.06, WALL + 0.02, WALL + 0.14, POLE);
    }
    // two stone chimneys on the ridge
    for (const u of [-HALF_L + 5.1, -HALF_L + 12.2]) frameBox(m, f, u - 0.4, u + 0.4, -0.4, 0.4, WALL + RISE - 0.6, WALL + RISE + 1.1, STONE);
    return m;
}

/** The obelisk: two steps, the pedestal, the shaft narrowing, its point, the gilded star. */
function monument(m: MeshBuilder, y: number) {
    const f = new LocalFrame(MONUMENT.x, MONUMENT.z, 0, y);
    frameBox(m, f, -1.4, 1.4, -1.4, 1.4, -0.6, 0.35, GRANITE_DARK);
    frameBox(m, f, -1.05, 1.05, -1.05, 1.05, 0.35, 0.7, GRANITE_DARK);
    frameBox(m, f, -0.7, 0.7, -0.7, 0.7, 0.7, 2.7, GRANITE);
    frameBox(m, f, -0.8, 0.8, -0.8, 0.8, 2.7, 2.95, GRANITE_DARK);
    frustum(m, f, 0, 0, 1.1, 0.65, 2.95, 7.6, GRANITE);
    frustum(m, f, 0, 0, 0.65, 0.05, 7.6, 8.1, GRANITE);
    frameBox(m, f, -0.03, 0.03, -0.03, 0.03, 8.1, 8.55, GOLD);
    frameBox(m, f, -0.22, 0.22, -0.03, 0.03, 8.32, 8.4, GOLD);
    frameBox(m, f, -0.03, 0.03, -0.22, 0.22, 8.32, 8.4, GOLD);
}

function collider(y: number, my: number) {
    const m = new MeshBuilder(), c = new Color(0, 0, 0);
    frameBox(m, new LocalFrame(COTTAGE.x, COTTAGE.z, COTTAGE.angle, y), -HALF_L, HALF_L, -HALF_W, HALF_W, LOW, WALL + RISE / 2, c);
    frameBox(m, new LocalFrame(MONUMENT.x, MONUMENT.z, 0, my), -1.05, 1.05, -1.05, 1.05, -0.6, 7.6, c);
    return m.trimesh();
}

export function build(c: SiteContext): SiteMade {
    const my = c.heightAt(MONUMENT.x, MONUMENT.z), m = cottage(c.y);
    monument(m, my);
    const solid = collider(c.y, my), geo = m.geometry(), mat = createBuildingMaterial(), object = new Mesh(geo, mat);
    object.castShadow = object.receiveShadow = true;
    return { object, collider: solid, dispose() { geo.dispose(); mat.dispose(); } };
}
