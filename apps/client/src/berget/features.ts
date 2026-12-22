// What stands on the mountain: kickers, rocks, spruces, the hut, the lift, the piste's markers. Placed by
// rule from the field, the same every time, so everyone meets the same tree. Pure.
import { clamp, hash2, noise, rand2, smooth } from './noise.ts';
import { DENS } from './beasts.ts';
import { makeRails, ramp, type Rail } from './rails.ts';
import { between, CELL, forestX, heightAt, N, offRun, pisteX, PISTE_HALF, ravineX, RUNS, surface, TOWER_AT, TOWN, X0, Z0, type Field } from './terrain.ts';

/** A kicker of snow: its lip's middle, which way it throws (yaw: (sin, cos)), how large (1 = 2.3 m high). */
export type Wish = 'flip' | 'spin' | 'grab';
export type Kicker = { x: number; z: number; yaw: number; size: number; name: string; /** a trick asked for here: worth more */ wish?: Wish };
/** The curve of models/src/things.sculta: height over `len`, `H·t^P`, `half` wide each way. */
export const KICKER = { len: 9, H: 2.3, P: 1.9, half: 3 };

export const KICKERS: Kicker[] = [];
/** Down the three runs: how far from the run's middle, how large, its name, what is asked for. */
for (const [run, z, side, size, name, wish] of [
    [pisteX, 215, -7, 0.75, 'Morgonhoppet'], [pisteX, 420, 7, 1, 'Utsikten', 'grab'], [pisteX, 640, -7, 1.15, 'Fonduehoppet'], [pisteX, 930, 7, 1.35, 'Lavinen', 'spin'],
    [pisteX, 1095, 7, 1.6, 'Tornhoppet', 'flip'], [pisteX, 1230, -7, 1.2, 'Jodlaren'],
    // the park: five after one another
    [pisteX, 1375, 5, 1.2, 'Parken 1'], [pisteX, 1455, -5, 1.3, 'Parken 2', 'spin'], [pisteX, 1540, 5, 1.35, 'Parken 3', 'grab'], [pisteX, 1625, -5, 1.4, 'Parken 4'], [pisteX, 1715, 5, 1.55, 'Parken 5', 'flip'],
    [forestX, 640, 3.5, 0.9, 'Lärkträdet'], [forestX, 900, -3.5, 1.1, 'Stenbocken', 'grab'], [forestX, 1130, 3.5, 1.15, 'Kronhjorten'], [forestX, 1370, -3.5, 1.2, 'Murmeldjuret', 'spin'], [forestX, 1610, 3.5, 1.25, 'Gemssprånget', 'flip'],
    [ravineX, 700, 0, 1, 'Edelweiss', 'grab'], [ravineX, 930, 2, 1.2, 'Gentianan'], [ravineX, 1180, -2, 1.3, 'Alprosen', 'spin'], [ravineX, 1440, 0, 1.35, 'Arnikan', 'flip'],
    // over the train at the foot
    [pisteX, 2045, 9, 1.8, 'Tåghoppet', 'grab'],
] as [(z: number) => number, number, number, number, string, Wish?][]) KICKERS.push({ x: run(z) + side, z, yaw: Math.atan2(run(z + 12) - run(z - 4), 16), size, name, wish });
/** The kicker one leaves the snow from at a point, or -1. */
export function kickerOf(x: number, z: number): number {
    for (let i = 0; i < KICKERS.length; i++) {
        const k = KICKERS[i]!, dx = x - k.x, dz = z - k.z, s = Math.sin(k.yaw), c = Math.cos(k.yaw), t = (dx * s + dz * c) / k.size;
        if (t > -KICKER.len && t < 2.5 && Math.abs(dx * c - dz * s) < (KICKER.half + 0.4) * k.size) return i;
    }
    return -1;
}

/** The village at the foot, OakValley Ski resort: its houses (models/src/alp.sculta), each with its front
 *  turned by `yaw` (0: down the valley, π: up at the mountain); `len` across the front, `wid` in from it,
 *  `top` how high; and the mountain train that stands across the piste's end. */
