// Live: riding with everybody else who has chosen it. One's own ride goes out in the state the town's connection
// sends anyway (net/net.ts, EntityState.ride) some eight times a second, and the others' come in the same way; each is
// drawn a moment late, between two of the moments it told. Nobody is in another's way: riders go through each other,
// and each has their own animals and races. Pure; what is sent lies in telling.ts; drawn by view/others.ts.
import { AIR_G, newRider, speedOf, type Rider } from './sim.ts';
import type { World } from './features.ts';
import { hearPart, PART, tellPart, type Part } from './group.ts';
import { blend, MOMENT, moment } from './skuggning.ts';

/** A moment is told so often (ms: every other of the connection's ticks), and drawn so long after it was. */
export const EVERY = 125, BEHIND = 240;
/** One who isn't under way (the pause, the map) tells only so often: nothing of it is new but the clock. */
export const RESTING = 1500;
/** Whether to tell again, `ago` ms after the last time: at once when one stops, sets off or comes. */
export const due = (ago: number, going: boolean, was: boolean | null) => going !== was || ago >= (going ? EVERY : RESTING);
/** Farther apart than this (ms), two moments are of one who stood still between them, or was gone. */
const STOOD = 450, KEPT = 24;

/** `t`: their own clock (ms); `v`: cm/s; `at`: skuggning.ts' moment. */
export type Moment = { t: number; score: number; board: boolean; rail: number; v: [number, number, number]; at: number[]; /** in a group (group.ts) */ part: Part | null };
const HEAD = 7;
/** `going`: under way, not in the pause. */
export const told = (r: Rider, lean: number, now: number, going: boolean, part: Part | null = null) =>
    [Math.round(now) % 1e9, r.score, r.gear === 'board' ? 1 : 0, r.rail, ...(going ? [r.vx * 100, r.vy * 100, r.vz * 100] : [0, 0, 0]), ...moment(r, lean), ...(part ? tellPart(part) : [])].map((n) => Math.round(n) || 0).join(',');

/** A moment as it was told; null for what is none, or lies off the mountain. */
export function heard(s: string | undefined, rails: number): Moment | null {
    if (!s) return null;
    const all = s.split(',').map(Number), n = all.slice(0, HEAD + MOMENT), more = all.slice(HEAD + MOMENT); if (n.length !== HEAD + MOMENT || (more.length && more.length !== PART) || !all.every(Number.isFinite)) return null;
    const part = more.length ? hearPart(more) : null; if (more.length && !part) return null;
    const [t, score, board, rail, vx, vy, vz, ...at] = n as [number, number, number, number, number, number, number, ...number[]];
    if (Math.abs(at[0]!) > 130000 || at[1]! < -10000 || at[1]! > 120000 || at[2]! < -40000 || at[2]! > 230000 || Math.hypot(vx, vy, vz) > 9000 || rail < -1 || rail >= rails || at[8]! < 0 || at[8]! > 4) return null;
    return { t, score, board: board === 1, rail, v: [vx, vy, vz], at, part };
}

/** What the town's connection knows of the others: `samples` as net/samples.ts keeps them. */
export type Net = { online(): boolean; /** one's own id there */ me(): number; others(): Iterable<{ id: number; pid: string; name: string; samples: readonly { t: number; e: { ride?: string } }[] }> };
/** Another rider: as they are drawn now, and what has been heard of them. */
export type Mate = { id: number; pid: string; name: string; r: Rider; lean: number; /** put down somewhere else since the last picture */ jumped: boolean; list: Moment[]; got: number; /** our clock less theirs: as drawn, and as heard */ off: number; want: number };

/** Hears what is new of everybody. Gives who has come and who has gone. */
export function hearAll(w: World, all: Map<number, Mate>, net: Net): { came: Mate[]; gone: Mate[] } {
    const came: Mate[] = [], seen = new Set<number>();
    for (const o of net.others()) {
        const last = o.samples[o.samples.length - 1]; if (!last?.e.ride) continue;
        let m = all.get(o.id);
        for (const s of o.samples) {
            if (m && s.t <= m.got) continue;
            const q = heard(s.e.ride, w.rails.length); if (!q) continue;
            if (!m) { m = { id: o.id, pid: o.pid, name: o.name, r: newRider(w, q.board ? 'board' : 'ski', q.at[0]! / 100, q.at[2]! / 100), lean: 0, jumped: true, list: [], got: 0, off: s.t - q.t, want: s.t - q.t }; all.set(o.id, m); came.push(m); }
            m.got = s.t; const before = m.list[m.list.length - 1]; if (before && q.t === before.t) continue; // (the same one again)
            const off = s.t - q.t; if (!before || q.t < before.t || off - m.off > 1500 || off - m.off < -300) { m.off = m.want = off; m.list.length = 0; } else m.want += (off - m.want) * 0.08; // (the way here is a little longer or shorter each time; much shorter: what was heard first was old, of one who rested)
            m.list.push(q); if (m.list.length > KEPT) m.list.shift();
        }
        if (m?.list.length) { seen.add(o.id); m.name = o.name; m.pid = o.pid; }
    }
    const gone: Mate[] = []; for (const [id, m] of all) if (!seen.has(id)) { all.delete(id); gone.push(m); }
    return { came, gone };
}

