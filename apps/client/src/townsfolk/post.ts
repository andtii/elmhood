// The post on its round (issue #870): on weekday mornings a few carriers walk from mailbox to mailbox with their trolley, the
// mailboxes being those the gardens really have (tools/scripts/edgeWays.ts lays them out as the client is built, and
// `roundsOf` puts them in order there). Who walks which round when follows from the date, so every page has the same
// carrier at the same box; a round is made only when somebody is near it. Pure, tested.
import { dayOff, hashString } from '@elmhood/protocol';
import type { Net, Path } from '@elmhood/walk';
import { at } from './clock.ts';
import { LOOKS } from './looks.ts';
import { walk, type Person, type Walk } from './plan.ts';
import type { Sniff } from './sniffs.ts';

/** A mailbox: x, z (m), and which way its front, with the slot, faces: along (sin, cos), out to the street. */
export type Box = readonly [x: number, z: number, yaw: number];
/** Every town's rounds, by its key ('': Älmhult): each the boxes one after the other. */
export type Rounds = Record<string, Box[][]>;

/** They stand so far before the box (m), so long (ms), and walk so fast (m/s). */
export const BEFORE = 0.62, STAND = 6500, PACE = 1.3;
/** The way round is about this much longer than the crow's. */
const ROUND = 1.35;
/** A round takes about so long (s), and the next one of the same carrier begins so long after it began (h). */
const LONG = 19 * 60, SLOT = 0.5;
/** The first begins at nine; so many a carrier, one after the other. */
const FIRST = 9;
export const A_DAY = 9;
/** The next box farther off than this ends the round; one with fewer boxes than that isn't walked (they get theirs by car). */
const FAR = 160, FEWEST = 5;
/** No farther off the way than this to a box, nor from the walking network (m). */
const REACH = 11, NET = 16;
/** A stretch in the carriageway shorter than this goes over a street; a longer one is along one without a pavement (m). */
const OVER = 14;

const away = (a: Box, b: Box) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** The middle of its street is about so far before a box (m); and each metre from there into the gardens behind one counts as so many more. */
const STREET = 5, THROUGH = 2.5;
/** About how far it is to walk from one to the other: by the street before them, not through what lies behind them. */
function onFoot(a: Box, b: Box): number {
    const ax = Math.sin(a[2]), az = Math.cos(a[2]), bx = Math.sin(b[2]), bz = Math.cos(b[2]), dx = b[0] + bx * STREET - a[0] - ax * STREET, dz = b[1] + bz * STREET - a[1] - az * STREET;
    return Math.hypot(dx, dz) + THROUGH * (Math.max(0, -(dx * ax + dz * az) - 4) + Math.max(0, dx * bx + dz * bz - 4));
}

/** The boxes in rounds of about LONG, each box near the one before: one way through them all, cut in pieces. For the build. */
export function roundsOf(boxes: readonly Box[]): Box[][] {
    const left = [...boxes].sort((a, b) => a[0] - b[0] || a[1] - b[1]), way: Box[] = [];
    // always the nearest next …
    for (let here = left.shift(); here;) {
        way.push(here);
        let best = -1, d = Infinity;
        for (let i = 0; i < left.length; i++) { const e = onFoot(here, left[i]!); if (e < d) { d = e; best = i; } }
        here = best < 0 ? undefined : left.splice(best, 1)[0];
    }
    // … and then every stretch turned round that makes the way shorter so
    for (let better = true, n = 0; better && n < 40; n++) {
        better = false;
        for (let i = 0; i + 2 < way.length; i++) for (let j = i + 2; j < way.length; j++) {
            const a = way[i]!, b = way[i + 1]!, c = way[j]!, d = way[j + 1];
            if (onFoot(a, c) + (d ? onFoot(b, d) : 0) >= onFoot(a, b) + (d ? onFoot(c, d) : 0) - 1e-6) continue;
            for (let p = i + 1, q = j; p < q; p++, q--) { const t = way[p]!; way[p] = way[q]!; way[q] = t; }
            better = true;
        }
    }
    const out: Box[][] = [];
    let now: Box[] = [], s = 0;
    for (const b of way) {
        const d = now.length ? onFoot(now[now.length - 1]!, b) : 0;
        if (now.length && (d > FAR || s > LONG)) { out.push(now); now = []; s = 0; }
        now.push(b);
        s += STAND / 1000 + (now.length > 1 ? (d * ROUND) / PACE : 0);
    }
    if (now.length) out.push(now);
    return out.filter((r) => r.length >= FEWEST);
}

