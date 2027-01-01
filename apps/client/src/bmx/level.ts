// The factory one rides in: four storeys and the wing, twice as large as in life so there is room for speed. Everything
// solid is a Block: a rectangle on the floor plan, filled from `base` up to a profile along one of the four ways. Floors,
// walls, pillars, ramps and desks are all Blocks, so the rules (sim.ts) and the picture (view/) never disagree. Pure.
// x runs along the house (the office door's end is -x), z across it: -21 the front with the morning sun, +21 the wing's side.

/** Which way a profile runs: 0 +z, 1 +x, 2 -z, 3 -x. */
export type Dir = 0 | 1 | 2 | 3;
/** What it is made of (view/glsl.ts draws them). */
export const MAT = { wood: 0, concrete: 1, wall: 2, ply: 3, steel: 4, timber: 5, ceiling: 6, glow: 7, rubber: 8, glass: 9, cloth: 10 } as const;
export type Mat = (typeof MAT)[keyof typeof MAT];
export type Block = {
    x0: number; x1: number; z0: number; z1: number; base: number; dir: Dir;
    /** [how far along, how high (world)]; flat: one height */
    prof: readonly (readonly [number, number])[];
    top: number; mat: Mat; tint: string;
    /** a belt that carries one along `dir` (m/s) */
    belt?: number;
    /** a curved ramp against a wall: one comes down the way one went up */
    quarter?: boolean;
    /** the picture draws it in another way (walls with windows, slabs, pillars) */
    own?: boolean;
};
export type Rail = { ax: number; ay: number; az: number; bx: number; by: number; bz: number; /** steel pipe; or the edge of something */ pipe: boolean };
/** A window: its middle, its size, and the way it looks out. */
export type Pane = { x: number; y: number; z: number; w: number; h: number; out: Dir };

export const T = 7.5, SLAB = 0.6, X = 57, Z = 21;
/** The wing: its floor lies lower, by the loading dock. */
export const WING = { x0: -2, x1: 57, z0: 21, z1: 141, floor: -4, eave: 9, ridge: 17 } as const;
export const FLOORS = [
    { y: 0, name: 'Plan 1', what: 'Lastkajen' }, { y: T, name: 'Plan 2', what: 'Snickeriet' }, { y: 2 * T, name: 'Plan 3', what: 'Måleriet' }, { y: 3 * T, name: 'Plan 4', what: 'Kontoret' },
] as const;
export const ROOF = 4 * T;
/** The goods lift's shaft; it stops at every floor, and in the wing from its other side. */
export const LIFT = { x0: 28, x1: 34, z0: 14, z1: 21 } as const;
/** The lift at the bottom, at the wing's far end: it goes up to the office too (out of the first lift's door there). */
export const LOWLIFT = { x0: 28, x1: 34, z0: 134.5, z1: 141 } as const;
export const START = { x: -54, z: 0, y: 3 * T + 2.4, yaw: Math.PI / 2 } as const;

/** Which place a point is in: 0..3 the storeys, 4 the wing. */
export const placeAt = (y: number, z: number) => (z > Z ? 4 : Math.max(0, Math.min(3, Math.floor((y + 0.9) / T))));
export const floorOf = (place: number) => (place === 4 ? WING.floor : place * T);

