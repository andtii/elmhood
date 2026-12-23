// The ball on a bangolf lane (pure, tested): a putt is worked out from the moment it is hit, at
// 240 steps a second, from the lie, the aim, the speed and the shared clock, a stretch ahead of what is
// shown of it, so the client only plays the path back and everybody sees the same. The ball rolls on a deck (course.ts), flies when the floor
// goes from under it, or follows a ride; what it sets off on its way (switches) opens, closes and moves things.
// Only what is in the hole and the shot decides: no chance, no time of the page's own.
import type { Clock, Deck, Hole, Mover, P2, P3, Post, Ride, Throw, When, Zone } from './course.ts';
import { inRing } from '../../../../packages/protocol/src/ring.ts';

/** The ball's radius, the cup's, and how fast the putter can send it (m/s). */
export const BALL_R = 0.035, CUP_R = 0.07, V_MAX = 6.5, V_MIN = 0.25;
/** The walls' half thickness (m) and how high they stand over the lane. */
export const WALL_W = 0.04, WALL_H = 0.11;
/** How high posts and moving things stand when nothing else is said. */
export const POST_H = 0.2, MOVER_H = 0.35;

const DT = 1 / 240;
/** Slowing (m/s²) on felt, sand, snow and ice. */
export const FELT = 0.5;
const SAND = 2.6, SNOW = 1.7, ICE = 0.12;
/** How soon a disc that turns takes the ball along (1/s), and how it falls away from its middle to its rim (m/s²), so nobody goes round for ever. */
const GRIP = 2.5, CROWN = 0.7;
/** Gravity in the air, and what a rolling ball feels of it on a slope (5/7). */
const G_AIR = 9.81, G = G_AIR * (5 / 7);
/** How much speed a bounce keeps off a wall, a post, a moving thing, the floor. */
const WALL_E = 0.72, POST_E = 0.8, MOVER_E = 0.65, FLOOR_E = 0.36;
/** It lands without a bounce slower than this (m/s). */
const LAND_V = 0.75;
/** Into the cup slower than this (m/s); right over the middle a little faster still drops. */
const DROP_V = 1.35, DROP_MID = 2.1;
/** It stops below this speed where the slope is gentler than this (m/s, m/s²). */
const STILL_V = 0.03, STILL_A = 0.35;
/** ...or when it has got no further than this (m) in this long (s), leaning on something. */
const STUCK_R = 0.015, STUCK_S = 1.2;
/** Decks this much apart in height (m) are one floor to the ball. */
const STEP = 0.014;
/** The longest a putt is followed (s); a sample of the path is kept every SAMPLE steps (60 a second). */
export const LONGEST = 30;
const SAMPLE = 4;

/** `z`: the height of the floor under the ball, or of the ball's foot in the air. */
export type Sample = { t: number; x: number; y: number; z: number; hidden: boolean; air?: boolean };
export type EventKind = 'wall' | 'post' | 'mover' | 'splash' | 'out' | 'tunnel' | 'back' | 'lip' | 'cup' | 'note'
    | 'fly' | 'land' | 'pad' | 'ride' | 'off' | 'on';
/** Something that happened on the way: what, which (`i`, and `id` for a post, a pad, a ride or a switch), how hard, where. */
export type ShotEvent = { t: number; k: EventKind; i: number; v: number; x: number; y: number; z: number; id?: string };
export type Shot = {
    /** the clock (s of the day) it was hit at */
    t0: number;
    path: Sample[];
    events: ShotEvent[];
    /** where it came to rest (or the cup, or where it was lost), and the lie's state (`stateOf`) */
    x: number; y: number; s: number;
    holed: boolean;
    /** in the water, or over the edge: played again from where it was hit */
    water: boolean;
    /** seconds from the hit to the end; Infinity while it is still being worked out (`putting`) */
    time: number;
};

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const inBox = (b: [number, number, number, number], x: number, y: number) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
const inZone = (z: Zone, x: number, y: number) => {
    if ('box' in z && z.box) return inBox(z.box, x, y);
    if ('c' in z && z.c) { const dx = x - z.c[0], dy = y - z.c[1]; return dx * dx + dy * dy <= z.c[2] * z.c[2]; }
    return false;
};

/** How far into its period a clock is at `t`. */
/** How long ago (s) the clock's last period began: since a train or a lift that `leaves` by it set off. */
export const into = (c: { period: number; phase?: number }, t: number) => ((((t + (c.phase ?? 0)) % c.period) + c.period) % c.period);
/** How fast (m/s) what carries the ball goes, `since` seconds after it set off, and how far (m) it has come: the same with nobody aboard. */
const CARRY_V = 0.3, CARRY_A = 5;
const carryV = (carry: number, since: number) => Math.min(carry, CARRY_V + CARRY_A * since);
export function carriedFar(carry: number, since: number): number {
    if (since <= 0) return 0;
    const up = Math.max(0, (carry - CARRY_V) / CARRY_A), k = Math.min(since, up);
    return carry <= CARRY_V ? carry * since : CARRY_V * k + (CARRY_A * k * k) / 2 + carry * (since - k);
}
export const clockOn = (c: Clock | undefined, t: number) => !c || into(c, t) <= c.on;

/** Since when each switch is set (the shot's own clock). */
export type Switches = Map<string, number>;
export function there(w: When | undefined, on: Switches | null, t: number): boolean {
    if (!w) return true;
    const at = on?.get(w.on), since = at === undefined ? -1 : t - at - (w.after ?? 0);
    const lit = at !== undefined && since >= 0 && (w.for === undefined || since < w.for);
    return w.not ? !lit : lit;
}

/** Whether a floor is there: by its switch and by its clock. */
export const deckThere = (d: Pick<Deck, 'when' | 'clock'>, on: Switches | null, t: number) => there(d.when, on, t) && clockOn(d.clock, t);
/** A floor that comes and goes is drawn by itself, and has no legs. */
export const comesAndGoes = (d: Pick<Deck, 'when' | 'clock'>) => !!(d.when ?? d.clock);

