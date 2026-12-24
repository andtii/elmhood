// What grows in the lawns near the camera (lawn.ts draws it): tufts the mower left, daisies, dandelions and clover, in patches here and there. Where a
// lawn is follows from the tile and what is drawn on it, worked out in the tile's worker; what grows in it from the place alone. Pure, no three.js.
import { noise, openShare, type Homes } from '../../../../../packages/town-kit/src/open-ground.ts';
import { fillRing, markLine, type Grid } from '../gridMarks.ts';
import { hashXZ, rng } from './rand.ts';

type XZ = [number, number];
type Land = {
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
    areas: readonly { kind: string; ring: XZ[]; holes?: XZ[][]; mown?: boolean }[];
    buildings: readonly { footprint: XZ[] }[];
    rails: readonly { pts: XZ[] }[];
};
/** Land where a lawn is, when nothing is laid on it. */
const LAWN = /^(residential|grass)$/;
/** Land that is none, whatever lies round it: a wood has its own floor, a field its own grass, a pitch is a pitch, and a churchyard has paths laid by hand. */
const NONE = /^(forest|farmland|water|sand|railway|parking|bus_station|pitch|platform|paved|industrial|commercial|cemetery)$/;

/** 1 where the tile has a lawn, a point a metre: not under what is `laid` (the drawn streets' corners and their triangles), a garden's paths, houses, tracks. */
export function lawnMask(t: Land, homes: Homes, laid: readonly ({ position: ArrayLike<number>; index: ArrayLike<number> } | null)[], strips: readonly { a: readonly [number, number]; b: readonly [number, number]; w: number }[]): { g: Grid; lawn: Uint8Array } {
    const g: Grid = { n: 250, step: 1, x0: t.bounds.minX + 0.5, z0: t.bounds.minZ + 0.5 }, size = g.n * g.n, lawn = new Uint8Array(size).fill(1), kept = new Uint8Array(size), one = new Uint8Array(size), hard = new Uint8Array(size);
    for (const a of t.areas) {
        if (!LAWN.test(a.kind) && !NONE.test(a.kind)) continue;
        // (only the rows it reaches)
        let lo = Infinity, hi = -Infinity;
        for (const [, z] of a.ring) { lo = Math.min(lo, z); hi = Math.max(hi, z); }
        const from = Math.max(0, Math.floor(lo - g.z0)) * g.n, to = Math.min(g.n, Math.ceil(hi - g.z0) + 1) * g.n, is = LAWN.test(a.kind) ? 1 : 0;
        if (from >= to) continue;
        one.fill(0, from, to);
        fillRing(g, one, a.ring);
        if (a.holes?.length) { const out = new Uint8Array(size); for (const h of a.holes) fillRing(g, out, h); for (let k = from; k < to; k++) if (out[k]) one[k] = 0; }
        for (let k = from; k < to; k++) if (one[k]) { lawn[k] = is; kept[k] = a.mown ? 1 : 0; }
    }
    const three: XZ[] = [[0, 0], [0, 0], [0, 0]];   // (the same for all of them: a tile has some fifty thousand)
    for (const l of laid) if (l) for (let i = 0; i < l.index.length; i += 3) {
        for (let q = 0; q < 3; q++) { const v = l.index[i + q]! * 3; three[q]![0] = l.position[v]!; three[q]![1] = l.position[v + 2]!; }
        fillRing(g, hard, three);
    }
    for (const b of t.buildings) fillRing(g, hard, b.footprint);
    for (const s of strips) markLine(g, hard, [s.a, s.b], s.w / 2 + 0.3);
    for (const r of t.rails) markLine(g, hard, r.pts, 5);
    for (let k = 0; k < size; k++) if (!lawn[k]) hard[k] = 1;
    for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) {
        const k = j * g.n + i;
        if (!lawn[k]) continue;
        // (a point beside something else is too near it, and so is the tile's edge, past which nobody has looked)
        for (let dj = -1; dj <= 1 && lawn[k]; dj++) for (let di = -1; di <= 1; di++) { const x = i + di, z = j + dj; if (x < 0 || z < 0 || x >= g.n || z >= g.n || hard[z * g.n + x]) { lawn[k] = 0; break; } }
        // (out from the houses the fields begin, with grass of their own: meadow.ts)
        if (lawn[k] && !kept[k] && openShare(g.x0 + i, g.z0 + j, homes) > LAWN_ENDS) lawn[k] = 0;
    }
    return { g, lawn };
}

