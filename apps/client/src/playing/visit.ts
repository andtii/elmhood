// A visit to a playground (ground.ts): a grown-up and one to four children, for a quarter of an hour. Which, when and what each does follows from
// the ground, the half hour and that hour's weather, so everybody sees the same and nothing is sent. They come by a path and go by it: from no
// house. Each round of a minute everyone has something else to do, never what somebody else is on. Pure, tested.
import { hashString, wrapAngle } from '@elmhood/protocol';
import { SLIDE, type XZ } from '@elmhood/town-kit';
import { HIGHEST } from '../swings/swing.ts';
import { Slide, SLIDE_END, type Toy } from '../swings/toys.ts';
import { weekend } from '../townsfolk/clock.ts';
import { chance } from '../townsfolk/mood.ts';
import { rng } from '../world/nature/rand.ts';
import type { Weather } from '../sky/weather.ts';
import { ROUND, type Ground, type Spot } from './ground.ts';

/** They may come once in so long, and stay so long at most (ms); a round (s). */
export const TURN = 30 * 60_000, STAY = 21 * 60_000;
const ROUNDS = 60, MOST = 4;
const RUN = 2.2, WALK = 1.25;
/** It isn't dark before this, by the month (h). */
const DUSK = [15.5, 16.5, 18, 19.5, 20, 20, 20, 19.5, 18.5, 17.5, 15.5, 15];

type Air = Pick<Weather, 'rain' | 'snowfall' | 'airTemperature' | 'wind'>;
/** How likely there is somebody in a half hour that begins then. */
export function likely({ day, month, hour }: { day: number; month: number; hour: number }, a: Air): number {
    if (hour < 9 || hour + 0.5 > DUSK[month - 1]! || a.rain > 0.12 || a.snowfall > 0.5 || a.airTemperature < -8 || a.wind > 13) return 0;
    const p = weekend(day) ? (hour < 10 ? 0.2 : 0.65) : hour < 14.5 ? 0.25 : hour < 18 ? 0.65 : 0.35;
    return p * (a.airTemperature < 2 ? 0.6 : 1);
}

/** A stretch of somebody's time (s from the visit's beginning): on their way along `way`, or at `spot`. */
export type Stint = { from: number; until: number; way?: XZ[]; long?: number; spot?: Spot };
export type Visitor = { key: string; seed: number; child: boolean; stints: Stint[] };
export type Visit = { key: string; ground: Ground; start: number; until: number; who: Visitor[]; /** when a ball is thrown (s) */ throws: { from: number; until: number; a: Spot; b: Spot }[] };

const longOf = (w: readonly XZ[]) => w.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - w[i - 1]![0], p[1] - w[i - 1]![1]) : 0), 0);

/** Who is there in the turn that holds moment `t` (ms); `always`: for looking at them. */
export function visitAt(g: Ground, t: number, when: { day: number; month: number; hour: number }, air: Air, always = false): Visit | null {
    const n = Math.floor(t / TURN), key = `${g.id}:${n}`;
    if (!always && chance(`play:${key}`) >= likely(when, air)) return null;
    const seed = hashString(`visit:${key}`), r = rng(seed), many = always ? Math.min(MOST, g.spots.length - 1) : Math.min(1 + Math.floor(r() * MOST), g.spots.length - 1);
    const start = n * TURN + (always ? 0 : r() * (TURN - STAY - 60_000)), rounds = Math.floor((always ? 1 : 0.7 + 0.3 * r()) * (STAY / 1000 / ROUNDS - 1));
    const m = g.spots.length, STANDS = m, GATE = m + 1, who: Visitor[] = [], throws: Visit['throws'] = [];
    const walks = (way: XZ[], from: number, v: number): Stint => { const long = longOf(way); return { from, until: from + Math.max(0.01, long / v), way, long }; };
    // the grown-up: to where one sees them all, and home behind them
    const come = walks(g.ways[GATE]![STANDS]!, 0, WALK), home = rounds * ROUNDS + 6;
    who.push({ key: `${key}/0`, seed: hashString(`${key}/0`), child: false, stints: [come, { from: come.until, until: home }, walks(g.ways[STANDS]![GATE]!, home, WALK)] });
    const last = Array.from({ length: many }, () => GATE), kids: Visitor[] = last.map((_, i) => ({ key: `${key}/${i + 1}`, seed: hashString(`${key}/${i + 1}`), child: true, stints: [] }));
    const ball = g.spots.findIndex((s) => s.does === 'ball');
    let threw = false;
    for (let k = 0; k <= rounds; k++) {
        const begins = k * ROUNDS + (k ? 0 : 1.5), taken = new Set<number>(), busy = new Set(last), to: number[] = [];   // (whoever is there leaves as the others set off: nobody goes to where somebody was)
        if (k < rounds && !threw && many > 1 && ball >= 0 && r() < 0.3) { to[0] = ball; to[1] = ball + 1; taken.add(ball).add(ball + 1); threw = true; } else threw = false;
        kids.forEach((kid, i) => {
            const was = last[i]!, at = begins + i * 0.9;
            let next = to[i] ?? -1;
            for (let tries = 0; next < 0 && tries < 40 && k < rounds; tries++) { const s = Math.floor(r() * m); if (!taken.has(s) && !busy.has(s) && g.spots[s]!.does !== 'ball' && (tries > 20 || g.spots[s]!.does !== g.spots[was]?.does)) next = s; }
            if (k === rounds) next = GATE;
            else if (next < 0) next = g.spots.findIndex((p, s) => !taken.has(s) && !busy.has(s) && p.does !== 'ball');
            if (next < 0) next = was;
            taken.add(next);
            if (next !== was) {
                const a = g.spots[was], b = g.spots[next], between = g.ways[was]![next]!;
                const w = walks([...(a ? [a.at] : []), ...between, ...(b ? [b.at] : [])], at, RUN * (0.9 + 0.2 * chance(`${kid.key}v`)));
                kid.stints.push(w);
                if (b) kid.stints.push({ from: w.until, until: (k + 1) * ROUNDS + i * 0.9, spot: b });
            } else kid.stints.at(-1)!.until = (k + 1) * ROUNDS + i * 0.9;
            last[i] = next;
        });
        if (threw) { const [a, b] = [kids[0]!, kids[1]!].map((q) => q.stints.at(-1)!); throws.push({ from: Math.max(a!.from, b!.from) + 0.8, until: Math.min(a!.until, b!.until) - 0.6, a: a!.spot!, b: b!.spot! }); }
    }
    who.push(...kids);
    return { key, ground: g, start, until: start + Math.max(...who.map((q) => q.stints.at(-1)!.until)) * 1000, who, throws };
}