/** The nearest place on an open line: writes the distance, how far along it is (0..1), how long the line is and which leg it is on. */
function along(line: P2[], x: number, y: number, out: { d: number; k: number; l: number; i: number }) {
    const { from, legs, all } = laid(line);
    let best = Infinity, at = 0, bx = 0, by = 0, on = 0;
    for (let i = 0; i < legs.length; i++) {
        const a = line[i]!, b = line[i + 1]!, dx = b[0] - a[0], dy = b[1] - a[1], l = legs[i]!;
        const s = l > 0 ? clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (l * l), 0, 1) : 0;
        const ex = x - a[0] - dx * s, ey = y - a[1] - dy * s, d = ex * ex + ey * ey;
        if (d < best) { best = d; at = from[i]! + s * l; bx = ex; by = ey; on = i; }
    }
    out.d = Math.hypot(bx, by); out.k = all > 0 ? at / all : 0; out.l = all; out.i = on;
}
/**
 * How far along an open line (0..1) a floor beside it is: by the cross sections of a lane laid along it, mitred at its bends, each as far on over all its
 * width. (By the nearest place, as `along` has it, it jumps on the inside of a bend: a step in the floor.)
 */
function acrossLane(line: P2[], x: number, y: number): number {
    const n = line.length - 1, { from, all, cuts } = laid(line);
    along(line, x, y, near);
    let i = near.i;
    /** how far past the cross section at point j it is, measured along leg j, or along the one before */
    const past = (j: number, before = false) => { const c = cuts[j]!; return ((x - line[j]![0]) * c.nx + (y - line[j]![1]) * c.ny) / (before ? c.before : c.after); };
    // (outside a bend its corner is the nearest of both its legs: the one on this side of the cross section)
    if (i + 1 < n && past(i + 1, true) > 0) i++; else if (i > 0 && past(i) < 0) i--;
    const p = Math.max(0, past(i)), q = Math.max(0, -past(i + 1, true));
    return all > 0 ? (from[i]! + (from[i + 1]! - from[i]!) * (p + q > 0 ? p / (p + q) : 0)) / all : 0;
}
/** A line's own numbers, worked out once: how long each leg is, how far on each point is, and the cross section there (it halves the bend). */
interface Laid { legs: number[]; from: number[]; all: number; cuts: { nx: number; ny: number; before: number; after: number }[] }
const lines = new WeakMap<P2[], Laid>();
function laid(line: P2[]): Laid {
    const known = lines.get(line);
    if (known) return known;
    const legs: number[] = [], from = [0], ways: P2[] = [];
    for (let j = 0; j + 1 < line.length; j++) {
        const dx = line[j + 1]![0] - line[j]![0], dy = line[j + 1]![1] - line[j]![1], l = Math.hypot(dx, dy);
        legs.push(l); from.push(from[j]! + l); ways.push([dx / (l || 1e-9), dy / (l || 1e-9)]);
    }
    const cuts = line.map((_, j) => {
        const a = ways[Math.max(0, j - 1)]!, b = ways[Math.min(ways.length - 1, j)]!, nx = a[0] + b[0], ny = a[1] + b[1];
        const on = (w: P2) => Math.max(1e-6, w[0] * nx + w[1] * ny);
        return { nx, ny, before: on(a), after: on(b) };
    });
    const l = { legs, from, all: from.at(-1)!, cuts };
    lines.set(line, l);
    return l;
}
const near = { d: 0, k: 0, l: 0, i: 0 };
/** How far (x, y) is on the way from the line across `a` to the one across `b`: 0 at the first, 1 at the second. */
function across(a: P2, b: P2, x: number, y: number) { const dx = b[0] - a[0], dy = b[1] - a[1]; return clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); }

/** 0..1 to 0..1 without a kink at either end. */
const grown = (k: number) => k * k * (3 - 2 * k);

function shapeOf(zones: readonly Zone[], x: number, y: number): number {
    let s = 0;
    for (const z of zones) {
        if (z.k === 'ramp') {
            const [x0, y0, x1, y1] = z.box;
            if (z.along === 'y') { if (x >= x0 && x <= x1) s += z.rise * clamp((y - y0) / (y1 - y0), 0, 1); }
            else if (y >= y0 && y <= y1) s += z.rise * clamp((x - x0) / (x1 - x0), 0, 1);
        } else if (z.k === 'rise') { const k = across(z.from, z.to, x, y); s += z.h * k * k * k * (k * (6 * k - 15) + 10); }
        else if (z.k === 'ridge') { const b = Math.sin(Math.PI * across(z.from, z.to, x, y)); s += z.h * b * b; }
        else if (z.k === 'hill') {
            const dx = x - z.c[0], dy = y - z.c[1], q = (dx * dx + dy * dy) / (z.c[2] * z.c[2]);
            if (q < 1) s += z.h * (1 - q) * (1 - q);
        } else if (z.k === 'funnel') {
            const q = Math.hypot(x - z.c[0], y - z.c[1]) / z.c[2];
            if (q < 1) s -= z.h * (1 - q) * (1 - q);
        } else if (z.k === 'climb') s += z.rise * acrossLane(z.line, x, y);
        else if (z.k === 'trough') { along(z.line, x, y, near); const q = near.d / z.r; s += z.h * q * q * grown(z.ends ? clamp((Math.min(near.k, 1 - near.k) * near.l) / z.ends, 0, 1) : 1); }
    }
    return s;
}

/** The floor of deck `d` at (x, y): how high. */
export const deckHeight = (d: { h?: number; zones?: Zone[] }, x: number, y: number) => (d.h ?? 0) + shapeOf(d.zones ?? [], x, y);

export type Surface = 'felt' | 'sand' | 'snow' | 'ice' | 'water' | 'boost' | 'turn';
/** What the floor is at (x, y): the first zone there that isn't a shape of the floor, nor wind. */
export function floorOf(zones: readonly Zone[], x: number, y: number): Surface {
    for (const z of zones) {
        if (z.k === 'sand' || z.k === 'snow' || z.k === 'ice' || z.k === 'water' || z.k === 'boost' || z.k === 'turn') if (inZone(z, x, y)) return z.k;
    }
    return 'felt';
}

// ---- a hole made ready to be played