export const TRACK_Z = 2053;
export type House = { name: 'hotel' | 'chalet' | 'stuga' | 'lodge' | 'kapell'; x: number; z: number; yaw: number; len: number; wid: number; top: number };
const SIZE = { hotel: [40, 17, 16], chalet: [11, 10, 8], stuga: [8.4, 8, 5.5], lodge: [20, 9.4, 5.5], kapell: [8.4, 17, 13] } as const;
export const HOUSES: House[] = ([
    ['hotel', 1, 2172, 1], ['kapell', -54, 2150, 0.94], ['lodge', -45, 2090, 0.7], ['lodge', 71, 2064, 1],
    ['chalet', 45, 2106, 1.28], ['chalet', 68, 2130, 1.3], ['chalet', 41, 2150, 1.14], ['chalet', 90, 2100, 1.1], ['chalet', -78, 2122, 0.74], ['chalet', -31, 2142, 0.88], ['chalet', -72, 2068, 0.8],
    ['stuga', -94, 2090, 0.7], ['stuga', -90, 2148, 0.72], ['stuga', 92, 2142, 1.25], ['stuga', 70, 2164, 1.2], ['stuga', -76, 2172, 0.85], ['stuga', 100, 2072, 1.1],
] as [House['name'], number, number, number][]).map(([name, x, z, t]) => ({ name, x: TOWN.x + x, z, yaw: Math.PI * t, len: SIZE[name][0], wid: SIZE[name][1], top: SIZE[name][2] }));
/** Whether a point lies in a house, `d` metres outside it with it. */
export const inHouse = (q: House, x: number, z: number, d = 0) => { const s = Math.sin(q.yaw), c = Math.cos(q.yaw), a = (x - q.x) * c - (z - q.z) * s, b = (x - q.x) * s + (z - q.z) * c; return Math.abs(a) < q.len / 2 + d && Math.abs(b) < q.wid / 2 + d; };
/** The street's lamps, and the spruces between the houses. */
export const LAMPS = [2076, 2096, 2116, 2136].flatMap((z) => [-22, 27].map((x) => ({ x: TOWN.x + x, z })));
const GREEN: [number, number, number][] = [[-15, 2126, 1.5], [-62, 2102, 1], [-60, 2128, 0.8], [57, 2118, 0.95], [56, 2146, 0.85], [82, 2118, 1.1], [-86, 2106, 1.1], [-36, 2160, 0.9], [30, 2134, 0.75], [84, 2082, 0.9], [-97, 2124, 1], [54, 2084, 0.8]];
export const TRAIN = { x0: TOWN.x + 1, cars: 2, len: 24.934, half: 1.55, /** (4 m; a ski that brushes the roof is let over) */ top: 2.9 };
/** Where the way down ends: the arch on the square. */
export const GOAL = { x: TOWN.x + 2, z: 2100, yaw: 0, w: 15 };

/** Whether a point is beyond a kicker's lip, by some metres. */
export const beyond = (k: Kicker, x: number, z: number) => (x - k.x) * Math.sin(k.yaw) + (z - k.z) * Math.cos(k.yaw) > 3;

/** How high a kicker lifts the snow at a point, 0 beside it. */
export function kickerAt(k: Kicker, x: number, z: number): number {
    const dx = x - k.x, dz = z - k.z, s = Math.sin(k.yaw), c = Math.cos(k.yaw), len = KICKER.len * k.size;
    const t = (dx * s + dz * c + len) / len, u = Math.abs(dx * c - dz * s);
    if (t <= 0 || t > 1.02 || u > KICKER.half * k.size) return 0;
    return KICKER.H * k.size * Math.min(1, t) ** KICKER.P;
}

