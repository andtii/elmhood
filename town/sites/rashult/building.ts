// Linnés Råshult: the cottage and the monument. The cottage: falu-red timber walls between corner and middle
// posts, under a turf roof edged with birch bark and held by poles; two stone chimneys; at the front (the yard)
// a yellow double door in a white casing between two windows, three windows at the back; white window frames.
// The monument of 1866: a granite obelisk on two steps and a pedestal, a gilded star on top. Sizes are estimates: refs.md.
import { Color, Mesh } from 'three';
import { CladWall, LocalFrame, MeshBuilder, addGable, createBuildingMaterial, cylinder, disc, frameBox, frustum, steps } from '@elmhood/town-kit';
import type { SiteContext, SiteMade } from '../../../apps/client/src/world/light/siteBuild.ts';
import { COTTAGE, FENCE, HALF_L, HALF_W, HOUSE, MONUMENT, RISE, W, WALL, WELL, YARD } from './place.ts';

const TIMBER = new Color('#7a3a26'), POST = new Color('#6b3121'), SILL = new Color('#5a2a1c'), FRAME = new Color('#eeeae0'), SASH = new Color('#6e3423');
const GLASS = new Color('#28313a'), DOOR = new Color('#d9bf6c'), TURF = new Color('#7d8a4a'), BARK = new Color('#cfc6b2'), POLE = new Color('#8a7a60');
const STONE = new Color('#8d8a82'), GRANITE = new Color('#8f8f88'), GRANITE_DARK = new Color('#7c7c76'), GOLD = new Color('#c9a227');
const LOW = -0.8;
const HOUSE_RED = new Color('#8a2c22'), WHITE = new Color('#efece4'), TILES = new Color('#b0603c'), PLINTH = new Color('#8d8a84');
const COBBLES = [new Color('#8b8478'), new Color('#857e72'), new Color('#918a7e')], RAIL = new Color('#8b7d66'), WELL_STONE = new Color('#86827a'), LID = new Color('#5b4634');

/** A steady 0..1 for a place (every client draws the same farm). */
const hash = (u: number, v: number, k = 0) => { const x = Math.sin(u * 127.1 + v * 311.7 + k * 74.7) * 43758.5453; return x - Math.floor(x); };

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

/** The heritage house's door: its sill above the floor, the steps' tread, and the ground in front of it. */
const DOOR_SILL = 0.38, STEP = 0.32, STEP_RISE = 0.16;
const doorGround = (heightAt: (x: number, z: number) => number) => { const [x, z] = W(HOUSE.u, HOUSE.v + HOUSE.hw + 0.6); return heightAt(x, z); };

/** The heritage house (Norregården's old house): falu red with white corners and trim on a grey plinth, a storey and
 *  a half under an orange tiled roof, two windows on each long side and one up in each gable, a door to the yard, a
 *  chimney. It stands on the land: its floor at its footprint's highest point, the plinth down to the lowest. */