/** A deck with its walls [x0, y0, x1, y1, open 0/1], what it covers, and its number. */
export type Floor = { i: number; id: string; deck: Deck; rings: P2[][]; zones: Zone[]; walls: number[][]; box: [number, number, number, number] };
type Peg = { x: number; y: number; r: number; lo: number; hi: number; kick: number; id?: string; need?: number; through?: number; when?: When };
type Thing = { m: Mover; floor: Floor; tall: number };
/** A ride's way in short steps, with how far along each point is. */
export type Way = { p: P3[]; at: number[]; len: number };
type Going = { r: Ride; ways: Way[]; floor: Floor };
export type Ready = { old: boolean; floors: Floor[]; byId: Map<string, Floor>; pegs: Peg[]; things: Thing[]; rides: Going[]; cup: Floor; low: number; winds: Extract<Zone, { k: 'wind' }>[] };

/** The first course's posts are plain circles. */
export const postsOf = (h: Hole): Post[] => (h.posts ?? []).map((p) => (Array.isArray(p) ? { at: [p[0], p[1]], r: p[2] } : p));

export const circlesOf = (h: Hole) => postsOf(h).map((p): [number, number, number] => [p.at[0], p.at[1], p.r]);

/** A smooth way through the points (Catmull-Rom), a step about every 3 cm. */
export function smooth(pts: P3[]): Way {
    const p: P3[] = [], n = pts.length;
    for (let i = 0; i + 1 < n; i++) {
        const a = pts[Math.max(0, i - 1)]!, b = pts[i]!, c = pts[i + 1]!, d = pts[Math.min(n - 1, i + 2)]!;
        const m = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / 0.03));
        for (let k = i === 0 ? 0 : 1; k <= m; k++) {
            const u = k / m, u2 = u * u, u3 = u2 * u;
            const f = (j: 0 | 1 | 2) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u3);
            p.push([f(0), f(1), f(2)]);
        }
    }
    const at = [0];
    for (let i = 1; i < p.length; i++) at.push(at[i - 1]! + Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1], p[i]![2] - p[i - 1]![2]));
    return { p, at, len: at[at.length - 1]! };
}

/** Where a way is `s` m from its start, and which way it goes there (a unit vector). */
export function wayAt(w: Way, s: number, out: { p: P3; d: P3 }) {
    let lo = 0, hi = w.p.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (w.at[mid]! <= s) lo = mid; else hi = mid; }
    const a = w.p[lo]!, b = w.p[hi]!, l = w.at[hi]! - w.at[lo]!, k = l > 0 ? clamp((s - w.at[lo]!) / l, 0, 1) : 0;
    for (const j of [0, 1, 2] as const) { out.p[j] = a[j] + (b[j] - a[j]) * k; out.d[j] = l > 0 ? (b[j] - a[j]) / l : 0; }
}
/** The stretch of a way from `from` to `to` metres along it, below 0: from its end; the same way when that is all of it. */
export function stretch(w: Way, from = 0, to = w.len): Way {
    const a = clamp(from < 0 ? w.len + from : from, 0, w.len), b = clamp(to < 0 ? w.len + to : to, a, w.len);
    if (a === 0 && b === w.len) return w;
    const place = (s: number) => { const q = { p: [0, 0, 0] as P3, d: [0, 0, 0] as P3 }; wayAt(w, s, q); return q.p; }, mid = w.at.flatMap((d, i) => (d > a + 1e-3 && d < b - 1e-3 ? [i] : []));
    return { p: [place(a), ...mid.map((i) => w.p[i]!), place(b)], at: [0, ...mid.map((i) => w.at[i]! - a), b - a], len: b - a };
}

/** How thick a floor on legs is, and its legs (m). */
export const SLAB = 0.05, LEG_R = 0.022;
/** Where a floor's legs stand: under every other corner or so, a little in from the edge. One that comes and goes has none. */
export function legsOf(f: Floor): P2[] {
    if (!f.deck.legs || comesAndGoes(f.deck)) return [];
    const pts = f.rings[0]!, mid: P2 = [(f.box[0] + f.box[2]) / 2, (f.box[1] + f.box[3]) / 2], every = Math.max(1, Math.round(pts.length / 6));
    return pts.filter((_, i) => i % every === 0).map(([x, y]) => { const k = 1 - 0.05 / (Math.hypot(x - mid[0], y - mid[1]) || 1); return [mid[0] + (x - mid[0]) * k, mid[1] + (y - mid[1]) * k]; });
}