const blocks: Block[] = [], rails: Rail[] = [], panes: Pane[] = [];
type Opt = Partial<Pick<Block, 'belt' | 'quarter' | 'own' | 'tint' | 'mat'>>;
const put = (x0: number, x1: number, z0: number, z1: number, base: number, dir: Dir, prof: [number, number][], o: Opt = {}) => {
    const b: Block = { x0, x1, z0, z1, base, dir, prof, top: Math.max(...prof.map((p) => p[1])), mat: MAT.ply, tint: '#c9a06a', ...o }; blocks.push(b); return b;
};
const box = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, o: Opt = {}) => put(x0, x1, z0, z1, y0, 0, [[0, y1]], o);
const len = (x0: number, x1: number, z0: number, z1: number, d: Dir) => (d % 2 ? x1 - x0 : z1 - z0);
/** From one height to another, softly at both ends (`soft` of its length). */
function slope(x0: number, x1: number, z0: number, z1: number, base: number, dir: Dir, from: number, to: number, o: Opt & { soft?: number } = {}) {
    const { soft = 0.2, ...rest } = o, l = len(x0, x1, z0, z1, dir), p: [number, number][] = [], k = 1 / (1 - soft);
    for (let i = 0; i <= 24; i++) { const t = i / 24, u = t < soft ? (k * t * t) / (2 * soft) : t > 1 - soft ? 1 - (k * (1 - t) ** 2) / (2 * soft) : k * (t - soft / 2); p.push([t * l, from + (to - from) * u]); }
    return put(x0, x1, z0, z1, base, dir, p, rest);
}
/** A kicker: curves up to its lip, and stops there. */
function kicker(x0: number, x1: number, z0: number, z1: number, base: number, dir: Dir, h: number, o: Opt = {}) {
    const l = len(x0, x1, z0, z1, dir), p: [number, number][] = []; for (let i = 0; i <= 14; i++) { const t = i / 14; p.push([t * l, base + h * (0.45 * t + 0.55 * t * t)]); } return put(x0, x1, z0, z1, base, dir, p, o);
}
const LIP = (68 * Math.PI) / 180;
/** A quarterpipe against the wall it runs up to. `at` is the wall's place along `dir`, a..b its reach across. */
function quarter(at: number, a: number, b: number, base: number, dir: Dir, h: number, o: Opt = {}) {
    const R = h / (1 - Math.cos(LIP)), l = R * Math.sin(LIP), deck = 0.9, p: [number, number][] = [], s = dir === 0 || dir === 1 ? 1 : -1;
    for (let i = 0; i <= 18; i++) { const t = (i / 18) * LIP; p.push([R * Math.sin(t), base + R * (1 - Math.cos(t))]); }
    const e = at - s * deck, f = e - s * l, lo = Math.min(e, f), hi = Math.max(e, f), d0 = Math.min(at, e), d1 = Math.max(at, e);
    if (dir % 2) { put(lo, hi, a, b, base, dir, p, { quarter: true, ...o }); box(d0, d1, a, b, base, base + h, o); rails.push({ ax: e, ay: base + h + 0.04, az: a, bx: e, by: base + h + 0.04, bz: b, pipe: true }); }
    else { put(a, b, lo, hi, base, dir, p, { quarter: true, ...o }); box(a, b, d0, d1, base, base + h, o); rails.push({ ax: a, ay: base + h + 0.04, az: e, bx: b, by: base + h + 0.04, bz: e, pipe: true }); }
}
const rail = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, pipe = true) => { rails.push({ ax, ay, az, bx, by, bz, pipe }); };
/** A long thing to grind: both its long edges hold a peg. */
function bench(x0: number, x1: number, z0: number, z1: number, y0: number, h: number, o: Opt) {
    box(x0, x1, z0, z1, y0, y0 + h, o); const y = y0 + h + 0.02;
    if (x1 - x0 > z1 - z0) { rail(x0, y, z0, x1, y, z0, false); rail(x0, y, z1, x1, y, z1, false); } else { rail(x0, y, z0, x0, y, z1, false); rail(x1, y, z0, x1, y, z1, false); }
}