function house(m: MeshBuilder, heightAt: (x: number, z: number) => number): { base: number; low: number } {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const [x, z] = W(HOUSE.u + a! * HOUSE.hl, HOUSE.v + b! * HOUSE.hw); return heightAt(x, z); });
    const base = Math.max(...corners) + 0.3, low = Math.min(...corners) - base - 0.3;
    const [cx, cz] = W(HOUSE.u, HOUSE.v), f = new LocalFrame(cx, cz, COTTAGE.angle, base), L = HOUSE.hl, H = HOUSE.hw;
    const wall = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number, open: (w: CladWall) => void) => {
        const len = Math.hypot(u1 - u0, v1 - v0), w = new CladWall(m, f, u0, v0, (u1 - u0) / len, (v1 - v0) / len, nu, nv, len);
        open(w);
        w.plain(0, len, low, 0.4, PLINTH);
        w.plain(0, len, 0.4, HOUSE.wall, HOUSE_RED);
        w.block(0, 0.16, 0.4, HOUSE.wall, 0, 0.05, WHITE);
        w.block(len - 0.16, len, 0.4, HOUSE.wall, 0, 0.05, WHITE);
        w.done();
    };
    const pane = (w: CladWall, a: number, sill: number) => {
        w.block(a - 0.6, a + 0.6, sill - 0.1, sill + 1.3, 0, 0.05, WHITE);
        for (const [x0, x1] of [[a - 0.5, a - 0.04], [a + 0.04, a + 0.5]]) for (const [y0, y1] of [[sill, sill + 0.58], [sill + 0.64, sill + 1.2]])
            w.block(x0, x1, y0, y1, 0.05, 0.07, GLASS);
    };
    const stepGround = doorGround(heightAt) - base;
    const long = (door: boolean) => (w: CladWall) => {
        pane(w, w.len * 0.25, 1.1); pane(w, w.len * 0.75, 1.1);
        if (door) {
            w.block(w.len / 2 - 0.65, w.len / 2 + 0.65, 0.4, 2.6, 0, 0.05, WHITE); w.block(w.len / 2 - 0.5, w.len / 2 + 0.5, 0.4, 2.45, 0.05, 0.08, HOUSE_RED.clone().multiplyScalar(0.7));
            steps(w, w.len / 2 - 0.8, w.len / 2 + 0.8, stepGround, DOOR_SILL, STONE, STEP, STEP_RISE);   // stone steps from the yard up to the door
        }
    };
    wall(-L, H, L, H, 0, 1, long(true));          // to the yard
    wall(L, -H, -L, -H, 0, -1, long(false));
    wall(L, H, L, -H, 1, 0, (w) => pane(w, w.len / 2, 1.1));
    wall(-L, -H, -L, H, -1, 0, (w) => pane(w, w.len / 2, 1.1));
    addGable(m, { cx, cz, angle: COTTAGE.angle, u0: -L, u1: L, W: H, h: HOUSE.rise, open: [true, true] }, base + HOUSE.wall, { roof: TILES, wall: HOUSE_RED, trim: WHITE, gutter: null, over: 0.4, gableOver: 0.3 });
    // a window up in each gable
    for (const s of [-1, 1]) {
        const w = new CladWall(m, f, s * L, s * H, 0, -s, s, 0, 2 * H);
        pane(w, H, HOUSE.wall + 0.5);
        w.done();
    }
    frameBox(m, f, -1.2, -0.5, -0.35, 0.35, HOUSE.wall + HOUSE.rise - 0.8, HOUSE.wall + HOUSE.rise + 1.0, new Color('#7a3a2c'));
    return { base, low };
}

/** How likely a 1 m square of the yard is grass instead of cobbles: few inside, more towards the edge, so it is ragged
 *  only there. */
export function yardGap(u: number, v: number): number {
    const edge = Math.min(u - YARD.u0, YARD.u1 - 1 - u, v - YARD.v0, YARD.v1 - 1 - v);
    return edge <= 0 ? 0.5 : edge === 1 ? 0.2 : 0.03;
}

/** The yard in front of the cottage: cobbles here and there in the grass, and the well in the middle, a round stone
 *  curb under a wooden lid. */
function yard(m: MeshBuilder, heightAt: (x: number, z: number) => number) {
    const f = new LocalFrame(COTTAGE.x, COTTAGE.z, COTTAGE.angle, 0);
    for (let u = YARD.u0; u < YARD.u1; u += 1) for (let v = YARD.v0; v < YARD.v1; v += 1) {
        if (hash(u, v) < yardGap(u, v) || Math.hypot(u + 0.5 - WELL.u, v + 0.5 - WELL.v) < 1.6) continue;
        const [x, z] = W(u + 0.5, v + 0.5), g = heightAt(x, z);
        frameBox(m, f, u + 0.02, u + 0.98, v + 0.02, v + 0.98, g - 0.05, g + 0.04, COBBLES[Math.floor(hash(u, v, 1) * 3)]!);
    }
    const [wx, wz] = W(WELL.u, WELL.v), g = heightAt(wx, wz);
    cylinder(m, f, WELL.u, WELL.v, 0.85, g - 0.2, g + 0.7, 0, Math.PI * 2, WELL_STONE, 14);
    disc(m, f, WELL.u, WELL.v, 0.9, g + 0.72, 0, Math.PI * 2, LID, 14);
    frameBox(m, f, WELL.u - 0.95, WELL.u + 0.95, WELL.v - 0.95, WELL.v + 0.95, g + 0.7, g + 0.8, LID);
}

