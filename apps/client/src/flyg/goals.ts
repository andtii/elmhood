// What there is to do on a flight besides the spores: rings of light to fly through (they throw one forward), one small
// task each time, and by every village a target to land in. The same places for everyone. Pure.
import { segDist } from '../../../../packages/protocol/src/segment.ts';
import type { Obstacles } from './flight.ts';
import { LAND, WAY } from './landFile.ts';

export type At = { x: number; y: number; z: number };
/** A ring stands upright, `yaw` the way one flies through it. */
export type Hoop = At & { yaw: number };
export const HOOP_R = 30, HOOP_ROW = 5;
/** Spores for a ring rolled through, and for the flight's task. */
export const ROLL_GIFT = 3, TASK_GIFT = 15;

/** Rows of rings: the first straight ahead of the pad, then one on the way to every village, bending and rising. */
export function makeHoops(w: Obstacles, from: { x: number; z: number }): Hoop[] {
    const out: Hoop[] = [], row = (x: number, z: number, yaw: number, up: number, n: number) => {
        let y0 = -Infinity; for (let i = 0; i < HOOP_ROW; i++) {
            x -= Math.sin(yaw) * 420; z -= Math.cos(yaw) * 420; const y = Math.max(w.top(x, z, 30) + up + 40 * Math.sin(i * 1.4 + n), y0 - 45); y0 = y; out.push({ x, y, z, yaw }); yaw += (n % 2 ? 1 : -1) * 0.10;
        }
    };
    row(from.x, from.z - 1000, 0, 230, 0);
    w.g.land.things.places.forEach((p, n) => { const dx = p.x - from.x, dz = p.z - from.z, l = Math.hypot(dx, dz) || 1, yaw = Math.atan2(-dx, -dz), s = Math.max(500, l * 0.45); if (l > 3600) row(from.x + dx / l * s, from.z + dz / l * s, yaw, 150, n + 1); });
    return out;
}
/** Which rings one goes through from a to b. */
export function through(all: readonly Hoop[], a: At, b: At): number[] {
    const out: number[] = []; all.forEach((h, i) => {
        if (Math.abs(h.x - b.x) > 80 || Math.abs(h.z - b.z) > 80) return; const nx = -Math.sin(h.yaw), nz = -Math.cos(h.yaw), da = (a.x - h.x) * nx + (a.z - h.z) * nz, db = (b.x - h.x) * nx + (b.z - h.z) * nz; if (da * db > 0 || da === db) return;
        const t = da / (da - db); if (Math.hypot(a.x + (b.x - a.x) * t - h.x, a.y + (b.y - a.y) * t - h.y, a.z + (b.z - a.z) * t - h.z) < HOOP_R) out.push(i);
    }); return out;
}

export type Target = At & { name: string };
/** The target's circles: out to so many metres, so many points. */
export const CIRCLES = [[5, 100], [12, 50], [22, 25]] as const;
/** Open and fairly level land by each village, the nearest to its middle: no wood, water or house within the target. */
export function makeTargets(w: Obstacles): Target[] {
    const R = CIRCLES[2][0], roads = w.g.land.things.ways.filter((q) => q.k !== WAY.path); let near: { a: [number, number]; b: [number, number]; r: number }[] = [];
    const ok = (x: number, z: number) => {
        let lo = Infinity, hi = -Infinity; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = x + i * R / 2, b = z + j * R / 2, k = w.g.kind(a, b), y = w.g.height(a, b); if (k === LAND.forest || k === LAND.water || k === LAND.railway || w.roof(a, b, 6) > -Infinity) return false; lo = Math.min(lo, y); hi = Math.max(hi, y); }
        return hi - lo < 5 && !near.some((q) => segDist(x, z, q.a, q.b) < R + q.r);
    };
    return w.g.land.things.places.map((p) => {
        near = roads.flatMap((q) => { const o: typeof near = []; for (let i = 0; i + 3 < q.p.length; i += 2) { const a: [number, number] = [q.p[i]! / 10, q.p[i + 1]! / 10]; if (Math.hypot(a[0] - p.x, a[1] - p.z) < 1500) o.push({ a, b: [q.p[i + 2]! / 10, q.p[i + 3]! / 10], r: q.w / 2 + 2 }); } return o; });
        for (let r = 60; r < 1400; r += 20) for (let i = 0, n = Math.round(r / 5); i < n; i++) { const a = i / n * Math.PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (ok(x, z)) return { x, z, y: w.g.height(x, z), name: p.name }; }
        return { x: p.x, z: p.z, y: w.g.height(p.x, p.z), name: p.name }; });
}
/** Points for landing at (x, z). */
export function points(all: readonly Target[], x: number, z: number) { for (const t of all) { const d = Math.hypot(t.x - x, t.z - z); for (const [r, p] of CIRCLES) if (d <= r) return p; } return 0; }

/** What has happened so far on this flight, for the task. */
export type Done = { hoops: number; rolls: number; spores: number; /** seconds low over the lake */ low: number; /** nearest the village has been passed, flown low */ past: boolean; points: number };
export const nothing = (): Done => ({ hoops: 0, rolls: 0, spores: 0, low: 0, past: false, points: 0 });
export type Task = { text: string; /** how far one is, and how far there is to go */ now(d: Done): number; most: number; /** where it is, if somewhere */ at?: At & { name: string } };
export const LOW = 90, PASS = 450;
/** Out on Möckeln, the lake north of the town: the first open water on the way there, and a little farther. */
export function lake(w: Obstacles, from: { x: number; z: number }): At {
    const mx = 2101, mz = -11259, l = Math.hypot(mx - from.x, mz - from.z); for (let s = 1500; s < l; s += 50) { const at = (d: number) => [from.x + (mx - from.x) * d / l, from.z + (mz - from.z) * d / l] as const; if ([0, 200, 400, 600].every((d) => w.g.kind(...at(s + d)) === LAND.water)) { const [x, z] = at(s + 300); return { x, z, y: w.g.height(x, z) }; } } return { x: mx, z: mz, y: w.g.height(mx, mz) };
}
/** The task of flight number `n`: another each time, all of them before any comes again. */
export function taskOf(n: number, w: Obstacles, from: { x: number; z: number }): Task {
    const near = w.g.land.things.places.filter((p) => { const l = Math.hypot(p.x - from.x, p.z - from.z); return l > 3000 && l < 14000; }), p = near[Math.floor(n / 6) % near.length]!;
    return [
        { text: 'Flyg genom 3 ringar', most: 3, now: (d: Done) => d.hoops },
        { text: 'Flyg lågt över Möckeln', most: 3, now: (d: Done) => d.low, at: { ...lake(w, from), name: 'Möckeln' } },
        { text: 'Gör 3 rullar', most: 3, now: (d: Done) => d.rolls },
        { text: 'Landa i en målring', most: 1, now: (d: Done) => Math.min(1, d.points) },
        { text: 'Samla 20 stjärnsporer', most: 20, now: (d: Done) => d.spores },
        { text: `Flyg lågt förbi ${p.name}`, most: 1, now: (d: Done) => +d.past, at: { x: p.x, z: p.z, y: w.g.height(p.x, p.z), name: p.name } },
    ][n % 6]!;
}