const made = new WeakMap<Hole, Ready>();
export function ready(h: Hole): Ready {
    let r = made.get(h);
    if (r) return r;
    const old = !h.decks, floors: Floor[] = [];
    const add = (deck: Deck, rings: P2[][], zones: Zone[]) => {
        const walls: number[][] = [];
        for (const g of rings) for (let i = 0; i < g.length; i++) { const a = g[i]!, b = g[(i + 1) % g.length]!; walls.push([a[0], a[1], b[0], b[1], deck.open?.includes(i) ? 1 : 0]); }
        for (const w of deck.walls ?? []) for (let i = 0; i + 1 < w.length; i++) walls.push([w[i]![0], w[i]![1], w[i + 1]![0], w[i + 1]![1], 0]);
        const xs = rings.flat().map((p) => p[0]), ys = rings.flat().map((p) => p[1]);
        floors.push({ i: floors.length, id: deck.id, deck, rings, zones, walls, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
    };
    if (h.decks) for (const d of h.decks) add(d, [d.ring], d.zones ?? []);
    else add({ id: 'lane', ring: [], walls: h.walls ?? [] }, h.rings ?? [], h.zones ?? []);
    const byId = new Map(floors.map((f) => [f.id, f])), on = (id?: string) => {
        const f = id === undefined ? floors[0]! : byId.get(id);
        if (!f) throw new Error(`hole ${h.n}: no deck called ${id}`);
        return f;
    };
    const pegs = postsOf(h).map((p): Peg => { const f = on(p.deck), z = deckHeight({ h: f.deck.h, zones: f.zones }, p.at[0], p.at[1]); return { x: p.at[0], y: p.at[1], r: p.r, lo: z, hi: old ? 9 : z + (p.tall ?? POST_H), kick: p.kick ?? 0, id: p.id, need: p.need, through: p.through, when: p.when }; });
    for (const f of floors) for (const [x, y] of legsOf(f)) pegs.push({ x, y, r: LEG_R, lo: -9, hi: heightOn(f, x, y) - SLAB, kick: 0 });
    const things = (h.movers ?? []).map((m): Thing => ({ m, floor: on(m.deck), tall: old ? 9 : m.tall ?? MOVER_H }));
    const rides = (h.rides ?? []).map((q): Going => ({ r: q, ways: q.ways.map(smooth), floor: on(q.deck) }));
    r = {
        old, floors, byId, pegs, things, rides, cup: on(h.cupDeck),
        low: Math.min(...floors.map((f) => f.deck.h ?? 0)) - 0.6,
        winds: floors.flatMap((f) => f.zones.filter((z) => z.k === 'wind')),
    };
    made.set(h, r);
    return r;
}

/** The height of floor `f` at (x, y). */
export const heightOn = (f: Floor, x: number, y: number) => (f.deck.h ?? 0) + shapeOf(f.zones, x, y);
const inside = (f: Floor, x: number, y: number) => x >= f.box[0] && x <= f.box[2] && y >= f.box[1] && y <= f.box[3] && f.rings.some((r) => inRing(r, x, y));

/** The highest floor under height `z` at (x, y), or null. Without a time `t`: of those a ball can be left lying on. */
function under(r: Ready, x: number, y: number, z: number, on: Switches | null, t: number | null): Floor | null {
    let best: Floor | null = null, top = -Infinity;
    for (const f of r.floors) {
        if (!(t === null ? !f.deck.clock && there(f.deck.when, on, 0) : deckThere(f.deck, on, t)) || !inside(f, x, y)) continue;
        const g = heightOn(f, x, y);
        if (g <= z && g > top) { best = f; top = g; }
    }
    return best;
}

// ---- a lie: a place, and one number for the deck it is on and the switches that stay set

const DECKS = 64;
const stateOf = (h: Hole, floor: number, on: Switches) => {
    let bits = 0;
    (h.keeps ?? []).forEach((id, i) => { if (on.has(id)) bits += 2 ** i; });
    return floor + DECKS * bits;
};
/** The switches set in state `s`: long ago, so whatever they set off is over. */
export function switchesOf(h: Hole, s: number): Switches {
    const on: Switches = new Map(), bits = Math.floor(s / DECKS);
    (h.keeps ?? []).forEach((id, i) => { if (Math.floor(bits / 2 ** i) % 2 === 1) on.set(id, -1e9); });
    return on;
}
/** The floor a ball at (x, y) in state `s` lies on; null when this hole has none there (another version of it). */
export function floorAt(h: Hole, x: number, y: number, s = 0): Floor | null {
    const r = ready(h), f = r.floors[s % DECKS], on = switchesOf(h, s);
    if (f && !f.deck.clock && there(f.deck.when, on, 0) && inside(f, x, y)) return f;
    return under(r, x, y, Infinity, on, null);
}
/** How high the floor is under a ball at (x, y) in state `s`. */
export const lieHeight = (h: Hole, x: number, y: number, s = 0) => { const f = floorAt(h, x, y, s); return f ? heightOn(f, x, y) : 0; };
export const cupHeight = (h: Hole) => heightOn(ready(h).cup, h.cup[0], h.cup[1]);
/** On a floor of the hole at all. */
export const onLane = (h: Hole, x: number, y: number, s = 0) => floorAt(h, x, y, s) !== null;

/** Whether a ball that rolls from (x, y) on the floor to (tx, ty) gets there with nothing in its way: floor under all of its width, no wall, no
 *  post (but one that gives way when it is hit; `posts` false: none counts), no step up (the side of a deck that lies higher). Down over an edge it goes. */
export function rollsTo(h: Hole, x: number, y: number, tx: number, ty: number, s = 0, posts = true): boolean {
    const l = Math.hypot(tx - x, ty - y), u = (tx - x) / l, v = (ty - y) / l, on = switchesOf(h, s), wide = 0.06, step = 0.08, spot = [0, 0];
    const floors = ready(h).floors.filter((f) => deckThere(f.deck, on, 0)), pegs = ready(h).pegs.filter((p) => posts && !p.through && there(p.when, on, 0));
    let z = lieHeight(h, x, y, s);
    for (let k = 0.12; k < l; k += step) {
        const px = x + u * k, py = y + v * k, f = floorAt(h, px, py, s);
        if (!f || !onLane(h, px + v * wide, py - u * wide, s) || !onLane(h, px - v * wide, py + u * wide, s)) return false;
        const g = heightOn(f, px, py);
        if (g > z + WALL_H) return false;
        z = g;
        if (pegs.some((p) => Math.hypot(px - p.x, py - p.y) < p.r + wide && z <= p.hi && z + 2 * BALL_R >= p.lo)) return false;
        if (floors.some((q) => q.walls.some((w) => {
            if (w[4] === 1) return false;
            closest(w[0]!, w[1]!, w[2]!, w[3]!, px, py, spot);
            if (Math.hypot(px - spot[0]!, py - spot[1]!) >= wide) return false;
            const foot = heightOn(q, spot[0]!, spot[1]!);
            return z <= foot + WALL_H && !(q.deck.legs && z + 2 * BALL_R < foot - 0.03);
        }))) return false;
    }
    return true;
}

/** How high the floor under a ball at height `z` is (its shadow lies there), or null over nothing. */
export function below(h: Hole, x: number, y: number, z: number, on: Switches | null, t: number) {
    const f = under(ready(h), x, y, z + STEP, on, t);
    return f && heightOn(f, x, y);
}

/** (The first course's holes, drawn by build.ts: all on one floor.) */
export const heightOf = (h: Hole, x: number, y: number) => shapeOf(h.zones ?? [], x, y);
export const surfaceAt = (h: Hole, x: number, y: number) => floorOf(h.zones ?? [], x, y);
export function segmentsOf(h: Hole): number[][] { return ready(h).floors[0]!.walls; }

// ---- what moves

/** A moving thing's capsule at time t: its two ends, or null while it isn't there. */
export function moverAt(m: Mover, t: number, out: number[] = [0, 0, 0, 0]): number[] | null {
    const ph = into(m, t);
    let cx = m.p0[0], cy = m.p0[1], a = m.ang ?? 0;
    if (m.k === 'sine') {
        const k = 0.5 - 0.5 * Math.cos((2 * Math.PI * ph) / m.period), p1 = m.p1 ?? m.p0;
        cx += (p1[0] - cx) * k; cy += (p1[1] - cy) * k;
    } else if (m.k === 'run') {
        const on = m.on ?? m.period;
        if (ph > on) return null;
        const k = ph / on, p1 = m.p1 ?? m.p0;
        cx += (p1[0] - cx) * k; cy += (p1[1] - cy) * k;
    } else if (m.k === 'gate') {
        if (ph > (m.on ?? m.period)) return null;
    } else if (m.k === 'swing') {
        a += (m.amp ?? 0.6) * Math.sin((2 * Math.PI * ph) / m.period);
    } else {
        a += (2 * Math.PI * ph) / m.period;
        if (m.orbit) { cx += m.orbit * Math.cos(a); cy += m.orbit * Math.sin(a); }
    }
    const ex = Math.cos(a) * m.len, ey = Math.sin(a) * m.len;
    out[0] = cx - ex; out[1] = cy - ey; out[2] = cx + ex; out[3] = cy + ey;
    return out;
}

/** The capsules of a moving thing at time t (a spinner has one per arm). */
function capsules(m: Mover, t: number): number[][] {
    const c = moverAt(m, t);
    if (!c) return [];
    if (m.k !== 'spin' || (m.arms ?? 1) <= 1) return [c];
    const out: number[][] = [], n = m.arms ?? 1;
    for (let i = 0; i < n; i++) out.push(moverAt({ ...m, phase: (m.phase ?? 0) + (m.period * i) / (2 * n) }, t)!.slice());
    return out;
}

/** Closest point on segment (ax, ay)-(bx, by) to (px, py): writes it to q, returns the parameter. */
function closest(ax: number, ay: number, bx: number, by: number, px: number, py: number, q: number[]) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const s = l2 > 0 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
    q[0] = ax + dx * s; q[1] = ay + dy * s;
    return s;
}

/** Which way a tunnel's ball comes out now, at time t. */
export function exitOf(tn: { to: { b: P2; dir: number }[]; every?: number }, t: number) {
    const n = tn.to.length;
    return tn.to[turnOf(n, tn.every, t)]!;
}
/** Whose turn it is of `n`, `every` seconds each. */
export function turnOf(n: number, every: number | undefined, t: number) {
    const k = n > 1 ? Math.floor(t / (every ?? 5)) % n : 0;
    return (k + n) % n;
}

/** The speed (vx, vy, vz) that throws a ball from (x, y, z) in the arc `a`. */
export function arc(a: Throw, x: number, y: number, z: number): P3 {
    const top = Math.max(a.top, z + 0.05, a.to[2] + 0.02), vz = Math.sqrt(2 * G_AIR * (top - z)), t = vz / G_AIR + Math.sqrt((2 * (top - a.to[2])) / G_AIR);
    return [(a.to[0] - x) / t, (a.to[1] - y) / t, vz];
}

/** A putt being worked out: `shot` grows with each `more`, a thirtieth of a second of it, which says whether there is any left. */
export type Putt = { shot: Shot; more(): boolean };
/** So many steps at a time. */
const PIECE = 8;

/**
 * Hits the ball from (x, y) along `aim` (radians from +y towards +x) at `v` m/s, the moving
 * things at clock `t0` (seconds) when it leaves the putter; `s` the lie's state. The putt whole, at once.
 */
export function shoot(h: Hole, x: number, y: number, aim: number, v: number, t0: number, s = 0): Shot {
    const p = putting(h, x, y, aim, v, t0, s);
    while (p.more());
    return p.shot;
}
/** The same putt a piece at a time (tempo.ts plays it meanwhile): in however many pieces, it is the same to the last bit. */
export function putting(h: Hole, x: number, y: number, aim: number, v: number, t0: number, s = 0): Putt {
    const shot: Shot = { t0, path: [], events: [], x, y, s, holed: false, water: false, time: Infinity }, steps = roll(shot, h, x, y, aim, v, t0, s);
    steps.next();
    return { shot, more: () => !steps.next().done };
}
function* roll(shot: Shot, h: Hole, x: number, y: number, aim: number, v: number, t0: number, s: number): Generator<void, void> {
    v = clamp(v, 0, V_MAX);
    const R = ready(h), on = switchesOf(h, s), q = [0, 0], q2 = [0, 0];
    let floor: Floor = floorAt(h, x, y, s) ?? R.floors[0]!;
    let vx = Math.sin(aim) * v, vy = Math.cos(aim) * v, vz = 0, z = heightOn(floor, x, y), t = t0;
    const { path, events } = shot;
    path.push({ t: 0, x, y, z, hidden: false });
    const ev = (k: EventKind, i: number, hard: number, id?: string) => { if (events.length < 600) events.push(id === undefined ? { t: t - t0, k, i, v: hard, x, y, z } : { t: t - t0, k, i, v: hard, x, y, z, id }); };
    /** Sets switch `id` off (once), and the sums that are then full. */
    const set = (id: string | undefined) => {
        if (id === undefined || on.has(id)) return;
        on.set(id, t);
        ev('on', 0, 0, id);
        for (const u of h.sums ?? []) if (!on.has(u.id) && u.of.filter((k) => on.has(k)).length >= (u.n ?? u.of.length)) set(u.id);
    };
    const keep = (air: boolean, hidden = false) => { if (step % SAMPLE === 0) path.push(air ? { t: t - t0, x, y, z, hidden, air } : { t: t - t0, x, y, z, hidden }); };
    const end = (holed: boolean, lost: boolean) => {
        path.push({ t: t - t0, x, y, z, hidden: false });
        shot.x = x; shot.y = y; shot.s = stateOf(h, floor.i, on); shot.holed = holed; shot.water = lost; shot.time = t - t0;
    };
    let air = false, hidden = -1, inMouth = -1, cool = 0, lipped = false, step = 0;
    let out = { b: [0, 0] as P2, dir: 0 }, outV = 0;
    let ride: Going | null = null, way: Way | null = null, gone = 0, wait = 0, which = 0;
    const spot = { p: [0, 0, 0] as P3, d: [0, 0, 0] as P3 };
    let sx = x, sy = y, st = t;

    /** Off a wall or a post along (nx, ny), keeping `e`; how hard it hit. */
    const bounce = (nx: number, ny: number, e: number) => { const vn = vx * nx + vy * ny; if (vn >= 0) return 0; vx -= (1 + e) * vn * nx; vy -= (1 + e) * vn * ny; return -vn; };
    /** Lets go of the ball: on the floor right under it, else in the air. */
    const release = () => {
        const f = under(R, x, y, z + STEP, on, t);
        if (f && z - heightOn(f, x, y) < STEP && vz < 0.3) { floor = f; air = false; z = heightOn(f, x, y); vz = 0; } else air = true;
        cool = 0.25;
    };

    while (t - t0 < LONGEST) {
        if (step % PIECE === 0) yield;
        t += DT; step++;
        if (hidden >= 0) {
            // (the first course's tunnels: out at the far end once the time is up)
            if (t >= hidden) {
                hidden = -1; x = out.b[0]; y = out.b[1]; z = heightOn(floor, x, y);
                vx = Math.sin(out.dir) * outV; vy = Math.cos(out.dir) * outV; cool = 0.25;
            }
            keep(false, hidden >= 0);
            continue;
        }
        if (ride && way) {
            const r = ride.r, carried = !!r.carry && !(r.until !== undefined && gone >= r.until);
            if (t >= wait) {
                if (carried) { v = carryV(r.carry!, t - wait); gone = Math.min(r.until ?? Infinity, carriedFar(r.carry!, t - wait)); if (gone === r.until) set(`${r.id}:free`); }
                else {
                    wayAt(way, gone, spot);
                    v -= G * spot.d[2] * DT;
                    const f = (r.drag ?? 0.3) * DT;
                    v = Math.abs(v) <= f && Math.abs(spot.d[2]) < 0.05 ? 0 : v - Math.sign(v) * Math.min(f, Math.abs(v));
                    gone += v * DT;
                }
            }
            const back = gone <= 0 && v < 0;
            wayAt(way, clamp(gone, 0, way.len), spot);
            [x, y, z] = spot.p;
            if (gone >= way.len || back || (!carried && t >= wait && v === 0)) {
                const k = back ? -1 : 1, sp = back ? Math.max(0.35, -v) : r.out ?? Math.max(v, 0.4);
                if (r.throws && !back) [vx, vy, vz] = arc(r.throws[ride.ways.length > 1 ? ride.ways.indexOf(way) % r.throws.length : turnOf(r.throws.length, r.every, t)]!, x, y, z);
                else {
                    // out along the way: back out of the mouth it leaves flat
                    vx = spot.d[0] * sp * k; vy = spot.d[1] * sp * k; vz = back ? 0 : spot.d[2] * sp;
                }
                ev(back ? 'back' : 'off', which, sp, r.id);
                if (!back) set(`${r.id}:end`);
                ride = null; way = null;
                release();
                if (back) cool = 0.5;
                sx = x; sy = y; st = t;
            }
            keep(z > 0.02);
            continue;
        }

        // what pushes it: wind anywhere under its top, else the floor it rolls on
        let ax = 0, ay = 0, up = 0;
        for (const w of R.winds) if (z < w.top && clockOn(w.clock, t) && inZone(w, x, y)) { ax += w.ax; ay += w.ay; up += w.up; }
        const x0 = x, y0 = y, z0 = z;
        let surf: Surface = 'felt';
        if (air) {
            vx += ax * DT; vy += ay * DT; vz += (up - G_AIR) * DT;
            x += vx * DT; y += vy * DT; z += vz * DT;
        } else {
            surf = floorOf(floor.zones, x, y);
            const e = 0.004, gx = (heightOn(floor, x + e, y) - heightOn(floor, x - e, y)) / (2 * e), gy = (heightOn(floor, x, y + e) - heightOn(floor, x, y - e)) / (2 * e);
            ax -= G * gx; ay -= G * gy;
            if (surf === 'boost') for (const b of floor.zones) if (b.k === 'boost' && inBox(b.box, x, y) && there(b.when, on, t)) { ax += b.ax; ay += b.ay; }
            for (const b of floor.zones) if (b.k === 'sway' && inBox(b.box, x, y)) { const k = Math.sin((2 * Math.PI * into(b, t)) / b.period); ax += b.ax * k; ay += b.ay * k; }
            // on a disc the floor itself moves: it is that the ball slows down against
            let ux = 0, uy = 0;
            if (surf === 'turn') for (const d of floor.zones) if (d.k === 'turn' && inZone(d, x, y)) { const w = (2 * Math.PI) / d.period; ux = -(y - d.c[1]) * w; uy = (x - d.c[0]) * w; ax += (CROWN * (x - d.c[0])) / d.c[2]; ay += (CROWN * (y - d.c[1])) / d.c[2]; }
            const slope = Math.hypot(ax, ay);
            vx += ax * DT; vy += ay * DT;
            const rx = vx - ux, ry = vy - uy, sp = Math.hypot(rx, ry);
            const fr = surf === 'sand' ? SAND : surf === 'snow' ? SNOW : surf === 'ice' ? ICE : FELT;
            if (surf !== 'turn' && !floor.deck.clock && sp < STILL_V && slope < Math.max(STILL_A, fr * 0.8)) return end(false, false);
            const k = surf === 'turn' ? 1 - GRIP * DT : sp > 0 ? Math.max(0, sp - fr * DT) / sp : 0;
            vx = ux + rx * k; vy = uy + ry * k;
            x += vx * DT; y += vy * DT;
        }

        // walls: the ball's own floor's, and any other's that stand where it is
        const reach = BALL_R + WALL_W, ballTop = z + 2 * BALL_R;
        for (const f of R.floors) {
            if (x < f.box[0] - reach || x > f.box[2] + reach || y < f.box[1] - reach || y > f.box[3] + reach) continue;
            if (!deckThere(f.deck, on, t)) continue;
            const own = f === floor && !air;
            for (let i = 0; i < f.walls.length; i++) {
                const w = f.walls[i]!, open = w[4] === 1;
                if (open && (own || f.deck.legs)) continue;
                if ((w[0]! < x - reach && w[2]! < x - reach) || (w[0]! > x + reach && w[2]! > x + reach) || (w[1]! < y - reach && w[3]! < y - reach) || (w[1]! > y + reach && w[3]! > y + reach)) continue;
                closest(w[0]!, w[1]!, w[2]!, w[3]!, x, y, q);
                const dx = x - q[0]!, dy = y - q[1]!, d2 = dx * dx + dy * dy, wide = open ? BALL_R : reach;
                if (d2 >= wide * wide) continue;
                if (!own) {
                    const g = heightOn(f, q[0]!, q[1]!);
                    if (z > (open ? g - STEP : g + WALL_H) || (f.deck.legs && ballTop < g - 0.03)) continue;
                }
                const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d;
                x = q[0]! + nx * wide; y = q[1]! + ny * wide;
                const hard = bounce(nx, ny, WALL_E);
                if (hard > 0) { vx *= 0.98; vy *= 0.98; if (hard > 0.25) ev('wall', i, hard, R.old ? undefined : f.id); }
            }
        }
        // posts, some of which kick
        for (let i = 0; i < R.pegs.length; i++) {
            const p = R.pegs[i]!, dx = x - p.x, dy = y - p.y, r = p.r + BALL_R, d2 = dx * dx + dy * dy;
            if (d2 >= r * r || z > p.hi || ballTop < p.lo || !there(p.when, on, t)) continue;
            // (what gives way when it is hit hard enough: gone for this ball, which goes on through it, slower)
            if (p.through !== undefined && p.id !== undefined) {
                if (on.has(p.id)) continue;
                const l = Math.sqrt(d2) || 1e-6, hit = -(vx * dx + vy * dy) / l;
                if (hit > 0 && hit >= (p.need ?? 0)) { ev(h.notes ? 'note' : 'post', i, hit, p.id); set(p.id); vx *= p.through; vy *= p.through; continue; }
            }
            const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d;
            x = p.x + nx * r; y = p.y + ny * r;
            const hard = bounce(nx, ny, POST_E);
            if (hard > 0 && p.kick) { const vn = vx * nx + vy * ny, more = p.kick - vn; if (more > 0) { vx += nx * more; vy += ny * more; } }
            if (hard > (p.kick || p.id ? 0 : 0.2)) { const soft = hard < (p.need ?? 0); ev(h.notes ? 'note' : 'post', i, hard, soft ? `${p.id}:soft` : p.id); if (!soft) set(p.id); }
        }
        // things that move: bounce off them as they move
        for (let i = 0; i < R.things.length; i++) {
            const { m, floor: f, tall } = R.things[i]!;
            if (!there(m.when, on, t)) continue;
            const now = capsules(m, t);
            for (let k = 0; k < now.length; k++) {
                const c = now[k]!, u = closest(c[0]!, c[1]!, c[2]!, c[3]!, x, y, q);
                const dx = x - q[0]!, dy = y - q[1]!, r = m.r + BALL_R, d2 = dx * dx + dy * dy;
                if (d2 >= r * r) continue;
                if (!R.old) { const g = heightOn(f, q[0]!, q[1]!); if (z > g + tall || ballTop < g) continue; }
                const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d;
                // the point it was hit at, a step later: how fast that bit of it moves
                const nxt = capsules(m, t + DT)[k];
                let mx = 0, my = 0;
                if (nxt) { q2[0] = nxt[0]! + (nxt[2]! - nxt[0]!) * u; q2[1] = nxt[1]! + (nxt[3]! - nxt[1]!) * u; mx = (q2[0] - q[0]!) / DT; my = (q2[1] - q[1]!) / DT; }
                x = q[0]! + nx * r; y = q[1]! + ny * r;
                const rx = vx - mx, ry = vy - my, vn = rx * nx + ry * ny;
                if (vn < 0) { vx = mx + rx - (1 + MOVER_E) * vn * nx; vy = my + ry - (1 + MOVER_E) * vn * ny; if (-vn > 0.15) { ev('mover', i, -vn, m.id); set(m.id); } }
                const cap = V_MAX * 1.1, s2 = Math.hypot(vx, vy);
                if (s2 > cap) { vx *= cap / s2; vy *= cap / s2; }
            }
        }

        // the floor: along it, on to the next, off it, or down on one
        if (air) {
            const f = under(R, x, y, z0 + STEP, on, t);
            const g = f ? heightOn(f, x, y) : -Infinity;
            if (f && z <= g) {
                const e = 0.004, gx = (heightOn(f, x + e, y) - heightOn(f, x - e, y)) / (2 * e), gy = (heightOn(f, x, y + e) - heightOn(f, x, y - e)) / (2 * e);
                const slide = vx * gx + vy * gy, vn = vz - slide;
                z = g; floor = f;
                if (-vn > 0.25) ev('land', f.i, -vn, f.id);
                if (floorOf(f.zones, x, y) === 'water') { ev('splash', 0, Math.hypot(vx, vy)); return end(false, true); }
                if (-vn > LAND_V) { vz = slide - vn * FLOOR_E; vx *= 0.88; vy *= 0.88; } else { air = false; vz = 0; }
            } else if (z < R.low) { ev('out', 0, 0); return end(false, true); }
        } else {
            const stay = inside(floor, x, y) && deckThere(floor.deck, on, t);
            let g = stay ? heightOn(floor, x, y) : -Infinity;
            if (!stay && !R.old) {
                // over an open edge: on to the floor beside, when it is as high
                let next: Floor | null = null;
                for (const f of R.floors) if (f !== floor && deckThere(f.deck, on, t) && inside(f, x, y)) { const k = heightOn(f, x, y); if (Math.abs(k - z0) < STEP + Math.hypot(x - x0, y - y0) && (!next || k > g)) { next = f; g = k; } }
                if (next) floor = next;
            }
            if (R.old) {
                if (!stay) { ev('splash', 1, 0); return end(false, true); }
                z = g;
            } else {
                // the floor falls away faster than the ball does: it flies
                const fall = z0 + vz * DT - 0.5 * G_AIR * DT * DT;
                if (g < fall - 0.0012) { air = true; z = fall; vz -= (G_AIR - up) * DT; ev('fly', floor.i, Math.hypot(vx, vy), floor.id); }
                else { vz = (g - z0) / DT; z = g; }
            }
        }

        // tunnels (the first course's), rides, pads and plates
        cool -= DT;
        const tunnels = h.tunnels ?? [];
        let mouth = -1;
        for (let i = 0; i < tunnels.length; i++) { const tn = tunnels[i]!, dx = x - tn.a[0], dy = y - tn.a[1]; if (dx * dx + dy * dy < tn.ar * tn.ar) { mouth = i; break; } }
        if (mouth >= 0 && mouth !== inMouth && cool <= 0) {
            const tn = tunnels[mouth]!, hard = Math.hypot(vx, vy);
            if (tn.need && hard < tn.need) {
                // not fast enough up the loop or the ramp: it rolls back out
                vx = -vx * 0.45; vy = -vy * 0.45; cool = 0.3;
                ev('back', mouth, hard);
            } else {
                out = exitOf(tn, t);
                outV = Math.max(0.6, hard * (tn.keep ?? 0.85));
                const far = Math.hypot(out.b[0] - tn.a[0], out.b[1] - tn.a[1]);
                hidden = t + clamp(far / Math.max(1.2, hard), 0.35, 1.6);
                ev('tunnel', mouth, hard);
                x = tn.a[0]; y = tn.a[1];
            }
        }
        inMouth = mouth;
        if (hidden >= 0) { keep(false, true); continue; }
        if (cool <= 0) for (let i = 0; i < R.rides.length; i++) {
            const g = R.rides[i]!, r = g.r, dx = x - r.mouth[0], dy = y - r.mouth[1];
            if (dx * dx + dy * dy > r.mouth[2] * r.mouth[2] || Math.abs(z - heightOn(g.floor, x, y)) > 0.08) continue;
            const w = g.ways[turnOf(g.ways.length, r.every, t)]!, a = w.p[0]!, b = w.p[1]!, hard = Math.hypot(vx, vy);
            // taken in when it comes the ride's own way (a lift takes it from anywhere)
            if (!there(r.when, on, t) || !clockOn(r.clock, t) || (r.need && hard < r.need) || (r.most && hard > r.most)) continue;
            const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (!r.carry && l > 1e-6 && (vx * (b[0] - a[0]) + vy * (b[1] - a[1])) / l < hard * 0.35) continue;
            ride = g; way = w; which = i; gone = 0; v = r.carry ? 0.3 : hard; wait = r.leaves ? t + (r.leaves.period - into(r.leaves, t)) : t;
            ev('ride', i, hard, r.id);
            set(r.id);
            break;
        }
        if (ride) { keep(false); continue; }
        if (!air || vz < 0.5) for (const p of h.pads ?? []) {
            const dx = x - p.c[0], dy = y - p.c[1], f = p.deck ? R.byId.get(p.deck)! : R.floors[0]!;
            if (dx * dx + dy * dy > p.c[2] * p.c[2] || Math.abs(z - heightOn(f, x, y)) > 0.05 || !clockOn(p.clock, t) || !there(p.when, on, t)) continue;
            [vx, vy, vz] = arc(p.throw, x, y, z);
            air = true;
            ev('pad', 0, vz, p.id);
            set(p.id);
            break;
        }
        for (const p of h.plates ?? []) {
            if (on.has(p.id)) continue;
            const dx = x - p.c[0], dy = y - p.c[1], f = p.deck ? R.byId.get(p.deck)! : R.floors[0]!;
            if (dx * dx + dy * dy <= p.c[2] * p.c[2] && Math.abs(z - heightOn(f, x, y)) < 0.05) set(p.id);
        }

        // the cup
        const cx = x - h.cup[0], cy = y - h.cup[1], cd = Math.hypot(cx, cy);
        if (!air && floor === R.cup && cd < CUP_R) {
            const hard = Math.hypot(vx, vy);
            if (hard < DROP_V || (cd < CUP_R * 0.45 && hard < DROP_MID)) { ev('cup', 0, hard); x = h.cup[0]; y = h.cup[1]; z = heightOn(floor, x, y); return end(true, false); }
            if (!lipped) {
                // round the lip and on: turned a little away from the side it caught, slower
                lipped = true;
                const side = cx * vy - cy * vx >= 0 ? 1 : -1, a = 0.35 * side * (1 - cd / CUP_R), c = Math.cos(a), sn = Math.sin(a);
                const nvx = (vx * c - vy * sn) * 0.75, nvy = (vx * sn + vy * c) * 0.75;
                vx = nvx; vy = nvy;
                ev('lip', 0, hard);
            }
        } else if (cd >= CUP_R) lipped = false;
        if (!air && (surf === 'water' || floorOf(floor.zones, x, y) === 'water')) { ev('splash', 0, Math.hypot(vx, vy)); return end(false, true); }
        // leaning on something, going nowhere
        if (Math.hypot(x - sx, y - sy) > STUCK_R || air) { sx = x; sy = y; st = t; } else if (!R.old && !floor.deck.clock && t - st > STUCK_S) return end(false, false);
        keep(air);
    }
    // (still in the air or on a ride after all that time: lost)
    return end(false, air || !!ride);
}

/** Where the ball is along a shot's path `dt` seconds after the hit. */
export function pathAt(s: Shot, dt: number): Sample {
    const p = s.path;
    if (dt <= 0) return p[0]!;
    if (dt >= s.time) return p[p.length - 1]!;
    let lo = 0, hi = p.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (p[mid]!.t <= dt) lo = mid; else hi = mid; }
    const a = p[lo]!, b = p[hi]!, k = b.t > a.t ? (dt - a.t) / (b.t - a.t) : 0;
    if (a.hidden || b.hidden) return { t: dt, x: a.x, y: a.y, z: a.z, hidden: true };
    return { t: dt, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, hidden: false, air: a.air && b.air };
}

/** The putter's swing: the meter's 0..1 to the ball's speed (fine at the low end). */
export const speedOf = (p: number) => V_MIN + (V_MAX - V_MIN) * Math.pow(clamp(p, 0, 1), 1.6);

/** The length of a hole's line of play (for its sign). */
export function lengthOf(h: Hole): number {
    let s = 0;
    for (let i = 0; i + 1 < h.line.length; i++) s += Math.hypot(h.line[i + 1]![0] - h.line[i]![0], h.line[i + 1]![1] - h.line[i]![1]);
    return s;
}

/** Rollout in metres on level felt without obstacles. */
export const carry = (power: number) => speedOf(power) ** 2 / (2 * FELT);
/** How much further (m of level felt) a climb of `up` m costs the ball. */
export const climb = (up: number) => (G * up) / FELT;