// ---- the house itself: slabs with their holes, walls, pillars
type Rect = [x0: number, x1: number, z0: number, z1: number];
/** The holes the big ramps go down through, by the floor they are in. */
export const HOLES: Record<1 | 2 | 3, Rect> = { 3: [20, 36, -6, 6], 2: [-36, -20, -6, 6], 1: [12.7, 23.3, -13, 3] };
/** Ways through the wall between the house and the wing: the goods door, and the ramp back up. */
export const DOORS: [x0: number, x1: number, top: number][] = [[11.5, 24.5, 6.6], [44, 56, 6]];
for (let k = 0; k <= 4; k++) {
    const y = k * T, own = { own: true, mat: (k ? MAT.wood : MAT.concrete) as Mat, tint: '#ffffff' }, h = HOLES[k as 1];
    if (k === 0) { const u = LIFT; box(-X, u.x0, -Z, Z, -5, 0, own); box(u.x1, X, -Z, Z, -5, 0, own); box(u.x0, u.x1, -Z, u.z0, -5, 0, own); box(u.x0, u.x1, u.z0, Z, -SLAB, 0, own); box(u.x0, u.x1, u.z0, Z, WING.floor - 1, WING.floor, own); } // (under the lift one comes in from the wing)
    else if (!h) box(-X, X, -Z, Z, y - SLAB, y, own);
    else { box(-X, h[0], -Z, Z, y - SLAB, y, own); box(h[1], X, -Z, Z, y - SLAB, y, own); box(h[0], h[1], -Z, h[2], y - SLAB, y, own); box(h[0], h[1], h[3], Z, y - SLAB, y, own); }
}
const wall = { own: true, mat: MAT.wall, tint: '#ffffff' } as const;
box(-X - 0.8, X + 0.8, -Z - 0.8, -Z, -5, ROOF, wall); box(-X - 0.8, -X, -Z, Z, -5, ROOF, wall); box(X, X + 0.8, -Z, Z, -5, ROOF, wall);
// (the wall to the wing, with its doors: pieces between them and over them; the lift's opening is low, in the wing)
box(-X, LIFT.x0, Z, Z + 0.8, 6.6, ROOF, wall); box(LIFT.x0, X, Z, Z + 0.8, 6, ROOF, wall);
box(-X, 11.5, Z, Z + 0.8, -5, 6.6, wall); box(24.5, LIFT.x0, Z, Z + 0.8, -5, 6.6, wall); box(LIFT.x0, LIFT.x1, Z, Z + 0.8, -SLAB, 6, wall); box(LIFT.x1, 44, Z, Z + 0.8, -5, 6, wall); box(56, X, Z, Z + 0.8, -5, 6, wall);
box(WING.x0, WING.x1, Z, WING.z1, WING.floor - 1, WING.floor, { own: true, mat: MAT.concrete, tint: '#ffffff' });
box(WING.x0 - 0.8, WING.x0, Z + 0.8, WING.z1, -5, WING.eave, wall); box(WING.x1, WING.x1 + 0.8, Z + 0.8, WING.z1, -5, WING.eave, wall); box(WING.x0 - 0.8, WING.x1 + 0.8, WING.z1, WING.z1 + 0.8, -5, WING.ridge, wall);
export const PILLARS: [x: number, z: number, y0: number, y1: number, r: number][] = [];
const pillar = (x: number, z: number, y0: number, y1: number, r = 0.42) => { PILLARS.push([x, z, y0, y1, r]); box(x - r, x + r, z - r, z + r, y0, y1, { own: true, mat: MAT.wall, tint: '#ffffff' }); };
for (let k = 0; k < 4; k++) for (let x = -48; x <= 48; x += 12) for (const z of [-7, 7]) { if (k === 0 && z === 7 && x === 12) { pillar(11.4, z, 0, T - SLAB); continue; } pillar(x, z, k * T, k * T + T - SLAB); }
for (let z = 37; z < 138; z += 16) for (const x of [9, 42]) pillar(x, z, WING.floor, 12, 0.36);
// the lift: two sides in the house all the way up, and its back in the wing's cellar
box(LIFT.x0 - 0.3, LIFT.x0, LIFT.z0, LIFT.z1, 0, ROOF - SLAB, { mat: MAT.steel, tint: '#5d6a63' }); box(LIFT.x1, LIFT.x1 + 0.3, LIFT.z0, LIFT.z1, 0, ROOF - SLAB, { mat: MAT.steel, tint: '#5d6a63' });

// ---- the windows
const PITCH = 5.7;
for (let k = 0; k < 4; k++) {
    for (let i = 0; i < 20; i++) { const x = -X + PITCH * (i + 0.5); panes.push({ x, y: k * T + 3.9, z: -Z, w: 4.1, h: 3.2, out: 2 }); if (x < WING.x0 - 2) panes.push({ x, y: k * T + 3.9, z: Z, w: 4.1, h: 3.2, out: 0 }); }
    for (let i = 0; i < 7; i++) { const z = -18 + 6 * i; panes.push({ x: X, y: k * T + 3.9, z, w: 4.1, h: 3.2, out: 1 }); panes.push({ x: -X, y: k * T + 3.9, z, w: 4.1, h: 3.2, out: 3 }); }
}
for (let z = 27; z < 139; z += 5.8) for (const [x, out] of [[WING.x0, 3], [WING.x1, 1]] as const) panes.push({ x, y: WING.floor + 7.2, z, w: 3.6, h: 4.2, out });

