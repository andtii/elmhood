// Coop's side towards the car park, as seen in Street View from Hantverksgatan (refs.md): from the west corner
// a low lean-to along the wall, then the entrance in the short slanted wall that faces the street, its doors
// under a canopy with the shop's letters on it, and the ribbed wall on towards the houses in the east.
import { Color } from 'three';
import { CladWall, type LocalFrame, MeshBuilder, type Signs, type V3, type Wall, type Yard, flagpole, frameBox, glassEntrance, wallFan } from '@elmhood/town-kit';
import { BACK, poster } from './back.ts';

const C = { white: new Color('#efeeea'), green: new Color('#139447'), post: new Color('#8d9092'), sheet: new Color('#a4a8aa'), bin: new Color('#26282a'), bag: new Color('#6d7072'), roof: new Color('#7c8082') };
/** the lean-to: along the wall from its west corner (m), how far out it stands, and its heights over the ground */
const LEAN = { a0: 0.5, a1: 8.9, out: 2.6, open: 2.5, sill: 1.2, eaves: 2.8, top: 3.6 };

export type CarPark = {
    m: MeshBuilder; signs: Signs; low: number; top: number;
    /** the street's height at a place in the building's frame */
    ground: (u: number, v: number) => number;
    coop: (w: Wall, a: number, y: number, size: number, out?: number) => void;
    /** the ground in the world, for what stands on it by itself */
    yard: Yard;
};

/** The box along a wall from a[0] to a[1], y[0] to y[1] and o[0] to o[1] out from it. */
const box = (m: MeshBuilder, f: LocalFrame, w: Wall, a: [number, number], y: [number, number], o: [number, number], col: Color) => {
    const p = w.uv(a[0], o[0]), q = w.uv(a[1], o[1]);
    frameBox(m, f, Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1]), y[0], y[1], col);
};
/** The lean-to's posts, along the wall. */
const POSTS = [LEAN.a0, ...[0, 1, 2, 3].map((k) => LEAN.a0 + LEAN.open + (k * (LEAN.a1 - LEAN.a0 - LEAN.open)) / 3)];
/** The flagpoles: along the wall, and out from it. */
const POLES = [[-0.3, LEAN.out + 0.8], [-0.3, LEAN.out + 13.8]] as const;

/** What one bumps into there besides the building's own block (its `collider`): the ground is some 0.4 m under its floor. */
export function carParkSolid(m: MeshBuilder, f: LocalFrame, west: Wall) {
    const { a0, a1, out, open, sill, eaves } = LEAN, y0 = -1, g = -0.4;
    for (const a of POSTS) box(m, f, west, [a - 0.05, a + 0.05], [y0, g + eaves], [out - 0.1, out], C.post);
    box(m, f, west, [a0 + open, a1], [y0, g + sill], [out - 0.07, out], C.post);
    box(m, f, west, [a0 - 0.05, a0 + 0.05], [y0, g + sill], [0, out - 0.1], C.post);
    box(m, f, west, [a0 + open - 0.05, a0 + open + 0.05], [y0, g + eaves], [0, out - 0.1], C.post);
    box(m, f, west, [a0 - 0.1, a1 + 0.1], [g + eaves, g + LEAN.top], [0, out], C.post);
    box(m, f, west, [a0 + 0.5, a0 + 1.1], [y0, g + 1], [out - 1.3, out - 0.6], C.bin);
    for (const [a, o] of POLES) box(m, f, west, [a - 0.08, a + 0.08], [y0, g + 3], [o - 0.08, o + 0.08], C.post);
}