/** Is there post on Swedish day `day`? */
export const postDay = (day: number) => !dayOff(day);
/** When round `i` of a day begins (ms). */
export const roundAt = (day: number, i: number) => at(day, FIRST + (i % A_DAY) * SLOT);

/** Who walks a round. One carrier has the same A_DAY rounds after each other all day; their figures (looks.ts) are the post's own. */
function carrier(day: number, i: number, home: Person['home']): Person {
    const who = Math.floor(i / A_DAY), id = 1_000_000 + who;
    return { id, role: 'worker', home, work: null, dog: false, jogs: false, pram: false, preschool: null, bikes: false, speed: PACE, look: LOOKS + (hashString(`post:${who}:${day % 7}`) % POST_LOOKS), lane: 0.12 };
}
/** So many figures the post has, after the townsfolk's LOOKS. */
export const POST_LOOKS = 6;

/** The vertex nearest (x, z) that lies on the ground and is nobody's door, within `reach`; -1: none. */
export function vertexNear(net: Net, x: number, z: number, reach: number, doors: ReadonlySet<number>): number {
    let v = -1, best = reach;
    for (let i = 0; i < net.n; i++) {
        const ex = net.x[i]! - x, ez = net.z[i]! - z;
        if (ex > best || ex < -best || ez > best || ez < -best || !Number.isNaN(net.y[i]!) || doors.has(i)) continue;
        const d = Math.hypot(ex, ez);
        if (d < best) { best = d; v = i; }
    }
    return v;
}

/** Round `i` of day `day` as a walk: out of the door nearest its first box, by them all, in at the one nearest the last; null: no way. */
export function roundWalk(net: Net, round: readonly Box[], town: string, i: number, day: number): Walk | null {
    const via: number[] = [], post: Box[] = [], doors = new Set(net.places.map((p) => p.v));
    let span = 0;
    for (const b of round) {
        const v = vertexNear(net, b[0] + Math.sin(b[2]) * BEFORE, b[1] + Math.cos(b[2]) * BEFORE, NET, doors);
        if (v < 0) continue;
        if (post.length) span += away(post[post.length - 1]!, b);
        via.push(v); post.push(b);
    }
    if (post.length < 2) return null;
    const door = (b: Box) => {
        let best: Net['places'][number] | null = null, d = 120;
        for (const p of net.places) if (p.k === 'home') { const e = Math.hypot(net.x[p.v]! - b[0], net.z[p.v]! - b[1]); if (e < d) { d = e; best = p; } }
        return best;
    };
    const from = door(post[0]!), to = door(post[post.length - 1]!);
    if (!from || !to) return null;
    return walk({ id: `p${town}.${day}.${i}`, p: carrier(day, i, from), from: from.v, to: to.v, via, start: roundAt(day, i), day, must: true, speed: PACE, hurry: 1, along: 'post', post, span, near: 0 });
}

/** About how far from (x, z) the carrier of a round begun at `start` is at moment t (m); Infinity: it isn't walked then. */
export function roundNear(round: readonly Box[], start: number, t: number, x: number, z: number): number {
    const u = (t - start) / 1000 / LONG;
    if (u < 0 || u > 1.9) return Infinity;
    // (how far they have come is a guess: the boxes a few before and after count too)
    const k = Math.min(1, u) * (round.length - 1);
    let near = Infinity;
    for (let j = Math.max(0, Math.floor(k - 5)); j <= Math.min(round.length - 1, k + 5); j++) near = Math.min(near, Math.hypot(round[j]![0] - x, round[j]![1] - z));
    return near;
}