/** Something round to ride into: a trunk, a rock, a post. `top` above the snow. */
export type Solid = { x: number; z: number; r: number; top: number; kind: 'tree' | 'rock' | 'post' | 'house' };
export type Tree = { x: number; y: number; z: number; kind: 0 | 1 | 2; size: number; yaw: number };
export type Rock = { x: number; y: number; z: number; kind: 0 | 1 | 2; size: number; yaw: number; tilt: number };
export type Post = { x: number; y: number; z: number };
export type Lift = { towers: { x: number; y: number; z: number }[]; yaw: number };
export type World = {
    field: Field; trees: Tree[]; rocks: Rock[]; markers: Post[];
    /** the lamps along the piste */
    masts: Post[];
    /** to slide along (rails.ts) */
    rails: Rail[];
    hut: { x: number; y: number; z: number; yaw: number }; lift: Lift;
    /** what is near a point, by squares of `SQUARE` m */
    near(x: number, z: number): readonly Solid[];
};
const SQUARE = 12;

export function makeWorld(field: Field): World {
    const { h } = field, g = [0, 0, 0], solids = new Map<number, Solid[]>();
    const key = (x: number, z: number) => Math.floor((x - X0) / SQUARE) * 4096 + Math.floor((z - Z0) / SQUARE);
    const solid = (s: Solid) => {
        // in every square it reaches
        for (let a = Math.floor((s.x - X0 - s.r - 1) / SQUARE); a <= Math.floor((s.x - X0 + s.r + 1) / SQUARE); a++)
            for (let b = Math.floor((s.z - Z0 - s.r - 1) / SQUARE); b <= Math.floor((s.z - Z0 + s.r + 1) / SQUARE); b++) {
                const k = a * 4096 + b, l = solids.get(k);
                if (l) l.push(s); else solids.set(k, [s]);
            }
    };
    const clear = (x: number, z: number, d: number) => {
        if (z > 0 && Math.abs(x - pisteX(z)) < PISTE_HALF + d) return false;
        for (const r of RUNS) if (r !== RUNS[0] && z > r.z0 && z < r.z1 && offRun(r, x, z) < r.half + d) return false;
        if (z > 2005 && Math.abs(x - TOWN.x) < 135 || Math.hypot(x - TOWER_AT.x, z - TOWER_AT.z) < 17 + d) return false;
        for (const b of DENS) if (Math.hypot(x - b.x, z - b.z) < 6) return false;
        // where a kicker throws one
        for (const k of KICKERS) {
            const dx = x - k.x, dz = z - k.z, s = Math.sin(k.yaw), c = Math.cos(k.yaw), t = dx * s + dz * c;
            if (t > -25 && t < 60 && Math.abs(dx * c - dz * s) < 9 + d) return false;
        }
        return Math.hypot(x, z - 10) > 26;
    };
    const W = (N - 6) * CELL;

    const trees: Tree[] = [];
    const G = 8.5; // one place for a tree every so many metres
    for (let a = 1; a < W / G; a++) for (let b = 1; b < W / G; b++) {
        const x = X0 + (a + rand2(a, b, 61) * 0.9) * G, z = Z0 + (b + rand2(a, b, 62) * 0.9) * G;
        if (z < 420) continue;
        // the tree line comes and goes; glades and tongues below it
        const line = smooth(560, 1050, z + 170 * noise(x / 260, z / 260, 63)), wood = smooth(-0.32, 0.38, noise(x / 95, z / 120, 64) + 0.35 * noise(x / 34, z / 34, 65));
        const p = line * (0.05 + 0.62 * wood) * (0.75 + 0.25 * line);
        if (rand2(a, b, 66) > p || !clear(x, z, 3)) continue;
        surface(h, x, z, g);
        if (Math.hypot(g[1]!, g[2]!) > 0.8) continue;
        const q = rand2(a, b, 67), low = 1 - line, kind = q < 0.24 + low * 0.5 ? 2 : q < 0.6 + low * 0.3 ? 1 : 0;
        const size = 0.72 + 0.55 * rand2(a, b, 68);
        trees.push({ x, y: g[0]! - 0.1, z, kind, size, yaw: rand2(a, b, 69) * 6.283 });
        if (kind < 2 || size > 0.95) solid({ x, z, r: kind === 2 ? 0.3 : 0.38, top: kind === 2 ? 2.6 : 9, kind: 'tree' });
    }

    const rocks: Rock[] = [];
    const R = 15;
    for (let a = 1; a < W / R; a++) for (let b = 1; b < W / R; b++) {
        const x = X0 + (a + rand2(a, b, 71) * 0.9) * R, z = Z0 + (b + rand2(a, b, 72) * 0.9) * R;
        surface(h, x, z, g);
        const slope = Math.hypot(g[1]!, g[2]!);
        // many where it is steep, a few lone ones elsewhere
        const p = 0.022 + 0.62 * smooth(0.78, 1.15, slope);
        if (rand2(a, b, 73) > p || !clear(x, z, 5)) continue;
        const steep = slope > 0.85, size = (steep ? 1.5 : 0.7) + (steep ? 3.0 : 1.5) * rand2(a, b, 74) ** 2;
        const kind = (steep ? (rand2(a, b, 75) < 0.6 ? 2 : 1) : rand2(a, b, 75) < 0.6 ? 0 : 1) as 0 | 1 | 2;
        const yaw = Math.atan2(g[1]!, g[2]!) + (rand2(a, b, 76) - 0.5) * 0.9;
        rocks.push({ x, y: g[0]! - 0.25 * size, z, kind, size, yaw, tilt: clamp(slope * 0.35, 0, 0.5) });
        const wide = [0.85, 0.8, 0.8][kind]! * size;
        if (kind === 2) for (const o of [-1.25, 0, 1.2]) solid({ x: x + Math.cos(yaw) * o * size, z: z - Math.sin(yaw) * o * size, r: wide, top: 1.1 * size, kind: 'rock' });
        else solid({ x, z, r: wide, top: (kind ? 1.35 : 0.75) * size, kind: 'rock' });
    }

    const markers: Post[] = [];
    for (let z = 60; z < 2010; z += 32) for (const s of [-1, 1]) {
        const x = pisteX(z) + s * (PISTE_HALF + 1.2), y = heightAt(h, x, z);
        markers.push({ x, y, z });
    }
    for (const q of HOUSES) {
        // a row of round ones along its longer side
        const wide = q.len >= q.wid, r = Math.min(q.len, q.wid) / 2, reach = Math.max(q.len, q.wid) / 2 - r * 0.8, n = Math.max(1, Math.ceil(reach / (r * 0.6)));
        for (let i = -n; i <= n; i++) { const a = (i / n) * reach; solid({ x: q.x + (wide ? Math.cos(q.yaw) : Math.sin(q.yaw)) * a, z: q.z + (wide ? -Math.sin(q.yaw) : Math.cos(q.yaw)) * a, r, top: q.top, kind: 'house' }); }
    }
    for (const l of LAMPS) solid({ ...l, r: 0.25, top: 3.7, kind: 'post' });
    GREEN.forEach(([x, z, size], i) => { x += TOWN.x; surface(h, x, z, g); trees.push({ x, y: g[0]! - 0.1, z, kind: 0, size, yaw: i }); solid({ x, z, r: 0.4, top: 9, kind: 'tree' }); });
    for (let a = 1; a < TRAIN.cars * TRAIN.len; a += 1.5) solid({ x: TRAIN.x0 + a, z: TRACK_Z, r: TRAIN.half, top: TRAIN.top, kind: 'house' });
    solid({ x: TOWER_AT.x, z: TOWER_AT.z, r: 7.6, top: 49, kind: 'house' });
    const hx = -17, hz = -4;
    const hut = { x: hx, y: heightAt(h, hx, hz), z: hz, yaw: 0.75 };
    for (const [ox, oz] of [[0, 0], [2, 0], [-2, 0], [0, -2.6]] as const) {
        const s = Math.sin(hut.yaw), c = Math.cos(hut.yaw);
        solid({ x: hx + ox * c + oz * s, z: hz - ox * s + oz * c, r: 2.4, top: 6, kind: 'post' });
    }
    // the lift: a straight line up the west side to the top
    const a = { x: -95, z: 1330 }, b = { x: -40, z: 20 }, towers: Lift['towers'] = [], n = 11;
    for (let i = 0; i <= n; i++) {
        // (one that would stand in a run is moved along the rope to its edge)
        const on = (d: number) => { const z = a.z + ((b.z - a.z) * i) / n + d; return { x: a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z), z }; };
        const { x, z } = on([0, ...Array.from({ length: 40 }, (_, j) => (j >> 1) * 2 + 2).map((d, j) => (j % 2 ? d : -d))].find((d) => { const p = on(d); return !i || i === n || RUNS.every((r) => p.z <= r.z0 || p.z >= r.z1 || offRun(r, p.x, p.z) > r.half + 3); }) ?? 0);
        towers.push({ x, y: heightAt(h, x, z), z });
        solid({ x, z, r: 0.55, top: 10, kind: 'post' });
    }
    const lift = { towers, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
    // nothing grows under it
    const under = (x: number, z: number) => { const t = clamp((z - a.z) / (b.z - a.z), 0, 1); return z < a.z + 15 && z > b.z - 15 && Math.abs(x - (a.x + (b.x - a.x) * t)) < 6.5; };
    const kept = trees.filter((t) => !under(t.x, t.z));
    for (const [k, l] of solids) solids.set(k, l.filter((s) => s.kind !== 'tree' || !under(s.x, s.z)));

    // lamps down the piste, now on one side, now on the other, where none stands in anybody's way
    const masts: Post[] = [];
    const free = (x: number, z: number) => RUNS.every((r) => z <= r.z0 || z >= r.z1 || offRun(r, x, z) > r.half + 2.5) && !under(x, z) && !LAMPS.some((l) => Math.hypot(l.x - x, l.z - z) < 30) && !HOUSES.some((q) => inHouse(q, x, z, 3)) && Math.hypot(x - TOWER_AT.x, z - TOWER_AT.z) > 14
        && KICKERS.every((k) => { const dx = x - k.x, dz = z - k.z, s = Math.sin(k.yaw), c = Math.cos(k.yaw), t = dx * s + dz * c; return t < -25 || t > 60 || Math.abs(dx * c - dz * s) > 9; })
        && !(solids.get(key(x, z)) ?? []).some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 1.6);
    for (let z = 76, side = 1; z < 2030; z += 44, side = -side) {
        // (a little further down or on the other side where the first place is taken)
        const at = [0, 5, -5, 10, -10, 15].flatMap((d) => [side, -side].map((s) => ({ x: pisteX(z + d) + s * (PISTE_HALF + 4.2), z: z + d }))).find((p) => free(p.x, p.z)); if (!at) continue;
        masts.push({ ...at, y: heightAt(h, at.x, at.z) }); solid({ ...at, r: 0.35, top: 5.8, kind: 'post' });
    }

    const none: Solid[] = [];
    return { field, trees: kept, rocks: rocks.filter((r) => !under(r.x, r.z)), markers, masts, rails: makeRails(field), hut, lift, near: (x, z) => solids.get(key(x, z)) ?? none };
}

/** The snow one rides on, kickers and all: out = [y, dy/dx, dy/dz]. */
export function ground(w: World, x: number, z: number, out: number[]): number[] {
    surface(w.field.h, x, z, out);
    for (const k of KICKERS) {
        if (Math.abs(x - k.x) > 18 || Math.abs(z - k.z) > 18) continue;
        const y = kickerAt(k, x, z);
        if (y <= 0) continue;
        const len = KICKER.len * k.size, s = Math.sin(k.yaw), c = Math.cos(k.yaw), t = clamp(((x - k.x) * s + (z - k.z) * c + len) / len, 0.001, 1);
        const d = (KICKER.H * k.size * KICKER.P * t ** (KICKER.P - 1)) / len;
        out[0]! += y; out[1]! += d * s; out[2]! += d * c;
    }
    for (const q of w.rails) ramp(q, x, z, out);
    return out;
}
/** Whether the snow is groomed at a point, 0..1 (the kickers are hard too). */
export const hard = (w: World, x: number, z: number) => between(w.field.piste, x, z);
export { hash2 };