/** Farther out from the houses than this (openShare) the fields have grass of their own (meadow.ts, from 0.9). */
export const LAWN_ENDS = 0.85;
export const LAWN_KINDS = ['tufts', 'daisies', 'dandelions', 'clover'] as const;
export type LawnKind = (typeof LAWN_KINDS)[number];
/** How far apart (m) the places are where a patch may be, and how far one reaches from its middle at `s` 1. */
const APART = 2.6;
export const LAWN_PATCH = 1.1;
/** Eight ways out from a patch's middle. */
const ROUND = [[1, 0], [0.71, 0.71], [0, 1], [-0.71, 0.71], [-1, 0], [-0.71, -0.71], [0, -1], [0.71, -0.71]] as const;
/** Numbers a patch: x, z, its turn, its size, its kind (LAWN_KINDS). */
export const LAWN_EACH = 5;

/** The patches in a tile's lawn. */
export const lawnOf = ({ g, lawn }: { g: Grid; lawn: Uint8Array }) => lawnPatches(g.x0, g.z0, g.n * g.step, (x, z) => { const i = Math.round((x - g.x0) / g.step), j = Math.round((z - g.z0) / g.step); return i >= 0 && j >= 0 && i < g.n && j < g.n && lawn[j * g.n + i] === 1; });

/** The patches in a square `size` m wide from (x0, z0), where `is` says it is lawn: all of a patch is. */
export function lawnPatches(x0: number, z0: number, size: number, is: (x: number, z: number) => boolean): Float32Array {
    const out: number[] = [], M = Math.floor(size / APART);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
        const cx = x0 + (i + 0.5) * APART, cz = z0 + (j + 0.5) * APART;
        if (!is(cx, cz)) continue;
        const r = rng(hashXZ(cx, cz, 101)), x = cx + (r() - 0.5) * APART * 0.9, z = cz + (r() - 0.5) * APART * 0.9, s = 0.7 + r() * 0.6, pick = r(), turn = r() * 6.28;
        // each has stretches of lawn of its own, where it grows close, and is hardly met outside them
        const thick = (salt: number, wide: number, from: number) => noise(cx, cz, wide, salt) > from;
        const kind = thick(41, 17, 0.57) && pick < 0.75 ? 1 : thick(42, 21, 0.57) && pick < 0.7 ? 2 : thick(43, 14, 0.57) && pick < 0.8 ? 3 : pick < 0.3 ? 0 : pick > 0.985 ? 2 : -1;
        const round = LAWN_PATCH * s;
        if (kind >= 0 && is(x, z) && ROUND.every(([u, v]) => is(x + u * round, z + v * round))) out.push(x, z, turn, s, kind);
    }
    return Float32Array.from(out);
}

/** What shows of a kind on a day of the year: null, nothing. In winter there is straw where the daisies were. */
export function lawnLook(kind: LawnKind, day: number): 'tufts' | 'daisies' | 'dandelions' | 'clocks' | 'leaves' | 'clover' | 'straw' | null {
    switch (kind) {
        case 'tufts': return 'tufts';
        case 'daisies': return day > 105 && day < 290 ? 'daisies' : day > 312 || day < 95 ? 'straw' : null;                                       // mid-April .. mid-October
        case 'dandelions': return day < 118 || day > 300 ? null : day < 150 ? 'dandelions' : day < 166 ? 'clocks' : 'leaves';   // yellow in May, clocks in early June
        case 'clover': return day < 125 || day > 300 ? null : day > 158 && day < 262 ? 'clover' : 'leaves';        // in flower from June to mid-September
    }
}

/** What stands in a made-up flower bed on a day of the year (gardens/models.ts): the bare earth of winter, spring's bulbs, leaves before the summer's flowers, those, and their brown stalks. */
export type BedLook = 'earth' | 'bulbs' | 'leaves' | 'flowers' | 'stalks';
export const bedLook = (day: number): BedLook =>
    day < 95 || day > 325 ? 'earth' : day < 148 ? 'bulbs' : day < 163 ? 'leaves' : day < 278 ? 'flowers' : 'stalks';   // 5 April, 28 May, 12 June, 5 October, 21 November