// ---- Plan 4, Kontoret: the start, desks to grind, and down through the floor
const K = 3 * T, desk = { mat: MAT.timber, tint: '#b98a55' } as const, red = { mat: MAT.ply, tint: '#d8432f' } as const, teal = { mat: MAT.ply, tint: '#2aa198' } as const, pink = { mat: MAT.ply, tint: '#e0468f' } as const, yellow = { mat: MAT.ply, tint: '#e8b02a' } as const, bare = { mat: MAT.ply, tint: '#c9a06a' } as const;
box(-X, -51, -5, 5, K, K + 2.4, bare); slope(-51, -44, -5, 5, K, 1, K + 2.4, K, bare);
slope(-32, -27, -4, 4, K, 1, K, K + 1.3, red); box(-27, -20, -4, 4, K, K + 1.3, red); slope(-20, -14, -4, 4, K, 1, K + 1.3, K, red); rail(-27, K + 1.9, 0, -20, K + 1.9, 0);
for (const x of [-38, -22, -6, 10]) { bench(x, x + 9, -14.6, -13.2, K, 0.85, desk); if (x < 10) bench(x + 1, x + 10, 12.4, 13.8, K, 0.85, desk); }
kicker(-44, -41, -15.6, -12.2, K, 1, 0.9, yellow);
rail(-4, K + 0.55, 0, 10, K + 0.55, 0); kicker(-9, -6.4, -1.5, 1.5, K, 1, 0.6, bare);
quarter(X, -20, 13, K, 1, 2.1, teal); quarter(-X, -20, -8, K, 3, 2.1, pink); quarter(-X, 8, 20, K, 3, 2.1, pink);
for (const z of [-6.3, 6]) { box(20, 36, z, z + 0.3, K, K + 0.75, { mat: MAT.steel, tint: '#e8b02a' }); rail(20, K + 0.79, z + 0.15, 36, K + 0.79, z + 0.15); }
slope(20, 39, -6, 6, 2 * T, 1, 3 * T, 2 * T, { ...bare, soft: 0.24 });
// ---- Plan 3, Måleriet: paint everywhere, walls to ride up, a spine, and the way on
const M = 2 * T;
quarter(X, -18, 18, M, 1, 2.2, yellow); quarter(Z, -1, 26, M, 0, 3, pink); quarter(Z, 36, 52, M, 0, 2.6, teal); quarter(-X, -20, 20, M, 3, 2.1, teal);
{ const p = blocks.length; quarter(4, -5, 5, M, 1, 1.7, red); quarter(4 - 1.8, -5, 5, M, 3, 1.7, red); blocks.splice(p + 1, 1); } // (back to back over one deck: a spine)
rail(18, M + 0.6, -14, -2, M + 0.6, -14); kicker(20, 23, -15.6, -12.4, M, 3, 0.75, yellow);
bench(-16, -6, 12, 13.4, M, 0.7, { mat: MAT.steel, tint: '#3c6fb0' }); bench(-48, -40, -14.6, -13, M, 0.7, { mat: MAT.steel, tint: '#c2452e' });
slope(-12, -7, -5, 5, M, 3, M, M + 1, bare); slope(-17, -12, -5, 5, M, 3, M + 1, M, bare);
slope(-39, -20, -6, 6, T, 3, 2 * T, T, { ...bare, soft: 0.24 });
// ---- Plan 2, Snickeriet: the belt with its gap, machines, and the steep way down to the dock
const S = T, iron = { mat: MAT.steel, tint: '#4f7d62' } as const;
quarter(-X, -19, 19, S, 3, 2.2, red); quarter(X, -19, 12, S, 1, 2.2, pink);
slope(-36, -28, -17, -12, S, 1, S, S + 1.9, bare); box(-28, -13, -17, -12, S, S + 1.9, { mat: MAT.rubber, tint: '#2b2b2e', belt: 5 }); blocks[blocks.length - 1]!.dir = 1;
kicker(-13, -11, -17, -12, S + 1.9, 1, 0.45, bare); blocks[blocks.length - 1]!.base = S; slope(-6, 3, -17, -12, S, 1, S + 2, S, bare);
bench(-26, -18, 12.6, 14.2, S, 0.9, iron); bench(-12, -4, 12.6, 14.2, S, 0.9, iron); bench(2, 10, 12.6, 14.2, S, 0.9, iron); kicker(-32, -29, 11.4, 15.4, S, 1, 0.9, yellow);
slope(-12, -7, -3, 3, S, 1, S, S + 1.2, teal); slope(-3, 2, -3, 3, S, 1, S + 1.2, S, teal); box(-7, -3, -3, 3, S, S + 1.2, teal); rail(-7, S + 1.75, 0, -3, S + 1.75, 0);
bench(30, 42, -14.6, -13, S, 0.8, iron); rail(28, S + 0.6, 0, 46, S + 0.6, 0);
slope(12.7, 23.3, -13, 5, 0, 0, T, 0, { ...bare, soft: 0.24 });
// ---- Plan 1, Lastkajen: a little street by the door, and the jump off the dock
kicker(13.5, 22.5, 15.2, 20.9, 0, 0, 2.3, red);
quarter(-X, -19, 19, 0, 3, 2.4, yellow); bench(-40, -30, -13.4, -12, 0, 0.6, { mat: MAT.concrete, tint: '#d8d4cc' }); bench(-24, -14, -13.4, -12, 0, 0.6, { mat: MAT.concrete, tint: '#d8d4cc' });
slope(-34, -29, -4, 4, 0, 1, 0, 1.3, pink); box(-29, -24, -4, 4, 0, 1.3, pink); slope(-24, -19, -4, 4, 0, 1, 1.3, 0, pink); rail(-36, 0.6, 13, -18, 0.6, 13); rail(-10, 0.55, 0, 2, 0.55, 0);
quarter(X, -19, 12, 0, 1, 2.2, teal);
// ---- the wing: a long landing, a gap over the trailer, a big wall at the end, and the ramp back up
const W = WING.floor;
slope(11, 25, 29.5, 34.5, W, 0, W, W + 3.1, bare); box(11, 25, 34.5, 37, W, W + 3.1, bare); slope(11, 25, 37, 52, W, 0, W + 3.1, W, { ...bare, soft: 0.16 });
slope(13, 23, 70, 77, W, 0, W, W + 2.4, { ...yellow, soft: 0.5 }); blocks[blocks.length - 1]!.prof = [...Array(15)].map((_, i) => { const t = i / 14; return [t * 7, W + 2.4 * (0.5 * t + 0.5 * t * t)] as const; });
box(14, 22, 78.4, 84, W, W + 2.1, { mat: MAT.steel, tint: '#2f5fa8' }); slope(13, 23, 85.5, 98, W, 0, W + 2.4, W, { ...yellow, soft: 0.16 });
quarter(WING.z1, 4, 26.6, W, 0, 4.2, { mat: MAT.ply, tint: '#d8432f' }); quarter(WING.z1, 35.4, 51, W, 0, 4.2, { mat: MAT.ply, tint: '#d8432f' }); quarter(WING.x0, 78, 122, W, 3, 2.4, teal); quarter(WING.x1, 62, 122, W, 1, 2.4, pink);
bench(34, 36, 50, 66, W, 0.7, { mat: MAT.timber, tint: '#a9793f' }); rail(34, W + 0.7, 78, 34, W + 0.7, 96); rail(40, W + 0.9, 104, 40, W + 0.5, 118);
slope(45, 55, 21, 43, W, 2, W, 0, { mat: MAT.concrete, tint: '#cfcac0' });

