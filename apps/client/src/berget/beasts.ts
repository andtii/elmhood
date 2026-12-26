// The mountain's animals. Reindeer graze in herds in the open and gallop off, together and mostly the way
// one is going, when somebody comes. Bears sleep by the runs: they wake, rear up and roar (that is one's
// warning), and give chase, first faster than a rider who dawdles, then tired. Pure and in fixed steps,
// like sim.ts: the same rides give the same animals on any machine.
import { turn as wrap } from '@elmhood/gamekit';
import { heightAt, forestX, pisteX, ravineX, surface } from './terrain.ts';
import { clamp, rand2 } from './noise.ts';
import { KICKER, KICKERS, type World } from './features.ts';
import { RAMP } from './rails.ts';

export type Mode = 'graze' | 'run' | 'sleep' | 'roar' | 'chase' | 'rest' | 'home';
export type Beast = {
    kind: 'ren' | 'bear'; /** its herd, or which bear it is */ group: number;
    x: number; y: number; z: number; yaw: number; v: number;
    /** its stride, 0..1 over and over; how long it has been at what it does (s) */
    stride: number; mode: Mode; t: number;
    homeX: number; homeZ: number; size: number;
};
/** Who they mind: a rider, or later several. */
export type Seen = { x: number; y: number; z: number; vx: number; vz: number; air: boolean; down: number };
export type BeastEvent = { type: 'wake'; bear: number } | { type: 'caught'; bear: number; who: number } | { type: 'shaken'; bear: number; who: number } | { type: 'bolt'; herd: number };

export const DENS = [
    { x: pisteX(800) + 40, z: 800 }, { x: forestX(1240) - 34, z: 1240 }, { x: ravineX(1040) + 44, z: 1040 }, { x: pisteX(1790) - 42, z: 1790 },
];
// by the runs' edges, where one rides past
const HERDS = [
    { x: pisteX(235) + 25, z: 235, n: 8 }, { x: ravineX(530) - 19, z: 530, n: 7 }, { x: forestX(600) + 20, z: 600, n: 7 }, { x: pisteX(690) - 24, z: 690, n: 7 },
    { x: pisteX(1010) - 28, z: 1010, n: 8 }, { x: ravineX(1310) - 17, z: 1310, n: 6 }, { x: forestX(1420) + 19, z: 1420, n: 6 }, { x: pisteX(1640) + 26, z: 1640, n: 7 },
];
/** They wake at this (m), run this fast (m/s) at first (`sprint` at most, after one who is faster: it comes up close behind,
 *  and one has to hold out) and when tired, and give up after so long (s) or so far. */
export const BEAR = { wake: 50, roar: 1.3, fast: 15.5, sprint: 23.5, close: 4.5, tired: 11, wind: 8, stop: 17, lost: 80, reach: 1.7, rest: 14 };
export const REN = { shy: 24, /** m more for each m/s one comes at them with: they are off before one is there, and one runs in among them */ hears: 1.9, calm: 95, run: 12.5, long: 16 };
/** Steps this long (s): four of the rider's. */
export const BEAST_DT = 1 / 30;

export function makeBeasts(w: World): Beast[] {
    const all: Beast[] = [], put = (kind: Beast['kind'], group: number, x: number, z: number, mode: Mode, size: number) =>
        all.push({ kind, group, x, z, y: heightAt(w.field.h, x, z), yaw: rand2(all.length, 1, 120) * 6.283, v: 0, stride: rand2(all.length, 2, 120), mode, t: rand2(all.length, 3, 120) * 6, homeX: x, homeZ: z, size });
    HERDS.forEach((h, g) => { for (let i = 0; i < h.n; i++) { const a = i * 2.4, d = 3.1 * Math.sqrt(i + 0.3); put('ren', g, h.x + Math.cos(a) * d, h.z + Math.sin(a) * d, 'graze', 0.86 + 0.26 * rand2(g, i, 121)); } });
    DENS.forEach((d, g) => put('bear', g, d.x, d.z, 'sleep', 1 + 0.12 * rand2(g, 5, 122)));
    return all;
}

const S = [0, 0, 0];
type Heap = { x: number; z: number; yaw: number; /** half as long, and how far its near end lies behind x, z */ long: number; back: number; half: number };
/** (a kicker's slope behind lies 2.3 m out past the lip, and its sides lean; a rail has its ramp before it) */
let heaps: Heap[] | null = null; // (made when first asked for: features.ts reads this file too)
const kickerHeaps = () => (heaps ??= KICKERS.map((k) => ({ x: k.x, z: k.z, yaw: k.yaw, long: (KICKER.len * k.size + 3) / 2, back: KICKER.len * k.size, half: KICKER.half * k.size + 1.3 })));
/** Out from a kicker or a rail for one within `d` m of it: which way and how far to its edge (below 0: how far in), or null. They run
 *  round it, never into its snow. */
