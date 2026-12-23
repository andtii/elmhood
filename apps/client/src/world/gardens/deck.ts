// A wooden deck by a house, as it was seen (looks.ts `garden.decks`): level, over the highest ground under it, with steps down where it is high.
// One walks on it. Laid out with the garden (seen.ts) and drawn with it (gardenGeo.ts). Pure.
import type { Deck, XZ } from '@elmhood/town-kit';
import { segDist } from '../../../../../packages/protocol/src/segment.ts';
import { obox, paint } from '../nature/barrierGeo.ts';
import { hex, type Geo } from '../nature/geo.ts';
import { sampleGrid } from '../../../../../packages/protocol/src/pastEdge.ts';
import type { Site } from '../site.ts';
import type { Front } from './seen.ts';

/** From a to b along the house, `w` wide, its top at `y` (above sea level) and its sides down to `foot`; `steps`: from its edge outwards. */
export type GardenDeck = { a: XZ; b: XZ; w: number; y: number; foot: number; colour?: string; steps?: { from: XZ; to: XZ; low: number } };

/** Higher than this over the ground beside it a deck has steps (m), so high each at most, so deep and half so wide. */
const HIGH = 0.3, RISE = 0.18, TREAD = 0.3, HALF = 0.6;
/** So much of it is over the ground everywhere (m). */
const OVER = 0.06;
/** How wide a board is as it is drawn (m): two real ones, or it would only shimmer from the street. */
const BOARD = 0.29;

/** Is `p` on the deck, or within `room` of it? */
export function onDeck(d: GardenDeck, p: XZ, room = 0): boolean {
    const L = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]), ux = (d.b[0] - d.a[0]) / L, uz = (d.b[1] - d.a[1]) / L, x = p[0] - d.a[0], z = p[1] - d.a[1], along = x * ux + z * uz;
    return along > -room && along < L + room && Math.abs(x * uz - z * ux) < d.w / 2 + room;
}

/** Where a deck lies in the front's frame `f`. `lines`: what stands on it, which its steps keep clear of. */
export function layDeck(d: Deck, f: Front, near: Site, lines: readonly (readonly [XZ, XZ])[]): GardenDeck | null {
    const [a0, a1] = [Math.min(...d.along), Math.max(...d.along)], [o0, o1] = [Math.min(...d.out), Math.max(...d.out)], mid = (o0 + o1) / 2;
    if (a1 - a0 < 0.5 || o1 - o0 < 0.5 || !near.terrain) return null;
    const ground = (p: XZ) => sampleGrid(near.terrain!, ...p), under = [0, 0.25, 0.5, 0.75, 1].flatMap((k) => [0, 0.5, 1].map((q) => ground(f.at(a0 + (a1 - a0) * k, o0 + (o1 - o0) * q))));
    const y = Math.max(ground(f.at((a0 + a1) / 2, o1)) + (d.h ?? 0.15), Math.max(...under) + OVER), out: GardenDeck = { a: f.at(a0, mid), b: f.at(a1, mid), w: o1 - o0, y, foot: Math.min(...under) - 0.3, ...(d.colour && { colour: d.colour }) };
    // the steps: where they were seen, else in the middle of the side to the street, or where there is room
    const spots: [a: number, o: number, da: number, dO: number][] = d.steps
        ? [([[d.steps[0], o1, 0, 1], [a0, d.steps[1], -1, 0], [a1, d.steps[1], 1, 0]] as [number, number, number, number][]).sort((p, q) => Math.hypot(p[0] - d.steps![0], p[1] - d.steps![1]) - Math.hypot(q[0] - d.steps![0], q[1] - d.steps![1]))[0]!]
        : [...[0.5, 0.25, 0.75, 0.1, 0.9].map((k): [number, number, number, number] => [a0 + (a1 - a0) * k, o1, 0, 1]), [a0, mid, -1, 0], [a1, mid, 1, 0]];
    for (const [a, o, da, dO] of spots) {
        const from = f.at(a, o), beside = f.at(a + da * 0.6, o + dO * 0.6), low = ground(beside), n = Math.ceil((y - low) / RISE) - 1;
        if (!d.steps && (y - low <= HIGH || near.inHouse(...beside) || lines.some(([p, q]) => segDist(...from, p, q) < HALF + 0.1))) continue;
        if (n > 0) out.steps = { from, to: f.at(a + da * n * TREAD, o + dO * n * TREAD), low };
        break;
    }
    return out;
}

/** Draws it, solid: boards along the house, a shade apart, and its sides. */
export function addDeck(d: GardenDeck, g: Geo, col: { v: number[]; i: number[] }) {
    const base = paint(hex(d.colour ?? '#8b8378')), side = base.clone().multiplyScalar(0.8), n = Math.max(1, Math.round(d.w / BOARD)), w = d.w / n, L = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]), nx = -(d.b[1] - d.a[1]) / L, nz = (d.b[0] - d.a[0]) / L;
    obox(g, null, d.a, d.b, d.foot, d.foot, d.y, d.y, d.w / 2, side, undefined, undefined, [2, 3, 4, 5]);
    for (let i = 0; i < n; i++) {
        const o = (i + 0.5) * w - d.w / 2, at = (p: XZ): XZ => [p[0] + nx * o, p[1] + nz * o];
        obox(g, null, at(d.a), at(d.b), d.y, d.y, d.y, d.y, w / 2, base.clone().multiplyScalar([1, 0.9, 0.96, 0.87][i % 4]!), undefined, undefined, [0]);
    }
    obox(null, col, d.a, d.b, d.foot, d.foot, d.y, d.y, d.w / 2);
    if (!d.steps) return;
    const { from, to, low } = d.steps, far = Math.hypot(to[0] - from[0], to[1] - from[1]), k = Math.round(far / TREAD), at = (i: number): XZ => [from[0] + ((to[0] - from[0]) * i) / k, from[1] + ((to[1] - from[1]) * i) / k];
    for (let i = 0; i < k; i++) {
        const y = d.y - ((d.y - low) * (i + 1)) / (k + 1);
        obox(g, null, at(i), at(i + 1), low - 0.3, low - 0.3, y, y, HALF, side, undefined, base, [0, 2, 3, 5]);
        obox(null, col, at(i), at(i + 1), low - 0.3, low - 0.3, y, y, HALF);
    }
}