// ---- the lift at the bottom: a steel tower with its opening towards whoever comes down the wing
{ const u = LOWLIFT, o = { mat: MAT.steel, tint: '#5d6a63' } as const; box(u.x0 - 0.3, u.x0, u.z0, u.z1, W, 8.4, o); box(u.x1, u.x1 + 0.3, u.z0, u.z1, W, 8.4, o); box(u.x0, u.x1, u.z0, u.z0 + 0.3, W + 4.6, 8.4, o); }
// ---- the furniture works' own goods, as large as houses: a chair and a table to ride up on, a sofa whose back is a quarterpipe
// (the chair and the table are drawn by view/giants.ts)
export const GIANT = { chair: { x: 18, z: 116.4, half: 2.8, seat: W + 4.6, thick: 0.5, back: 5.2 }, table: { x0: 43.6, x1: 50.8, z0: 78, z1: 90, top: W + 2.4, thick: 0.35 } } as const;
const solid = { own: true, mat: MAT.timber } as const, rule = { mat: MAT.ply, tint: '#f0c52e' } as const;
/** The folding rules one rides up on: where they lie, for the marks on them. */
export const RULES: Block[] = [];
{
    const { x, z, half: h, seat, thick, back } = GIANT.chair; RULES.push(slope(x - 1.8, x + 1.8, 98.6, z - h + 0.02, W, 0, W, seat, { ...rule, soft: 0.12 }));
    box(x - h, x + h, z - h, z + h, seat - thick, seat, solid); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(x + sx * (h - 0.25) - 0.22, x + sx * (h - 0.25) + 0.22, z + sz * (h - 0.25) - 0.22, z + sz * (h - 0.25) + 0.22, W, seat - thick, solid);
    // (its back stands across the way: one goes through the inner bow)
    for (const sx of [-1, 1]) for (const w of [h - 0.2, 1.65]) box(x + sx * w - 0.13, x + sx * w + 0.13, z + h - 0.35, z + h - 0.1, seat, seat + back * 0.6, solid);
}
{
    const { x0, x1, z0, z1, top, thick } = GIANT.table; box(x0, x1, z0, z1, top - thick, top, solid); for (const x of [x0 + 0.6, x1 - 0.6]) { for (const z of [z0 + 0.6, z1 - 0.6]) box(x - 0.25, x + 0.25, z - 0.25, z + 0.25, W, top - thick, solid); }
    RULES.push(slope(45, 49.4, 69, z0 + 0.02, W, 0, W, top, { ...rule, soft: 0.14 }), slope(45, 49.4, z1 - 0.02, 99, W, 0, top, W, { ...rule, soft: 0.14 })); rail(x0, top + 0.02, z0, x0, top + 0.02, z1, false); rail(x1, top + 0.02, z0, x1, top + 0.02, z1, false);
}
{
    const c = { mat: MAT.cloth, tint: '#b3263c' } as const, d = { mat: MAT.cloth, tint: '#8f1c30' } as const; box(WING.x0, 4.6, 55.6, 74.4, W, W + 1, c); slope(4.6, 7.8, 56.4, 73.6, W, 3, W, W + 1, { mat: MAT.cloth, tint: '#d9a441', soft: 0.3 }); quarter(WING.x0, 56.4, 73.6, W + 1, 3, 2.3, c);
    for (const z of [54.8, 73.6]) { box(WING.x0, 4.9, z, z + 1.6, W, W + 2, d); rail(-1, W + 2.02, z + 0.8, 4.9, W + 2.02, z + 0.8, false); }
}