function offKicker(rails: World['rails'], x: number, z: number, d: number): { x: number; z: number; far: number } | null {
    const H = kickerHeaps();
    for (let i = 0; i < H.length + rails.length; i++) {
        const q = rails[i - H.length], k: Heap = q ? { x: q.x, z: q.z, yaw: q.yaw, long: (q.len + RAMP.len) / 2, back: RAMP.len, half: RAMP.half + 0.4 } : H[i]!;
        const dx = x - k.x, dz = z - k.z; if (dx * dx + dz * dz > 900) continue;
        const s = Math.sin(k.yaw), c = Math.cos(k.yaw), t = dx * s + dz * c + k.back - k.long, u = dx * c - dz * s, a = Math.abs(t) - k.long, b = Math.abs(u) - k.half, su = u < 0 ? -1 : 1, st = t < 0 ? -1 : 1;
        if (a > d || b > d) continue;
        // beside it, or in it: out to the side; before or behind it: along, and to the side one is nearest
        const side = b > a || a <= 0, far = side ? b : a, ox = side ? c * su : s * st * 0.5 + c * su, oz = side ? -s * su : c * st * 0.5 - s * su, l = Math.hypot(ox, oz);
        return { x: ox / l, z: oz / l, far };
    }
    return null;
}
const turnTo = (b: Beast, dx: number, dz: number, rate: number, dt: number) => { const d = wrap(Math.atan2(dx, dz) - b.yaw); b.yaw += clamp(d, -rate * dt, rate * dt); };