const curve = (a: number, b: number, va: number, vb: number, s: number, k: number) => { const k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * a + (k3 - 2 * k2 + k) * s * va + (3 * k2 - 2 * k3) * b + (k3 - k2) * s * vb; };
/** Puts `m.r` where they were `BEHIND` ago. */
export function place(m: Mate, now: number, dt: number) {
    m.off += (m.want - m.off) * (1 - Math.exp(-2 * dt)); // (eased, or they would jerk along)
    const l = m.list, r = m.r, t = now - m.off - BEHIND; let i = l.length - 1; while (i > 0 && l[i]!.t > t) i--;
    const a = l[i]!, b = l[i + 1] ?? a, x0 = r.x, z0 = r.z, air = r.air;
    // (two far apart in time: they stood until just before the later one)
    const from = b.t - a.t > STOOD ? b.t - EVERY : a.t, s = Math.max(1, b.t - from) / 1000, k = a === b ? 0 : Math.min(1, Math.max(0, (t - from) / (b.t - from)));
    const far = Math.hypot(b.at[0]! - a.at[0]!, b.at[2]! - a.at[2]!) / 100 > 6 + (Math.max(Math.hypot(...a.v), Math.hypot(...b.v)) / 100) * s * 2, u = far ? 0 : k;
    blend(a.at, 0, b.at, 0, u, r); r.gear = a.board ? 'board' : 'ski'; r.rail = a.rail; r.score = l[l.length - 1]!.score; m.lean = a.at[9]! & 4 ? 1 : 0;
    const stood = from !== a.t, V = (j: 0 | 1 | 2) => (stood ? 0 : a.v[j]) / 100, W = (j: 0 | 1 | 2) => b.v[j] / 100;
    if (a !== b && !far) { r.x = curve(a.at[0]! / 100, b.at[0]! / 100, V(0), W(0), s, k); r.y = curve(a.at[1]! / 100, b.at[1]! / 100, V(1), W(1), s, k); r.z = curve(a.at[2]! / 100, b.at[2]! / 100, V(2), W(2), s, k); }
    r.vx = V(0) + (W(0) - V(0)) * u; r.vy = V(1) + (W(1) - V(1)) * u; r.vz = V(2) + (W(2) - V(2)) * u;
    // nothing newer yet: on the way they went, a little while
    if (a === b) { const on = Math.min(0.4, Math.max(0, (t - a.t) / 1000)); r.x += r.vx * on; r.z += r.vz * on; r.y += r.vy * on - (r.air ? 0.5 * AIR_G * on * on : 0); if (t - a.t > 1200) r.vx = r.vy = r.vz = 0; }
    r.airT = r.air ? (air ? r.airT + dt : 0) : 0; m.jumped = Math.hypot(r.x - x0, r.z - z0) > 6 + speedOf(r) * dt * 3;
}

/** Where to set off to ride with `m`: a second back in their own track, at their speed; beside them when they stand. */
export function beside(w: World, m: Mate): { x: number; z: number; yaw: number; v: number } {
    const last = m.list[m.list.length - 1]!, q = [...m.list].reverse().find((k) => last.t - k.t > 900 && !(k.at[9]! & 3) && k.rail < 0) ?? last, v = Math.hypot(q.v[0], q.v[2]) / 100, x = q.at[0]! / 100, z = q.at[2]! / 100;
    if (v > 3 && Math.hypot(last.v[0], last.v[2]) > 300) return { x, z, yaw: Math.atan2(q.v[0], q.v[2]), v };
    const X = last.at[0]! / 100, Z = last.at[2]! / 100;
    for (const [dx, dz] of [[2.4, -1], [-2.4, -1], [0, -3.5], [4, 0], [-4, 0]] as const) if (w.near(X + dx, Z + dz).every((s) => Math.hypot(s.x - X - dx, s.z - Z - dz) > s.r + 1)) return { x: X + dx, z: Z + dz, yaw: 0, v: 2 };
    return { x: X, z: Z, yaw: 0, v: 2 };
}
