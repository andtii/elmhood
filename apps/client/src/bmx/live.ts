// Everybody who is in the factory sees one another, as out in the town: nothing to choose, one only goes in. One's own
// riding goes out with the state the town's connection sends anyway (EntityState.ride: whole numbers with commas), and the
// others' come in the same way, each drawn a moment late, between two of the moments they told. Riders go through each
// other. Pure: what is sent is put in berget/telling.ts by game.ts.
import { newRider, speedOf, type Rider } from './sim.ts';
import type { Trick } from './tricks.ts';

/** How often one tells (ms), under way and in the pause; and how long after it was that it is drawn. */
export const EVERY = 125, RESTING = 1500, BEHIND = 250;
/** What the connection knows of the others (paradis/riders.ts). */
export type Net = { online(): boolean; others(): Iterable<{ id: number; pid: string; name: string; samples: readonly { t: number; e: { ride?: string } }[] }> };
/** The first number says which game it is: the mountain's riders tell in the same place. */
const MARK = 7300, TRICK: (Trick | null)[] = [null, 'whip', 'bar', 'hands'], N = 18;
type Moment = { t: number; n: number[] };
export type Mate = { id: number; pid: string; name: string; r: Rider; pedals: boolean; score: number; list: Moment[]; got: number; /** our clock less theirs */ off: number };

const wrap = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
export const told = (r: Rider, pedals: boolean, score: number, now: number, going: boolean) => {
    const s = Math.sin(r.yaw), c = Math.cos(r.yaw), g = r.rail >= 0 ? r.railV * (r.railSide || 1) : r.v, v = !going ? [0, 0, 0] : r.air ? [r.vx, r.vy, r.vz] : [s * g, g * (r.gx * s + r.gz * c), c * g];
    return [MARK, now % 1e9, score, (r.air ? 1 : 0) | (r.rail >= 0 ? 2 : 0) | (pedals && going ? 4 : 0) | (r.down > 0 ? 8 : 0) | (TRICK.indexOf(r.trick) << 4), r.x * 100, r.y * 100, r.z * 100, ...v.map((k) => k * 100), r.yaw * 100, r.pitch * 100, r.flip * 100, r.lean * 100, r.trickT * 100, Math.max(0, r.down) * 100, r.charge * 100, wrap(r.about) * 100].map((n) => Math.round(n) || 0).join(',');
};
export function heard(s: string | undefined): Moment | null {
    if (!s?.startsWith(`${MARK},`)) return null; const n = s.split(',').map(Number); if (n.length !== N || !n.every(Number.isFinite)) return null;
    if (Math.abs(n[4]!) > 6500 || n[5]! < -3500 || n[5]! > 3500 || n[6]! < -2500 || n[6]! > 14500 || Math.hypot(n[7]!, n[8]!, n[9]!) > 6000 || n[3]! < 0 || n[3]! > 63) return null; return { t: n[1]!, n };
}
/** Hears what is new of everybody. Gives who has come in and who has gone. */
export function hearAll(all: Map<number, Mate>, net: Net): { came: Mate[]; gone: Mate[] } {
    const came: Mate[] = [], gone: Mate[] = [], here = new Set<number>();
    for (const o of net.others()) {
        if (!heard(o.samples[o.samples.length - 1]?.e.ride)) continue; here.add(o.id); let m = all.get(o.id);
        for (const s of o.samples) {
            if (m && s.t <= m.got) continue; const q = heard(s.e.ride); if (!q) continue; const off = s.t - q.t;
            if (!m) { m = { id: o.id, pid: o.pid, name: o.name, r: newRider(), pedals: false, score: 0, list: [], got: 0, off }; all.set(o.id, m); came.push(m); }
            m.got = s.t; const last = m.list[m.list.length - 1]; if (last?.t === q.t) continue; if (last && (q.t < last.t || Math.abs(off - m.off) > 900)) { m.list.length = 0; m.off = off; } else m.off += (off - m.off) * 0.06; m.list.push(q); if (m.list.length > 20) m.list.shift();
        }
        if (m) { m.name = o.name; m.pid = o.pid; }
    }
    for (const [id, m] of all) if (!here.has(id)) { all.delete(id); gone.push(m); } return { came, gone };
}
const TAU = Math.PI * 2, mix = (a: number, b: number, k: number) => a + (b - a) * k, turn = (a: number, b: number, k: number) => a + (b - a - Math.round((b - a) / TAU) * TAU) * k;
/** Puts `m.r` where they were BEHIND ago. */
export function place(m: Mate, now: number, dt: number) {
    const l = m.list, r = m.r, t = now - m.off - BEHIND; if (!l.length) return; let i = l.length - 1; while (i > 0 && l[i]!.t > t) i--; const a = l[i]!, b = l[i + 1] ?? a, p = a.n.map((v) => v / 100), q = b.n.map((v) => v / 100);
    // (long between them: they stood until just before the later one; far between them: they were put there)
    const from = b.t - a.t > 500 ? b.t - EVERY : a.t, s = Math.max(1, b.t - from) / 1000, far = Math.hypot(q[4]! - p[4]!, q[5]! - p[5]!, q[6]! - p[6]!) > 4 + 30 * s, k = a === b || far ? 0 : Math.min(1, Math.max(0, (t - from) / (b.t - from)));
    const way = (j: number) => { const k2 = k * k, k3 = k2 * k, va = from === a.t ? p[j + 3]! : 0; return (2 * k3 - 3 * k2 + 1) * p[j]! + (k3 - 2 * k2 + k) * s * va + (3 * k2 - 2 * k3) * q[j]! + (k3 - k2) * s * q[j + 3]!; }; r.x = way(4); r.y = way(5); r.z = way(6); r.vx = mix(p[7]!, q[7]!, k); r.vy = mix(p[8]!, q[8]!, k); r.vz = mix(p[9]!, q[9]!, k);
    if (a === b) { const on = Math.min(0.3, Math.max(0, (t - a.t) / 1000)); r.x += r.vx * on; r.z += r.vz * on; r.y += r.vy * on; if (t - a.t > 900) r.vx = r.vy = r.vz = 0; }
    const f = a.n[3]!, trick = TRICK[(f >> 4) & 3] ?? null, air = !!(f & 1); r.airT = air ? r.airT + dt : 0; r.air = air; r.rail = f & 2 ? 0 : -1; m.pedals = !!(f & 4); r.trick = trick; r.trickT = trick ? (trick === TRICK[(b.n[3]! >> 4) & 3] && q[14]! >= p[14]! ? mix(p[14]!, q[14]!, k) : p[14]!) : 0;
    r.yaw = turn(p[10]!, q[10]!, k); r.pitch = mix(p[11]!, q[11]!, k); r.flip = f & 1 && b.n[3]! & 1 ? mix(p[12]!, q[12]!, k) : p[12]!; r.lean = mix(p[13]!, q[13]!, k); r.down = f & 8 ? Math.max(0.01, mix(p[15]!, b.n[3]! & 8 ? q[15]! : 0, k)) : 0; r.charge = mix(p[16]!, q[16]!, k); r.about = p[17]! - p[17]! * k * (b.n[17]! ? 0 : 1); r.v = Math.hypot(r.vx, r.vz); r.railV = r.v; m.score = l[l.length - 1]!.n[2]!; if (m.pedals) r.pedal += Math.max(1.5, speedOf(r)) * dt * 1.55;
}
