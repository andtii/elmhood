// Skuggning: one's own best ride of a race is kept, and rides along the next time as a shade of oneself.
// A tape is where the rider was ten times a second, in whole numbers, and the race's clock at each gate.
// Pure; kept on this device only (game.ts), drawn by view/scene.ts. Another player's ride can be shown the same way.
import type { Gear, Rider } from './sim.ts';

export const EVERY = 0.1;
/** numbers a moment: x y z (cm), yaw edge skid spin flip (hundredths), the grab, and air 1, down 2, tucked 4 */
const N = 10, MOST = 4000;
export type Tape = { v: 1; gear: Gear; /** the race's time, gates missed and all */ time: number; /** the race's clock when each gate was passed, the start first */ gates: number[]; at: number[] };
export type Recorder = { tape: Tape; /** seconds since the start, without what missed gates cost */ t: number };

const now = (r: Rider, lean: number) => [r.x * 100, r.y * 100, r.z * 100, r.yaw * 100, r.edge * 100, r.skid * 100, r.spin * 100, r.flip * 100, r.grab, (r.air ? 1 : 0) + (r.down > 0 ? 2 : 0) + (lean > 0.25 ? 4 : 0)].map(Math.round);

export const record = (r: Rider): Recorder => ({ tape: { v: 1, gear: r.gear, time: 0, gates: [0], at: now(r, 0) }, t: 0 });
/** On by one step of the rider's. */
export function tick(q: Recorder, r: Rider, lean: number, dt: number) {
    q.t += dt; const have = q.tape.at.length / N;
    if (q.t >= have * EVERY - 1e-6 && have < MOST) q.tape.at.push(...now(r, lean));
}
export const seconds = (p: Tape) => (p.at.length / N - 1) * EVERY;

/** What was kept, if it is a whole tape; anything else is nothing. */
export function readTape(o: unknown): Tape | null {
    const p = o as Tape | null; if (!p || p.v !== 1 || (p.gear !== 'ski' && p.gear !== 'board') || !Array.isArray(p.at) || !Array.isArray(p.gates) || !(p.time > 0)) return null;
    return p.at.length >= 2 * N && p.at.length % N === 0 && p.at.length <= MOST * N && p.at.every(Number.isFinite) && p.gates.every(Number.isFinite) ? p : null;
}

const near = (a: number, b: number, t: number) => { let d = b - a; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; return a + d * t; };
/** Puts `out` where the tape was `t` seconds in; false when it is over. Gives whether it was tucked in `lean`. */
export function play(p: Tape, t: number, out: Rider, inp: { lean: number }): boolean {
    const last = p.at.length / N - 1; if (t < 0 || t > last * EVERY) return false;
    const i = Math.min(last - 1, Math.floor(t / EVERY)), a = i * N, b = a + N, q = p.at, v = (k: number) => q[a + k]! / 100, w = (k: number) => q[b + k]! / 100;
    // (got up again somewhere else: there at once)
    const far = Math.hypot(w(0) - v(0), w(2) - v(2)) > 12, k = far ? 0 : t / EVERY - i, on = q[a + 9]!;
    out.gear = p.gear; out.x = v(0) + (w(0) - v(0)) * k; out.y = v(1) + (w(1) - v(1)) * k; out.z = v(2) + (w(2) - v(2)) * k;
    if (far) out.vx = out.vy = out.vz = 0; else { out.vx = (w(0) - v(0)) / EVERY; out.vy = (w(1) - v(1)) / EVERY; out.vz = (w(2) - v(2)) / EVERY; }
    out.yaw = near(v(3), w(3), k); out.edge = v(4) + (w(4) - v(4)) * k; out.skid = v(5) + (w(5) - v(5)) * k; out.spin = near(v(6), w(6), k); out.flip = near(v(7), w(7), k);
    out.grab = q[a + 8]!; out.airT = on & 1 ? out.airT : 0; out.air = !!(on & 1); out.down = on & 2 ? 1 : 0; inp.lean = on & 4 ? 1 : 0; return true;
}
/** Seconds behind the tape at a gate (below 0: ahead), or null where it has none. */
export const behind = (p: Tape, gate: number, clock: number): number | null => { const g = p.gates[gate]; return g === undefined ? null : clock - g; };