/** Somebody at a moment. `up`: over the ground (m); `on`: the seat they sit on, `swing` how far out it is (radians); `hop`: how far on it they are (0..1). */
export type Now = { x: number; z: number; yaw: number; speed: number; anim: 'walk' | 'run' | 'idle' | 'sit'; up: number; on: string; swing: number; hop: number; spot: Spot | null; out: number };
export const newNow = (): Now => ({ x: 0, z: 0, yaw: 0, speed: 0, anim: 'idle', up: 0, on: '', swing: 0, hop: 0, spot: null, out: 0 });
const smooth = (u: number) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); };
const HOP = 0.55, PACE = Math.sqrt(9.81 / 1.75);   // (a swing's own: swings/swing.ts)

/** Up the ladder and down a slide, as a player goes (swings/toys.ts), so many times a second; and round it back to the ladder (s). */
const TICK = 30;
let slid: { u: number; y: number }[] | null = null, climbs = 0;
function slides() {
    if (slid) return slid;
    const s = new Slide({ x: 0, z: 0, angle: 0 } as Toy, 0);
    slid = [];
    while (!s.done && slid.length < 400) { const p = s.tick(1 / TICK); slid.push({ u: p.x, y: p.y }); if (s.climbs) climbs = slid.length / TICK; }
    return slid;
}
const BACK: XZ[] = [[SLIDE_END, 0], [SLIDE_END - 0.1, ROUND], [SLIDE.ladder - 0.35, ROUND], [SLIDE.ladder - 0.2, 0]], BACK_LONG = longOf(BACK);

function alongWay(way: readonly XZ[], s: number, out: { x: number; z: number; yaw: number }) {
    for (let i = 1; i < way.length; i++) {
        const [ax, az] = way[i - 1]!, [bx, bz] = way[i]!, l = Math.hypot(bx - ax, bz - az);
        if (s <= l || i === way.length - 1) { const k = l > 0 ? Math.min(1, s / l) : 0; out.x = ax + (bx - ax) * k; out.z = az + (bz - az) * k; if (l > 0.01) out.yaw = Math.atan2(ax - bx, az - bz); return; }
        s -= l;
    }
}
/** The yaw of who looks along (u, v) of a thing that runs along `angle`. */
const looks = (angle: number, u: number, v = 0) => Math.atan2(-(u * Math.cos(angle) - v * Math.sin(angle)), -(u * Math.sin(angle) + v * Math.cos(angle)));