// ---- what stands about: drawn by view/things.ts, solid like everything else
export type Thing = { kind: 'drum' | 'speaker' | 'chairs' | 'timber' | 'saw' | 'pallets' | 'sofa' | 'shelf'; x: number; y: number; z: number; /** quarter turns */ turn: 0 | 1 | 2 | 3; tint: string };
/** Half its breadth and depth, and its height. */
export const SIZE: Record<Thing['kind'], [number, number, number]> = { drum: [0.42, 0.42, 1.25], speaker: [1.1, 0.8, 3.3], chairs: [1.9, 1.9, 2.9], timber: [3, 0.8, 1.3], saw: [1.5, 1, 1.5], pallets: [0.9, 0.9, 1.1], sofa: [1.5, 0.7, 0.9], shelf: [2.2, 0.5, 2.3] };
export const THINGS: Thing[] = [];
const thing = (kind: Thing['kind'], x: number, y: number, z: number, turn: Thing['turn'] = 0, tint = '#b98a55') => { const [w, d, h] = SIZE[kind], a = turn % 2 ? d : w, b = turn % 2 ? w : d; THINGS.push({ kind, x, y, z, turn, tint }); box(x - a, x + a, z - b, z + b, y, y + h, { own: true, mat: MAT.timber }); };
thing('sofa', -46, K, 17.5, 0, '#a8283a'); thing('shelf', -30, K, 20.3, 0); thing('shelf', -24, K, 20.3, 0); thing('speaker', -12, K, 19.6, 0); thing('chairs', 24, K, 17.6, 0, '#c99a5c'); thing('shelf', 42, K, 20.3); thing('sofa', -33, K, -18.4, 2, '#2b6f77');
for (const [x, z, c] of [[-27, 18.6, '#c2452e'], [-26, 19.3, '#2a7fa8'], [-25.1, 18.7, '#d9a520'], [-3, -18.8, '#4f8a3c'], [-2, -19.2, '#c43c7c'], [32, -9, '#2a7fa8'], [32.9, -9.2, '#d9a520'], [-44, 9, '#c43c7c'], [45, 9.4, '#c2452e']] as const) thing('drum', x, M, z, 0, c);
thing('speaker', -33, M, 19.6, 0); thing('shelf', -46, M, 20.3); thing('pallets', 9, M, -18.9, 0);
thing('saw', -44, S, 17.6, 0, '#4f7d62'); thing('saw', -20, S, 18.6, 0, '#3f6f8a'); thing('timber', -6, S, 19, 0); thing('timber', 10, S, 19, 0); thing('chairs', 42, S, 17, 0, '#8a5a34'); thing('speaker', 50, S, 19.6, 0); thing('saw', 40, S, -18.6, 2, '#a8432f'); thing('timber', -20, S, 9.6, 0);
thing('pallets', -46, 0, 18.6); thing('pallets', -43.8, 0, 18.8); thing('speaker', -6, 0, 19.6, 0); thing('chairs', 0, 0, 16, 0, '#b07a45'); thing('timber', -52, 0, -18.9, 0); thing('drum', 34.9, 0, -9, 0, '#2a7fa8'); thing('drum', 9.5, 0, 17.6, 0, '#c2452e');
thing('speaker', 3.5, W, 23.2, 2); thing('pallets', 31.6, W, 47, 0); thing('pallets', 31.6, W, 49, 0); thing('timber', 53, W, 52, 1); thing('chairs', 52, W, 132, 0, '#c99a5c'); thing('chairs', 3, W, 42, 0, '#8a5a34'); thing('drum', 27, W, 78, 0, '#d9a520'); thing('drum', 27.6, W, 79.1, 0, '#c43c7c');