/** A rail fence along FENCE: posts every 2.4 m, three rails between them, on the ground. */
function fence(m: MeshBuilder, heightAt: (x: number, z: number) => number) {
    for (let i = 0; i + 1 < FENCE.length; i++) {
        const [u0, v0] = FENCE[i]!, [u1, v1] = FENCE[i + 1]!, len = Math.hypot(u1 - u0, v1 - v0);
        const [x0, z0] = W(u0, v0), f = new LocalFrame(x0, z0, COTTAGE.angle + Math.atan2(v1 - v0, u1 - u0), 0);
        for (let t = 0; t < len - 0.01; t += 2.4) {
            const t1 = Math.min(len, t + 2.4), [xa, za] = W(u0 + ((u1 - u0) * t) / len, v0 + ((v1 - v0) * t) / len), ga = heightAt(xa, za);
            const [xb, zb] = W(u0 + ((u1 - u0) * t1) / len, v0 + ((v1 - v0) * t1) / len), gb = heightAt(xb, zb), gm = Math.min(ga, gb);
            frameBox(m, f, t - 0.06, t + 0.06, -0.06, 0.06, ga - 0.2, ga + 1.2, RAIL);
            for (const h of [0.35, 0.7, 1.05]) frameBox(m, f, t, t1, -0.04, 0.04, gm + h, gm + h + 0.07, RAIL);
        }
    }
}

/** The fence's stretches in the world: where each starts, its direction and length, its ground's lowest and highest. */
export function fenceStretches(heightAt: (x: number, z: number) => number) {
    return FENCE.slice(1).map(([u1, v1], i) => {
        const [u0, v0] = FENCE[i]!, len = Math.hypot(u1 - u0, v1 - v0), [x, z] = W(u0, v0), g: number[] = [];
        for (let t = 0; t <= len; t += 1.2) { const [gx, gz] = W(u0 + ((u1 - u0) * t) / len, v0 + ((v1 - v0) * t) / len); g.push(heightAt(gx, gz)); }
        return { x, z, angle: COTTAGE.angle + Math.atan2(v1 - v0, u1 - u0), len, lo: Math.min(...g), hi: Math.max(...g) };
    });
}

function collider(y: number, my: number, h: { base: number; low: number }, wellY: number, heightAt: (x: number, z: number) => number) {
    const m = new MeshBuilder(), c = new Color(0, 0, 0);
    frameBox(m, new LocalFrame(COTTAGE.x, COTTAGE.z, COTTAGE.angle, y), -HALF_L, HALF_L, -HALF_W, HALF_W, LOW, WALL + RISE / 2, c);
    frameBox(m, new LocalFrame(MONUMENT.x, MONUMENT.z, 0, my), -1.05, 1.05, -1.05, 1.05, -0.6, 7.6, c);
    const [cx, cz] = W(HOUSE.u, HOUSE.v);
    frameBox(m, new LocalFrame(cx, cz, COTTAGE.angle, h.base), -HOUSE.hl, HOUSE.hl, -HOUSE.hw, HOUSE.hw, h.low, HOUSE.wall + HOUSE.rise / 2, c);
    // the door's steps, as they are drawn (town-kit's steps: n treads, the top one against the wall)
    const gy = doorGround(heightAt) - h.base, n = Math.max(1, Math.round((DOOR_SILL - gy) / STEP_RISE));
    for (let i = 0; i < n; i++) frameBox(m, new LocalFrame(cx, cz, COTTAGE.angle, h.base), -0.8, 0.8, HOUSE.hw, HOUSE.hw + STEP * (i + 1), gy - 0.1, DOOR_SILL - (i * (DOOR_SILL - gy)) / n, c);
    frameBox(m, new LocalFrame(COTTAGE.x, COTTAGE.z, COTTAGE.angle, wellY), WELL.u - 0.9, WELL.u + 0.9, WELL.v - 0.9, WELL.v + 0.9, -0.2, 0.8, c);
    // the fence: one thin box per stretch, from below its lowest ground to above its highest rail
    for (const s of fenceStretches(heightAt)) frameBox(m, new LocalFrame(s.x, s.z, s.angle, 0), 0, s.len, -0.08, 0.08, s.lo - 0.2, s.hi + 1.2, c);
    return m.trimesh();
}

export function build(c: SiteContext): SiteMade {
    const my = c.heightAt(MONUMENT.x, MONUMENT.z), m = cottage(c.y);
    monument(m, my);
    const h = house(m, c.heightAt);
    yard(m, c.heightAt);
    fence(m, c.heightAt);
    const [wx, wz] = W(WELL.u, WELL.v), solid = collider(c.y, my, h, c.heightAt(wx, wz), c.heightAt), geo = m.geometry(), mat = createBuildingMaterial(), object = new Mesh(geo, mat);
    object.castShadow = object.receiveShadow = true;
    return { object, collider: solid, dispose() { geo.dispose(); mat.dispose(); } };
}