/** Where visitor `w` is `s` seconds into `v`; false: not there. */
export function visitorAt(v: Visit, w: Visitor, s: number, o: Now): boolean {
    const i = w.stints.findIndex((q) => s < q.until), q = w.stints[i];
    if (!q || s < w.stints[0]!.from) return false;
    const since = s - q.from, left = q.until - s;
    o.up = o.swing = o.hop = 0; o.on = ''; o.spot = q.spot ?? null;
    o.out = Math.min(1, (s - w.stints[0]!.from) / 1.2, (w.stints.at(-1)!.until - s) / 1.2);
    if (since < 0) { const p = w.stints[i - 1]; if (!p?.spot) return false; at(p.spot, p.until - p.from - 0.001, 0.001, o); return true; }
    if (q.way) {
        alongWay(q.way, (since / (q.until - q.from)) * q.long!, o);
        o.speed = q.long! / (q.until - q.from); o.anim = o.speed > 1.8 ? 'run' : 'walk';
    } else if (q.spot) at(q.spot, since, left, o);
    else { const g = v.ground; o.x = g.stand[0]; o.z = g.stand[1]; o.speed = 0; o.anim = 'idle'; o.yaw = Math.atan2(o.x - g.x, o.z - g.z) + 0.5 * Math.sin(s * 0.11); }
    return true;
}

function at(p: Spot, since: number, left: number, o: Now) {
    const { x, z, angle } = p, c = Math.cos(angle), n = Math.sin(angle), put = (u: number, v = 0) => { o.x = x + u * c - v * n; o.z = z + u * n + v * c; };
    const on = Math.min(smooth(since / HOP), smooth(left / HOP));
    o.speed = 0; o.anim = 'sit'; o.hop = on; o.spot = p;
    if (p.does === 'swing') {
        // higher and higher, and let to go lower before the end
        put(0); o.yaw = -angle; o.on = p.key;
        o.swing = 0.72 * HIGHEST * smooth((since - HOP) / 13) * smooth((left - HOP) / 9) * Math.sin((since - HOP) * PACE);
    } else if (p.does === 'seesaw') { put(p.end ? 1.5 : -1.5); o.yaw = looks(angle, p.end ? -1 : 1); o.on = p.key; }
    else if (p.does === 'horse') { put(0); o.yaw = looks(angle, 1); o.on = p.key; }
    else if (p.does === 'pit') { const e = p.end ? 1.22 : -1.22; put(e, e); o.yaw = looks(angle, -e, -e); o.up = 0.3; }
    else if (p.does === 'ball') { put(p.end ? 2.1 : -2.1); o.yaw = looks(angle, p.end ? -1 : 1); o.anim = 'idle'; o.hop = 0; }
    else if (p.does === 'beam') {
        // to and fro along it, turning at its ends
        const L = 2.7, v = 0.7, lap = (2 * L) / v, k = ((since - HOP + lap * 8) % lap) / lap, there = k < 0.5, u = there ? k * 2 : 2 - k * 2;
        put(-L / 2 + u * L); o.up = 0.45; o.speed = v; o.anim = 'walk'; o.yaw = looks(angle, there ? 1 : -1);
        const turn = there ? k : k - 0.5;
        if (turn < 0.06) o.yaw = wrapAngle(looks(angle, there ? -1 : 1) + smooth(turn / 0.06) * Math.PI);
    } else {
        const t = slides(), down = t.length / TICK, back = BACK_LONG / RUN, lap = down + back, k = since % lap;
        o.hop = 0;
        // (no new time up when there is no time for it)
        if (since - k + lap > since + left && k < 0.05 + down && since - k + down > since + left) { put(SLIDE.ladder - 0.2); o.yaw = looks(angle, 1); o.anim = 'idle'; return; }
        if (k < down) { const q = t[Math.min(t.length - 1, Math.floor(k * TICK))]!; put(q.u); o.up = q.y; o.yaw = looks(angle, 1); o.anim = k < climbs ? 'walk' : 'sit'; o.speed = k < climbs ? 0.8 : 0; o.on = k < climbs ? '' : p.key; } else {
            const w = { x: 0, z: 0, yaw: 0 };
            alongWay(BACK, ((k - down) / back) * BACK_LONG, w);
            put(w.x, w.z); o.yaw = w.yaw - angle; o.speed = RUN; o.anim = 'run';
        }
    }
}

export type Ball = { x: number; z: number; up: number; /** who has it next to them: 0 or 1, or neither (-1) */ by: number };
const FLIES = 1.05, HOLDS = 0.6;
/** The ball that is thrown to and fro now, `s` seconds into the visit. */
export function ballAt(v: Visit, s: number, out: Ball): boolean {
    const w = v.throws.find((q) => s >= q.from && s < q.until);
    if (!w) return false;
    const k = (s - w.from) / (FLIES + HOLDS), n = Math.floor(k), t = (k - n) * (FLIES + HOLDS), f = Math.max(0, (t - HOLDS) / FLIES);
    const [a, b] = n % 2 ? [w.b, w.a] : [w.a, w.b], dx = b.at[0] - a.at[0], dz = b.at[1] - a.at[1], l = Math.hypot(dx, dz), u = 0.32 / l + f * (1 - 0.64 / l);
    out.x = a.at[0] + dx * u; out.z = a.at[1] + dz * u; out.up = 0.72 + 4 * 0.95 * f * (1 - f);
    out.by = f < 0.08 ? n % 2 : f > 0.9 ? 1 - (n % 2) : -1;
    return true;
}
