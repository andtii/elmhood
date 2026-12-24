// Mallards and swans on the lakes (Waterfowl.tsx draws them): where a flock swims, by the ground and the water alone, and where each bird of it is at a moment of
// the shared clock. So every page has the same birds in the same places, and nothing is sent. Pure, tested.
import { hashString } from '@elmhood/protocol';
import { rng } from '../world/nature/rand.ts';

export type FowlKind = 'mallard' | 'swan';
export type Bird = { model: 'drake' | 'hen' | 'duckling' | 'swan'; size: number; /** how far behind the first it swims (s), and to its side (m) */ lag: number; side: number; phase: number; young: boolean };
export type Flock = { id: string; kind: FowlKind; /** the middle of its water, and how far from there it goes (m) */ x: number; z: number; r: number; /** the water's level */ level: number; seed: number; birds: Bird[] };
export type FowlPose = { x: number; z: number; yaw: number; /** 0..1: tail up, its head down after food */ dabble: number; v: number };
export const newFowlPose = (): FowlPose => ({ x: 0, z: 0, yaw: 0, dabble: 0, v: 0 });

/** What a cell of 250 m says of its water: how deep it is at a point (m; null: no water or not known), and its level. */
export type Water = { depth(x: number, z: number): number | null; level(x: number, z: number): number | null; /** whether boats go there, or skiers */ busy(x: number, z: number, r: number): boolean };

/** The depth where the water's level is `level` over ground at `ground`: only in the lake itself. Its level goes on over its banks, and over low land beside it. */
export const depthOf = (level: number | null, ground: number | null, lake: boolean) => (ground === null ? null : level === null || !lake ? -1 : level - ground);

const CELL = 250, ROAM = 7.5, SPARE = 1.5;
/** The young: hatched from this day of the year, over so many days (each family on one of its own), grown in so many, from such a size to such, and gone after
 *  that day. */
const YOUNG = { mallard: { from: 130, over: 35, grown: 58, least: 0.36, most: 0.94, to: 235 }, swan: { from: 148, over: 14, grown: 150, least: 0.27, most: 0.96, to: 330 } } as const;
/** Until such a size a duckling is in its down (some five weeks). */
const IN_DOWN = 0.7;
/** The day of the year of a date (YYYY-MM-DD). */
export const dayOf = (date: string) => Math.round((Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) - Date.UTC(+date.slice(0, 4), 0, 0)) / 864e5);
/** So many cells with room for one have a flock; every one by a bathing place does. */
const SHARE = 0.38;
/** How deep the water is all round where they swim (m): more than where reeds grow (swim/bed.ts), so never at a shore's edge. A shore is no farther off than this from there. */
const DEEP = 1.4, SHORE = [16, 24, 34];
const around = (n: number, f: (dx: number, dz: number) => boolean, all: boolean) => { for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; if (f(Math.cos(a), Math.sin(a)) !== all) return !all; } return all; };

/** The flock of the cell whose north-west corner is (x0, z0), on a date (YYYY-MM-DD); `baths`: where people bathe, ducks near them. */
export function flockIn(id: string, x0: number, z0: number, date: string, w: Water, baths: readonly (readonly [number, number])[] = []): Flock | null {
    const r = rng(hashString(`fowl:${id}`)), want = r(), kind: FowlKind = r() < 0.3 ? 'swan' : 'mallard', seed = Math.floor(r() * 2 ** 31);
    const bath = baths.find(([x, z]) => x > x0 - 60 && x < x0 + CELL + 60 && z > z0 - 60 && z < z0 + CELL + 60);
    if (want > SHARE && !bath) return null;
    // (open water from edge to edge has no shore to keep to: known at once, not after asking round every spot)
    let dry = false;
    for (let x = x0 + 5; x < x0 + CELL && !dry; x += 10) for (let z = z0 + 5; z < z0 + CELL && !dry; z += 10) dry = (w.depth(x, z) ?? 1) < 0;
    if (!dry) return null;
    const spots: { x: number; z: number; o: number }[] = [], M = 16;
    for (let x = x0 + M; x <= x0 + CELL - M; x += 9) for (let z = z0 + M; z <= z0 + CELL - M; z += 9) spots.push({ x, z, o: bath ? Math.abs(Math.hypot(x - bath[0], z - bath[1]) - 26) : 0 });
    // (in an order of the cell's own; by a bathing place the nearest first)
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [spots[i], spots[j]] = [spots[j]!, spots[i]!]; }
    if (bath) spots.sort((a, b) => a.o - b.o);
    const deep = (x: number, z: number) => (w.depth(x, z) ?? -1) > DEEP, R = ROAM + SPARE, inCell = (x: number, z: number) => x > x0 && x < x0 + CELL && z > z0 && z < z0 + CELL;
    for (const { x, z } of spots) {
        if (!deep(x, z) || !around(8, (u, v) => deep(x + u * R, z + v * R), true)) continue;
        // (a shore in the cell itself: whether the next cell is there differs from page to page)
        if (!SHORE.some((d) => around(12, (u, v) => inCell(x + u * d, z + v * d) && (w.depth(x + u * d, z + v * d) ?? 1) < 0, false)) || w.busy(x, z, R + 6)) continue;
        return { id: `fowl:${id}`, kind, x, z, r: ROAM, level: w.level(x, z)!, seed, birds: birdsOf(kind, r, dayOf(date)) };
    }
    return null;
}