/** The way `p` with a step aside to each of `post` from where it passes nearest it, and where on it they stand there: in the order they come to them.
 *  A box farther off than REACH is left out; nobody turns off in the middle of a street they are crossing. */
export function visits(p: Path, post: readonly Box[]): { path: Path; stops: Sniff[] } {
    const x: number[] = [], z: number[] = [], lift: number[] = [], y: number[] = [], cum: number[] = [], stops: Sniff[] = [], added: { s: number; by: number }[] = [];
    const n = p.x.length, feet: { i: number; s: number; x: number; z: number; to: Box; at: readonly [number, number]; d: number }[] = [];
    for (const b of post) {
        const sx = b[0] + Math.sin(b[2]) * BEFORE, sz = b[1] + Math.cos(b[2]) * BEFORE;
        let best: (typeof feet)[number] | null = null;
        for (let i = 0; i + 1 < n; i++) {
            const dx = p.x[i + 1]! - p.x[i]!, dz = p.z[i + 1]! - p.z[i]!, l = dx * dx + dz * dz;
            if (l < 1e-6) continue;
            const u = Math.max(0, Math.min(1, ((sx - p.x[i]!) * dx + (sz - p.z[i]!) * dz) / l)), s = p.cum[i]! + u * Math.sqrt(l), fx = p.x[i]! + dx * u, fz = p.z[i]! + dz * u, d = Math.hypot(sx - fx, sz - fz);
            if (d > REACH || (best && d >= best.d) || p.cross.some((c) => s > c.from && s < c.to && c.to - c.from < OVER)) continue;
            best = { i, s, x: fx, z: fz, to: b, at: [sx, sz], d };
        }
        if (best) feet.push(best);
    }
    feet.sort((a, b) => a.s - b.s);
    let more = 0, f = 0;
    const put = (px: number, pz: number, l: number, h: number, s: number) => { x.push(px); z.push(pz); lift.push(l); y.push(h); cum.push(s); };
    for (let i = 0; i < n; i++) {
        put(p.x[i]!, p.z[i]!, p.lift[i]!, p.y[i]!, p.cum[i]! + more);
        for (; f < feet.length && feet[f]!.i === i; f++) {
            const q = feet[f]!, u = i + 1 < n && p.cum[i + 1]! > p.cum[i]! ? (q.s - p.cum[i]!) / (p.cum[i + 1]! - p.cum[i]!) : 0, l = p.lift[i]! + ((p.lift[i + 1] ?? 0) - p.lift[i]!) * u;
            put(q.x, q.z, l, NaN, q.s + more);
            put(q.at[0], q.at[1], 0, NaN, q.s + more + q.d);
            put(q.x, q.z, l, NaN, q.s + more + 2 * q.d);
            stops.push({ s: q.s + more + q.d, ms: STAND, yaw: q.to[2] });
            added.push({ s: q.s, by: 2 * q.d });
            more += 2 * q.d;
        }
    }
    const to = (s: number) => added.reduce((a, q) => (q.s <= s ? a + q.by : a), s);
    return {
        path: { len: p.len + more, x: Float64Array.from(x), z: Float64Array.from(z), cum: Float64Array.from(cum), lift: Float32Array.from(lift), y: Float32Array.from(y), cross: p.cross.map((c) => ({ ...c, from: to(c.from), to: to(c.to) })), i: 0 },
        stops,
    };
}

/** What the hand does `into` ms after stopping: takes a letter out of the trolley (0..1), brings it to the slot (1..2), comes back (2..3). */
export function letterAt(into: number): number {
    const u = into / STAND;
    return u <= 0 || u >= 1 ? 0 : u < 0.42 ? u / 0.42 : u < 0.6 ? 1 + (u - 0.42) / 0.18 : u < 0.78 ? 2 : 2 + (u - 0.78) / 0.22;
}
