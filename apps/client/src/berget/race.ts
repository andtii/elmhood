// The races: a start arch, gates down a run, a finish. Riding through a start begins one; a gate missed
// costs three seconds, three in a row and it is off. Pure; a rider's race is a few numbers.
import { KICKERS } from './features.ts';
import { forestX, pisteX, ravineX } from './terrain.ts';

export type Gate = { x: number; z: number; yaw: number; /** between its poles (m) */ w: number };
export type Course = { id: string; name: string; gates: Gate[]; /** seconds for gold, silver, bronze */ medals: [number, number, number] };
/** none, bronze, silver, gold */
export type Medal = 0 | 1 | 2 | 3;
export const MISS = 3;

function course(id: string, name: string, run: (z: number) => number, z0: number, z1: number, gap: number, wide: number, medals: [number, number, number]): Course {
    const gates: Gate[] = [], n = Math.round((z1 - z0) / gap);
    for (let i = 0; i <= n; i++) {
        const z = z0 + ((z1 - z0) * i) / n, end = i === 0 || i === n;
        let side = end ? 0 : i % 2 ? wide : -wide;
        // where a kicker stands or throws one the gate is on the other side
        for (const k of KICKERS) if (!end && z > k.z - 20 * k.size && z < k.z + 34 && Math.abs(k.x - run(k.z)) < 14 && Math.abs(k.x - run(k.z)) > 1) side = -Math.sign(k.x - run(k.z)) * wide;
        gates.push({ x: run(z) + side, z, yaw: Math.atan2(run(z + 6) - run(z - 6), 12), w: end ? 15 : 8 });
    }
    return { id, name, gates, medals };
}
export const COURSES: Course[] = [
    course('esplanaden', 'Topploppet', pisteX, 95, 1165, 66, 5, [56, 66, 80]),
    course('kloxhult', 'Gemsloppet', forestX, 700, 1880, 70, 3.5, [76, 86, 100]),
    course('linne', 'Edelweissloppet', ravineX, 610, 1500, 68, 3.5, [60, 70, 85]),
];

export type Race = { course: number; next: number; t: number; missed: number; row: number };
export type RaceEvent =
    | { type: 'start'; course: number } | { type: 'gate'; course: number; n: number } | { type: 'miss'; course: number; n: number }
    | { type: 'finish'; course: number; time: number; missed: number; medal: Medal } | { type: 'off'; course: number };

/** The medal for a time. */
export const timeMedal = (c: Course, t: number): Medal => { const k = c.medals.findIndex((m) => t <= m); return (k < 0 ? 0 : 3 - k) as Medal; };
/** Whether one went down over a gate's line this step: 1 between its poles, -1 beside, 0 not yet. */
export function over(g: Gate, x0: number, z0: number, x1: number, z1: number): number {
    const s = Math.sin(g.yaw), c = Math.cos(g.yaw), a = (x0 - g.x) * s + (z0 - g.z) * c, b = (x1 - g.x) * s + (z1 - g.z) * c;
    if (a >= 0 || b < 0) return 0;
    const q = a / (a - b), u = (x0 + (x1 - x0) * q - g.x) * c - (z0 + (z1 - z0) * q - g.z) * s;
    return Math.abs(u) < g.w / 2 + 0.3 ? 1 : -1;
}
/** On from one place to the next; the race one is in after it (or null). */
export function runRace(r: Race | null, x0: number, z0: number, x1: number, z1: number, dt: number, out: RaceEvent[]): Race | null {
    if (!r) {
        for (let i = 0; i < COURSES.length; i++) if (over(COURSES[i]!.gates[0]!, x0, z0, x1, z1) > 0) { out.push({ type: 'start', course: i }); return { course: i, next: 1, t: 0, missed: 0, row: 0 }; }
        return null;
    }
    r.t += dt;
    const c = COURSES[r.course]!, g = c.gates[r.next]!, o = over(g, x0, z0, x1, z1);
    const off = () => { out.push({ type: 'off', course: r.course }); return null; };
    if (Math.hypot(x1 - g.x, z1 - g.z) > 190 || r.t > 400) return off();
    if (!o) return r;
    const last = r.next === c.gates.length - 1;
    if (o < 0) { if (last || ++r.row >= 3) return off(); r.missed++; r.t += MISS; out.push({ type: 'miss', course: r.course, n: r.next }); }
    else { r.row = 0; if (!last) out.push({ type: 'gate', course: r.course, n: r.next }); }
    if (last) { out.push({ type: 'finish', course: r.course, time: r.t, missed: r.missed, medal: timeMedal(c, r.t) }); return null; }
    r.next++; return r;
}