function birdsOf(kind: FowlKind, r: () => number, day: number): Bird[] {
    const Y = YOUNG[kind], family = r() < 0.6, age = day - Y.from - r() * Y.over, small = family && age >= 0 && day <= Y.to, size = Y.least + (Y.most - Y.least) * Math.min(1, age / Y.grown), out: Bird[] = [];
    const add = (model: Bird['model'], size: number, lag: number, side: number, y = false) => out.push({ model, size, lag, side, phase: r() * 10, young: y });
    if (kind === 'swan') {
        add('swan', 1, 0, 0);
        const n = small ? 2 + Math.floor(r() * 4) : 0;
        for (let i = 0; i < n; i++) add('swan', size * (0.96 + 0.08 * r()), 3.2 + i * (1 + 1.4 * size), (r() - 0.5) * 0.5, true);
        add('swan', 1.06, n ? 5.5 + n * (1 + 1.4 * size) : 5, 0.3);
    } else if (small) {
        // a mother and hers in a row behind her
        add('hen', 1, 0, 0);
        const n = 4 + Math.floor(r() * 5);
        for (let i = 0; i < n; i++) add(size < IN_DOWN ? 'duckling' : 'hen', size * (0.95 + 0.1 * r()), 1.15 + i * (0.35 + 0.75 * size), (r() - 0.5) * 0.2, true);
    } else for (let i = 0, n = 2 + Math.floor(r() * 5); i < n; i++) add(i % 2 ? 'hen' : 'drake', 1, i * 2.6 + r(), (r() - 0.5) * 1.8);
    return out;
}

/** The flocks drawn now, for the probe. */
export const liveFowl = new Map<string, Flock | null>();

/** They swim so long (s), then lie still for a while, all of them; the mallards with their tails up now and then. */
const SWIM = 46, REST = 17;
/** Metres of the way a second, about. */
const PACE: Record<FowlKind, number> = { mallard: 0.42, swan: 0.5 };

function way(f: Flock, s: number, o: { x: number; z: number }) {
    // (round and round, one way or the other, the ring now wider, now narrower: never to a stop and back)
    const a = PACE[f.kind] / f.r / 0.8, p = f.seed % 97, q = f.seed % 61, way = f.seed & 1 ? 1 : -1;
    o.x = f.x + f.r * (0.8 * Math.sin(a * s + p) + 0.14 * Math.sin(a * 2.31 * s + q));
    o.z = f.z + f.r * way * (0.8 * Math.cos(a * s + p) + 0.14 * Math.sin(a * 1.87 * s + p));
}
const at = { x: 0, z: 0 }, on = { x: 0, z: 0 };
const ease = (u: number) => u * u * (3 - 2 * u);

/** Bird `i` of a flock at `t` (s on the shared clock). */
export function fowlPose(f: Flock, i: number, t: number, out: FowlPose): FowlPose {
    const b = f.birds[i]!, T = t + (f.seed % 1000), round = Math.floor(T / (SWIM + REST)), u = T - round * (SWIM + REST), k = Math.min(1, u / SWIM);
    // (off slowly, and slowly to a stop)
    const s = round * SWIM + (u < SWIM ? SWIM * (k + (ease(k) - k) * 0.6) : SWIM) - b.lag;
    way(f, s, at); way(f, s + 0.5, on);
    const dx = on.x - at.x, dz = on.z - at.z, l = Math.hypot(dx, dz) || 1;
    out.x = at.x - (dz / l) * b.side; out.z = at.z + (dx / l) * b.side;
    out.yaw = Math.atan2(-dx, -dz);
    out.v = u < SWIM ? 2 * l : 0;
    // (each of them its own: some do, some don't)
    const w = u - SWIM - 2 - (b.phase % 5), dips = f.kind === 'mallard' && !b.young && hashString(`${f.id}:${i}:${round}`) % 100 < 55;
    out.dabble = dips && w > 0 && w < 6 ? ease(Math.min(1, w / 0.7)) * ease(Math.min(1, (6 - w) / 0.7)) : 0;
    return out;
}