// ---- what flies when one rides into it (loose.ts): where each piece stands from the start
export type Loose = { kind: 'chair' | 'stool' | 'table'; x: number; y: number; z: number; yaw: number; tint: string };
export const LOOSE: Loose[] = [];
const BEECH = '#c08a4e', WALNUT = '#6f4427', WET = ['#e0468f', '#2aa198', '#e8b02a', '#d8432f'];
const loose = (kind: Loose['kind'], x: number, y: number, z: number, yaw = 0, tint = BEECH) => { LOOSE.push({ kind, x, y, z, yaw, tint }); };
/** A table with its chairs round it. */
const cafe = (x: number, y: number, z: number, tint = BEECH) => { loose('table', x, y, z, 0, tint); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.5; loose('chair', x + Math.sin(a) * 0.95, y, z + Math.cos(a) * 0.95, a, tint); } };
for (const x of [-36.5, -31.5, -20.5, -4.5, 11.5]) loose('chair', x, K, -11.9, 0.3, WALNUT); cafe(-43, K, 6.5, WALNUT); cafe(-9, K, 8.6); cafe(15.6, K, -8.8, WALNUT); for (let i = 0; i < 4; i++) loose('chair', -37 + i * 0.05, K, -3 + i * 2, 1.5);
// (Måleriet: newly painted, in rows to dry)
for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) loose('chair', 26 + i * 1.5, M, -12 + j * 1.3, 0, WET[(i + j) % 4]!); for (let i = 0; i < 6; i++) loose('stool', -2 - i * 1.4, M, -9.6, 0, WET[i % 4]!);
for (let i = 0; i < 5; i++) loose('chair', -36.5 + i * 1.5, S, 9.2, 2.2 + i, BEECH); for (let i = 0; i < 4; i++) loose('stool', 20 + i * 1.3, S, 9.5, 0, WALNUT); cafe(-42, S, 3);
cafe(-17, 0, -7); cafe(-46, 0, 10, WALNUT); for (let i = 0; i < 4; i++) loose('chair', 30 + i * 1.4, 0, -4, 3, BEECH);
// (the wing: set up like skittles after the first landing, and a café under the big chair)
for (let j = 0; j < 4; j++) for (let i = 0; i <= j; i++) loose('chair', 18 + (i - j / 2) * 1.3, W, 60 + j * 1.2, Math.PI, j % 2 ? WALNUT : BEECH); cafe(18, W, 117.5, WALNUT); cafe(47, W, 84); for (let i = 0; i < 5; i++) loose('stool', 29 + i * 1.5, W, 121, 0, WET[i % 4]!);