/** `walls`: west (behind the lean-to), the entrance's, and the rest towards the car park. */
export function drawCarPark(c: CarPark, f: LocalFrame, west: CladWall, door: CladWall, rest: CladWall[]) {
    const { m, signs, low, top } = c;
    const foot = (w: Wall, a: number) => c.ground(...w.uv(a, 0.5));
    // ---- the walls: painted brick for the first metres, then ribbed metal ----
    const lines = (w: CladWall, a0: number, a1: number, metal: boolean) => {
        const y0 = Math.max(foot(w, a0), foot(w, a1)) + 0.25;
        w.plain(a0, a1, low, y0, BACK.base);
        if (metal) w.metal(a0, a1, y0, top, BACK.metal);
        else w.brick(a0, a1, y0, top, BACK.brick);
    };
    lines(west, 0, 2, false);
    lines(west, 2, west.len, true);
    for (const w of [door, ...rest]) lines(w, 0, w.len, true);
    for (const w of [west, door, ...rest]) w.block(0, w.len, top - 0.1, top + 0.06, 0, 0.05, BACK.metal);

    // ---- the lean-to ----
    const { a0, a1, out, open, sill, eaves } = LEAN, g = foot(west, (a0 + a1) / 2), under = Math.min(foot(west, a0), foot(west, a1), g) - 0.3;
    box(m, f, west, [a0 - 0.1, a1 + 0.1], [g + eaves, g + LEAN.top], [out - 0.08, out + 0.02], C.white);
    for (const a of [a0 - 0.1, a1]) box(m, f, west, [a, a + 0.1], [g + eaves, g + LEAN.top], [0, out - 0.08], C.white);
    box(m, f, west, [a0, a1], [g + LEAN.top - 0.12, g + LEAN.top - 0.06], [0, out - 0.08], C.roof);
    box(m, f, west, [a0 - 0.12, a1 + 0.12], [g + LEAN.top, g + LEAN.top + 0.08], [out - 0.1, out + 0.04], C.green);
    for (const a of POSTS) box(m, f, west, [a - 0.05, a + 0.05], [under, g + eaves], [out - 0.1, out], C.post);
    // the front from the second post, waist high with a rail over it, and the west end the same
    box(m, f, west, [a0 + open + 0.05, a1 - 0.05], [under, g + sill], [out - 0.07, out - 0.03], C.sheet);
    box(m, f, west, [a0 - 0.02, a0 + 0.02], [under, g + sill], [0, out - 0.1], C.sheet);
    box(m, f, west, [a0 + open - 0.02, a0 + open + 0.02], [under, g + eaves], [0.02, out - 0.1], C.bag);
    box(m, f, west, [a0 + open + 0.05, a1 - 0.05], [g + sill + 0.5, g + sill + 0.55], [out - 0.07, out - 0.03], C.post);
    const front = new CladWall(m, f, ...west.uv(0, out - 0.03), west.tu, west.tv, west.nu, west.nv, west.len);
    ['#c8553d', '#d9b44a', '#6d8f3a', '#b5463a'].forEach((col, k) => poster(front, a0 + open + 0.85 + k * 1.5, g + 0.35, 1.05, 1.5, col));
    // the wheelie bin in the open bay
    box(m, f, west, [a0 + 0.5, a0 + 1.1], [g + 0.06, g + 1], [out - 1.3, out - 0.6], C.bin);
    box(m, f, west, [a0 + 0.47, a0 + 1.13], [g + 1, g + 1.07], [out - 1.34, out - 0.56], C.bin);

    // ---- the entrance: glazed doors in pale frames under the canopy, the letters on top ----
    const mid = door.len - 2.15, at = foot(door, mid), lo = mid - 2.1, hi = door.len;
    glassEntrance(door, mid, 3.8, at + 0.05, 2.5, BACK.glass, 1);
    door.block(lo, hi, at + 3.4, at + 4.1, 0, 1.5, C.white);
    door.block(lo - 0.02, hi + 0.02, at + 4.1, at + 4.18, 0, 1.53, C.green);
    c.coop(door, mid + 0.05, at + 4.2, 1, 1.45);

    // ---- the wall further on: a pale strip and a round vent ----
    const w = rest[0]!;
    w.block(4.5, 4.75, foot(w, 4.6) + 0.25, top - 0.12, 0, 0.04, C.white);
    wallFan(w, 5.3, foot(w, 5.3) + 3, 0.28, 0, Math.PI * 2, 0.04, BACK.slat, 16);

    // ---- the two flagpoles towards the street ----
    for (const [a, o] of POLES) {
        const [x, , z] = f.P(...west.uv(a, o), 0);
        const faces: [V3, V3][] = flagpole(c.yard, x, z, -0.4, C.green);
        for (const [l, r] of faces) signs.add([[l[0], l[1] + 1.4, l[2]], [r[0], r[1] + 1.4, r[2]]], 0.4, { bg: '#139447', fg: '#ffffff', font: '"Arial Rounded MT Bold", "Helvetica Rounded", Arial, sans-serif', weight: '800', lines: [{ text: 'coop' }] });
    }
}