export function stepBeasts(w: World, all: Beast[], who: readonly Seen[], out: BeastEvent[], dt = BEAST_DT) {
    // each herd's middle, and whether one of it has taken fright
    const mid = HERDS.map(() => ({ x: 0, z: 0, n: 0, run: false }));
    for (const b of all) if (b.kind === 'ren') { const m = mid[b.group]!; m.x += b.x; m.z += b.z; m.n++; if (b.mode === 'run' && b.t < 1.5) m.run = true; }
    for (const b of all) {
        b.t += dt;
        let near = -1, dist = 1e9; who.forEach((r, i) => { const d = Math.hypot(r.x - b.x, r.z - b.z); if (d < dist) { dist = d; near = i; } });
        const r = who[near];
        let dx = Math.sin(b.yaw), dz = Math.cos(b.yaw), want = 0, rate = 3;
        if (b.kind === 'ren') {
            const m = mid[b.group]!;
            if (b.mode === 'graze') {
                if (r && dist < REN.shy + REN.hears * clamp(((b.x - r.x) * r.vx + (b.z - r.z) * r.vz) / (dist || 1), 0, 18) || m.run) { if (!m.run) out.push({ type: 'bolt', herd: b.group }); m.run = true; b.mode = 'run'; b.t = 0; }
                else if (b.t % 9 > 7.2) { want = 0.7; const a = Math.floor(b.t / 9) * 2.1 + b.homeX; dx = Math.cos(a) + (b.homeX - b.x) * 0.15; dz = Math.sin(a) + (b.homeZ - b.z) * 0.15; }
            }
            if (b.mode === 'run') {
                want = REN.run * (0.9 + 0.2 * rand2(b.group, Math.round(b.size * 1000), 123)); rate = 3.4;
                surface(w.field.h, b.x, b.z, S);
                dx = -S[1]! * 1.6 + (m.x / m.n - b.x) * 0.03; dz = -S[2]! * 1.6 + (m.z / m.n - b.z) * 0.03;
                if (r) {
                    const v = Math.hypot(r.vx, r.vz) || 1, close = clamp(1 - dist / 30, 0, 1) * 1.8 + (dist < 6 ? 2 : 0);
                    dx += (r.vx / v) * 0.8 + ((b.x - r.x) / (dist || 1)) * close; dz += (r.vz / v) * 0.8 + ((b.z - r.z) / (dist || 1)) * close;
                }
                // they keep by the way one is going, not off into the woods
                if (r && dist < 70) { const v = Math.hypot(r.vx, r.vz); if (v > 4) { const side = ((b.x - r.x) * r.vz - (b.z - r.z) * r.vx) / v, q = clamp((Math.abs(side) - 9) * 0.06, 0, 1.2) * Math.sign(side); dx -= (r.vz / v) * q; dz += (r.vx / v) * q; } }
                for (const o of all) if (o !== b && o.kind === 'ren' && o.group === b.group) { const ex = b.x - o.x, ez = b.z - o.z, d2 = ex * ex + ez * ez; if (d2 < 9 && d2 > 0) { const q = 0.9 / Math.sqrt(d2); dx += ex * q; dz += ez * q; } }
                // not into the town, nor over the mountain's edge
                if (b.z > 1880) dz -= 4; if (Math.abs(b.x) > 1100) dx -= Math.sign(b.x) * 4;
                if ((dist > REN.calm && b.t > 3) || b.t > REN.long) { b.mode = 'graze'; b.t = 0; b.homeX = b.x; b.homeZ = b.z; }
            }
        } else if (b.mode === 'sleep') { if (r && dist < BEAR.wake && r.down <= 0) { b.mode = 'roar'; b.t = 0; out.push({ type: 'wake', bear: b.group }); } }
        else if (b.mode === 'roar') { if (r) { dx = r.x - b.x; dz = r.z - b.z; } rate = 4; if (b.t > BEAR.roar) { b.mode = 'chase'; b.t = 0; } }
        else if (b.mode === 'chase') {
            // to where one will be, not where one is
            const ahead = Math.min(1.6, dist / 26); if (r) { dx = r.x + r.vx * ahead - b.x; dz = r.z + r.vz * ahead - b.z; }
            want = b.t > BEAR.wind ? BEAR.tired : r ? clamp(Math.hypot(r.vx, r.vz) + clamp((dist - BEAR.close) * 0.4, -1.5, 6), BEAR.fast, BEAR.sprint) : BEAR.fast; rate = 2.6;
            const over = !r || b.t > BEAR.stop || dist > BEAR.lost || b.z > 1960;
            if (r && dist < BEAR.reach && !r.air && r.down <= 0) { out.push({ type: 'caught', bear: b.group, who: near }); b.mode = 'rest'; b.t = 0; }
            else if (over) { if (r && r.down <= 0) out.push({ type: 'shaken', bear: b.group, who: near }); b.mode = 'rest'; b.t = 0; }
            else if (r && r.down > 0 && dist < 5) want = 0; // no fun with one who already lies there
        } else if (b.mode === 'rest') { if (b.t > BEAR.rest) { b.mode = 'home'; b.t = 0; } }
        else if (b.mode === 'home') { dx = b.homeX - b.x; dz = b.homeZ - b.z; want = 2.2; if (dx * dx + dz * dz < 9) { b.mode = 'sleep'; b.t = 0; } }
        if (want > 0) {
            // round what stands in the way
            const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
            for (const s of w.near(b.x + Math.sin(b.yaw) * 4, b.z + Math.cos(b.yaw) * 4)) { const ex = b.x - s.x, ez = b.z - s.z, d = Math.hypot(ex, ez) - s.r; if (d < 5 && d > 0) { const q = (1.1 * (5 - d)) / 5 / (d + s.r); dx += ex * q; dz += ez * q; } }
            const o = offKicker(w.rails, b.x + Math.sin(b.yaw) * 3, b.z + Math.cos(b.yaw) * 3, 9) ?? offKicker(w.rails, b.x, b.z, 6); if (o) { const q = 2.4 * clamp(1 - o.far / 9, 0.1, 1); dx += o.x * q; dz += o.z * q; }
        }
        if (want > 0 || b.mode === 'roar') turnTo(b, dx, dz, rate, dt);
        b.v += clamp(want - b.v, -12 * dt, 11 * dt);
        if (b.v > 0.01) {
            b.x += Math.sin(b.yaw) * b.v * dt; b.z += Math.cos(b.yaw) * b.v * dt;
            for (const s of w.near(b.x, b.z)) { const ex = b.x - s.x, ez = b.z - s.z, d = Math.hypot(ex, ez), q = s.r + 0.5; if (d < q && d > 0) { b.x = s.x + (ex / d) * q; b.z = s.z + (ez / d) * q; } }
            const o = offKicker(w.rails, b.x, b.z, 0); if (o) { b.x -= o.x * o.far; b.z -= o.z * o.far; }
            // a gallop's leap is longer than a step
            b.stride = (b.stride + (b.v * dt) / (b.kind === 'ren' ? 1.1 + 0.15 * b.v : 1.2 + 0.11 * b.v)) % 1;
        }
        b.y = heightAt(w.field.h, b.x, b.z);
    }
}
/** How many running reindeer one rides among. */
export const among = (all: readonly Beast[], r: Seen) => all.reduce((n, b) => n + (b.kind === 'ren' && b.v > 6 && Math.hypot(b.x - r.x, b.z - r.z) < 24 ? 1 : 0), 0);
/** The bear after `who`, and how far off it is (m); null when none is. */
export function hunter(all: readonly Beast[], r: Seen): { bear: Beast; dist: number } | null {
    let best: { bear: Beast; dist: number } | null = null;
    for (const b of all) if (b.kind === 'bear' && (b.mode === 'chase' || b.mode === 'roar')) { const d = Math.hypot(b.x - r.x, b.z - r.z); if (!best || d < best.dist) best = { bear: b, dist: d }; }
    return best;
}