export type Hit = { h: number; /** the slope's rise along x and along z */ gx: number; gz: number; b: Block | null };
const CELL = 4, GX0 = -60, GZ0 = -24, NX = 31, NZ = 43;
export class Level {
    readonly blocks = blocks; readonly rails = rails; readonly panes = panes;
    private cells: Block[][] = Array.from({ length: NX * NZ }, () => []);
    constructor() {
        for (const b of blocks) for (let i = Math.max(0, Math.floor((b.x0 - GX0) / CELL)); i <= Math.min(NX - 1, Math.floor((b.x1 - GX0) / CELL)); i++) for (let j = Math.max(0, Math.floor((b.z0 - GZ0) / CELL)); j <= Math.min(NZ - 1, Math.floor((b.z1 - GZ0) / CELL)); j++) this.cells[j * NX + i]!.push(b);
    }
    at(x: number, z: number): readonly Block[] { const i = Math.floor((x - GX0) / CELL), j = Math.floor((z - GZ0) / CELL); return i < 0 || j < 0 || i >= NX || j >= NZ ? [] : this.cells[j * NX + i]!; }
    /** What carries one at (x, z), at most `up` over y. */
    ground(x: number, z: number, y: number, up: number, out: Hit = { h: 0, gx: 0, gz: 0, b: null }): Hit {
        out.h = -1e9; out.b = null; out.gx = out.gz = 0; let s = 0;
        for (const b of this.at(x, z)) {
            if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 || b.base > y + up) continue;
            const h = heightOn(b, x, z); if (h <= y + up && h > out.h) { out.h = h; out.b = b; s = rise; }
        }
        if (out.b) { const d = out.b.dir; if (d % 2) out.gx = d === 1 ? s : -s; else out.gz = d === 0 ? s : -s; }
        return out;
    }
    /** Whether something solid stands there, for a body from y + `up` to y + `tall`; `flat`: ramps don't count. */
    solid(x: number, z: number, y: number, up: number, tall: number, flat = false): Block | null {
        for (const b of this.at(x, z)) if (!(flat && b.prof.length > 1) && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.base < y + tall && y + up < b.top && heightOn(b, x, z) > y + up) return b;
        return null;
    }
}
let rise = 0;
/** The height of a block's top at (x, z); how steep it is there is left in `rise`. */
export function heightOn(b: Block, x: number, z: number): number {
    const p = b.prof; rise = 0; if (p.length === 1) return p[0]![1];
    const s = b.dir === 0 ? z - b.z0 : b.dir === 1 ? x - b.x0 : b.dir === 2 ? b.z1 - z : b.x1 - x, n = p.length - 1, l = p[n]![0];
    let i = Math.min(n - 1, Math.max(0, Math.floor((s / l) * n))); while (i > 0 && p[i]![0] > s) i--; while (i < n - 1 && p[i + 1]![0] < s) i++;
    const a = p[i]!, c = p[i + 1]!, w = c[0] - a[0], t = Math.min(1, Math.max(0, (s - a[0]) / w)), m = (c[1] - a[1]) / w;
    // the steepness runs on evenly from piece to piece, so a curve is a curve
    const before = i > 0 ? (a[1] - p[i - 1]![1]) / (a[0] - p[i - 1]![0]) : m, after = i < n - 1 ? (p[i + 2]![1] - c[1]) / (p[i + 2]![0] - c[0]) : m;
    rise = t < 0.5 ? before + (m - before) * (0.5 + t) : m + (after - m) * (t - 0.5); return a[1] + (c[1] - a[1]) * t;
}
