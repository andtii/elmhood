// The ball on a bangolf lane (pure, tested): a putt is worked out whole the moment it is hit, at
// 240 steps a second, against the hole's walls, posts, zones, tunnels, the cup and the things that
// move by the clock, so the client only plays the path back. The same hole, place, aim, speed and
// clock give the same path everywhere.
import type { Ferry, Hole, Mover, P2, Shape, Zone } from './course.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';

/** The ball's radius, the cup's, and how fast the putter can send it (m/s). */
export const BALL_R = 0.035, CUP_R = 0.07, V_MAX = 6.5, V_MIN = 0.25;
/** The walls' half thickness (m) and how high they stand over the lane. */
export const WALL_W = 0.04, WALL_H = 0.11;

const DT = 1 / 240;
/** Slowing (m/s²) on felt, sand, snow and ice. */
const FELT = 0.5, SAND = 2.6, SNOW = 1.7, ICE = 0.12;
/** A rolling ball on a slope: 5/7 of g along it. */
const G = 9.81 * (5 / 7);
/** How much speed a bounce keeps off a wall, a post, a moving thing. */
const WALL_E = 0.72, POST_E = 0.8, MOVER_E = 0.65;
/** Into the cup slower than this (m/s); right over the middle a little faster still drops. */
const DROP_V = 1.35, DROP_MID = 2.1;
/** It stops below this speed where the slope is gentler than this (m/s, m/s²). */
const STILL_V = 0.03, STILL_A = 0.35;
/** The longest a putt is followed (s); a sample of the path is kept every SAMPLE steps (60 a second). */
const LONGEST = 30, SAMPLE = 4;
/** In the air: what gravity is, how much of its fall a ball bounces back with, the slowest fall it bounces from (m/s). */
const FALL = 9.81, BOUNCE = 0.34, SOFT = 0.45;

/** `up`: how high it is over the ground (m), where it is in the air. */
export type Sample = { t: number; x: number; y: number; hidden: boolean; up?: number };
export type ShotEvent = { t: number; k: 'wall' | 'post' | 'mover' | 'land' | 'splash' | 'tunnel' | 'back' | 'lip' | 'cup' | 'note'; i: number; v: number; x: number; y: number };
export type Shot = {
    path: Sample[];
    events: ShotEvent[];
    /** where it came to rest (or the cup, or where it went into the water) */
    x: number; y: number;
    holed: boolean;
    water: boolean;
    /** seconds from the hit to the end */
    time: number;
};

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const inBox = (b: [number, number, number, number], x: number, y: number) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
const inZone = (z: Zone, x: number, y: number) => {
    if ('box' in z && z.box) return inBox(z.box, x, y);
    if ('c' in z && z.c) { const dx = x - z.c[0], dy = y - z.c[1]; return dx * dx + dy * dy <= z.c[2] * z.c[2]; }
    return false;
};

const ease = (k: number) => { k = clamp(k, 0, 1); return k * k * k * (k * (6 * k - 15) + 10); };

/** What a lane's land adds to its height at (x, y). */
function landOf(land: Shape[], x: number, y: number): number {
    let s = 0;
    for (const z of land) {
        if (z.k === 'ledge') { if (y > z.y) s -= z.h; }
        else if (z.k === 'trough') { const d = (x - z.x) / z.w; s += z.h * Math.min(1.5, d * d) * ease((y - z.y0) / 0.6) * ease((z.y1 - y) / 0.6); }
        else {
            const dx = z.to[0] - z.from[0], dy = z.to[1] - z.from[1], k = ((x - z.from[0]) * dx + (y - z.from[1]) * dy) / (dx * dx + dy * dy);
            if (z.k === 'rise') s += z.h * ease(k);
            else if (k > 0 && k < 1) { const b = Math.sin(Math.PI * k); s += z.h * b * b; }
        }
    }
    return s;
}

/** The lane's height (m) over its floor at (x, y): ramps, hills and the lie of its land. */
export function heightOf(h: Hole, x: number, y: number): number {
    let s = 0;
    for (const z of h.zones ?? []) {
        if (z.k === 'ramp') {
            const [x0, y0, x1, y1] = z.box;
            if (z.along === 'y') { if (x >= x0 && x <= x1) s += z.rise * clamp((y - y0) / (y1 - y0), 0, 1); }
            else if (y >= y0 && y <= y1) s += z.rise * clamp((x - x0) / (x1 - x0), 0, 1);
        } else if (z.k === 'hill') {
            const dx = x - z.c[0], dy = y - z.c[1], q = (dx * dx + dy * dy) / (z.c[2] * z.c[2]);
            if (q < 1) s += z.h * (1 - q) * (1 - q);
        }
    }
    return h.land ? s + landOf(h.land, x, y) : s;
}

/** Whether a ferry lies in its place at time t. */
export const docked = (f: Ferry, t: number) => (((t % f.period) + f.period) % f.period) < f.on;
/** What the floor is at (x, y): the first zone there that isn't a shape of the floor; at time t, water under a ferry isn't water. */
export function surfaceAt(h: Hole, x: number, y: number, t?: number): 'felt' | 'sand' | 'snow' | 'ice' | 'water' | 'boost' {
    for (const z of h.zones ?? []) if (z.k !== 'ramp' && z.k !== 'hill' && z.k !== 'sway' && inZone(z, x, y)) { if (z.k === 'water' && z.ferry && t !== undefined && docked(z.ferry, t)) continue; return z.k; }
    return 'felt';
}

/** A moving thing's capsule at time t: its two ends, or null while it isn't there. */
export function moverAt(m: Mover, t: number, out: number[] = [0, 0, 0, 0]): number[] | null {
    const ph = ((((t + (m.phase ?? 0)) % m.period) + m.period) % m.period);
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
    } else {
        a += (2 * Math.PI * ph) / m.period;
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

export const onLane = (h: Hole, x: number, y: number) => h.rings.some((r) => inRing(r, x, y));

/** Every wall as segments [x0, y0, x1, y1]: the rings closed, the inner walls open. */
export function segmentsOf(h: Hole): number[][] {
    const out: number[][] = [];
    for (const r of h.rings) for (let i = 0; i < r.length; i++) { const a = r[i]!, b = r[(i + 1) % r.length]!; out.push([a[0], a[1], b[0], b[1]]); }
    for (const w of h.walls ?? []) for (let i = 0; i + 1 < w.length; i++) out.push([w[i]![0], w[i]![1], w[i + 1]![0], w[i + 1]![1]]);
    return out;
}

const segs = new WeakMap<Hole, number[][]>();
const wallsOf = (h: Hole) => { let s = segs.get(h); if (!s) { s = segmentsOf(h); segs.set(h, s); } return s; };

/** Closest point on segment (ax, ay)-(bx, by) to (px, py): writes it to q, returns the parameter. */
function closest(ax: number, ay: number, bx: number, by: number, px: number, py: number, q: number[]) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const s = l2 > 0 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
    q[0] = ax + dx * s; q[1] = ay + dy * s;
    return s;
}

/** Which way a tunnel's ball comes out now, at time t. */
export function exitOf(tn: { to: { b: P2; dir: number }[]; every?: number }, t: number) {
    const n = tn.to.length, k = n > 1 ? Math.floor(t / (tn.every ?? 5)) % n : 0;
    return tn.to[(k + n) % n]!;
}

/**
 * Hits the ball from (x, y) along `aim` (radians from +y towards +x) at `v` m/s, the moving
 * things at clock `t0` (seconds) when it leaves the putter.
 */
export function shoot(h: Hole, x: number, y: number, aim: number, v: number, t0: number): Shot {
    v = clamp(v, 0, V_MAX);
    let vx = Math.sin(aim) * v, vy = Math.cos(aim) * v, t = t0;
    const walls = wallsOf(h), q = [0, 0], q2 = [0, 0];
    const path: Sample[] = [{ t: 0, x, y, hidden: false }], events: ShotEvent[] = [];
    const ev = (k: ShotEvent['k'], i: number, s: number) => { if (events.length < 400) events.push({ t: t - t0, k, i, v: s, x, y }); };
    let hidden = -1, inMouth = -1, cool = 0, lipped = false, step = 0;
    let out = { b: [0, 0] as P2, dir: 0 }, outV = 0;
    // on a lane with land: the ball's own height, how fast it rises, and whether the ground carries it
    const land = h.land, ledges = land?.filter((z) => z.k === 'ledge') ?? [];
    let z = land ? heightOf(h, x, y) : 0, vz = 0, air = false;
    const keep = (hid: boolean) => { const s: Sample = { t: t - t0, x, y, hidden: hid }; if (air) s.up = z - heightOf(h, x, y); path.push(s); };
    const end = (holed: boolean, water: boolean): Shot => { path.push({ t: t - t0, x, y, hidden: false }); return { path, events, x, y, holed, water, time: t - t0 }; };

    while (t - t0 < LONGEST) {
        t += DT; step++;
        if (hidden >= 0) {
            // in a tunnel or round a loop: out at the far end once the time is up
            if (t >= hidden) {
                hidden = -1; x = out.b[0]; y = out.b[1];
                vx = Math.sin(out.dir) * outV; vy = Math.cos(out.dir) * outV; cool = 0.25;
                if (land) { z = heightOf(h, x, y); vz = 0; air = false; }
            }
            if (step % SAMPLE === 0) path.push({ t: t - t0, x, y, hidden: hidden >= 0 });
            continue;
        }
        // the floor: slope, conveyors, how it slows (nothing of it reaches a ball in the air)
        const surf = air ? 'felt' : surfaceAt(h, x, y, t);
        if (!air) {
            // beside a ledge the slope is the one of the ground it lies on, not the drop's
            const e = 0.004, near = ledges.find((l) => Math.abs(y - l.y) <= e), y0 = near ? (y > near.y ? near.y + 2 * e : near.y - 2 * e) : y;
            const gx = (heightOf(h, x + e, y0) - heightOf(h, x - e, y0)) / (2 * e), gy = (heightOf(h, x, y0 + e) - heightOf(h, x, y0 - e)) / (2 * e);
            let ax = -G * gx, ay = -G * gy;
            if (surf === 'boost') for (const z of h.zones ?? []) if (z.k === 'boost' && inBox(z.box, x, y)) { ax += z.ax; ay += z.ay; }
            for (const z of h.zones ?? []) {
                if (z.k === 'sway' && inBox(z.box, x, y)) ax += z.a * Math.sin((2 * Math.PI * (t + (z.phase ?? 0))) / z.period);
                else if (z.k === 'water' && z.ferry && surf !== 'water' && inZone(z, x, y)) ay += z.ferry.ay;
            }
            const slope = Math.hypot(ax, ay);
            vx += ax * DT; vy += ay * DT;
            let sp = Math.hypot(vx, vy);
            const fr = surf === 'sand' ? SAND : surf === 'snow' ? SNOW : surf === 'ice' ? ICE : FELT;
            // (out of doors: wherever the ground holds it, or it would stand there unheard till LONGEST)
            if (sp < STILL_V && slope < (land ? Math.max(STILL_A, fr) : Math.max(STILL_A, fr * 0.8))) return end(false, false);
            const ns = Math.max(0, sp - fr * DT);
            if (sp > 0) { vx *= ns / sp; vy *= ns / sp; sp = ns; }
        }
        const from = y;
        x += vx * DT; y += vy * DT;
        // a ledge from below is a wall
        for (const l of ledges) if (from > l.y && y - BALL_R < l.y && vy < 0 && z < heightOf(h, x, l.y - 1e-6) - BALL_R * 0.5) { y = l.y + BALL_R; if (-vy > 0.25) ev('wall', -1, -vy); vy *= -WALL_E; }

        // walls
        const reach = BALL_R + WALL_W;
        for (let i = 0; i < walls.length; i++) {
            const w = walls[i]!;
            closest(w[0]!, w[1]!, w[2]!, w[3]!, x, y, q);
            const dx = x - q[0]!, dy = y - q[1]!, d2 = dx * dx + dy * dy;
            if (d2 >= reach * reach) continue;
            const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d;
            x = q[0]! + nx * reach; y = q[1]! + ny * reach;
            const vn = vx * nx + vy * ny;
            if (vn < 0) { vx -= (1 + WALL_E) * vn * nx; vy -= (1 + WALL_E) * vn * ny; vx *= 0.98; vy *= 0.98; if (-vn > 0.25) ev('wall', i, -vn); }
        }
        // posts
        const posts = h.posts ?? [];
        for (let i = 0; i < posts.length; i++) {
            const [px, py, pr] = posts[i]!, dx = x - px, dy = y - py, r = pr + BALL_R, d2 = dx * dx + dy * dy;
            if (d2 >= r * r) continue;
            const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d;
            x = px + nx * r; y = py + ny * r;
            const vn = vx * nx + vy * ny;
            if (vn < 0) { vx -= (1 + POST_E) * vn * nx; vy -= (1 + POST_E) * vn * ny; if (-vn > 0.2) ev(h.notes ? 'note' : 'post', i, -vn); }
        }
        // things that move: bounce off them as they move
        const movers = h.movers ?? [];
        for (let i = 0; i < movers.length; i++) {
            const m = movers[i]!, now = capsules(m, t);
            for (let k = 0; k < now.length; k++) {
                const c = now[k]!, s = closest(c[0]!, c[1]!, c[2]!, c[3]!, x, y, q);
                const dx = x - q[0]!, dy = y - q[1]!, r = m.r + BALL_R, d2 = dx * dx + dy * dy;
                if (d2 >= r * r) continue;
                const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d;
                // the point it was hit at, a step later: how fast that bit of it moves
                const nxt = capsules(m, t + DT)[k];
                let mx = 0, my = 0;
                if (nxt) { q2[0] = nxt[0]! + (nxt[2]! - nxt[0]!) * s; q2[1] = nxt[1]! + (nxt[3]! - nxt[1]!) * s; mx = (q2[0] - q[0]!) / DT; my = (q2[1] - q[1]!) / DT; }
                x = q[0]! + nx * r; y = q[1]! + ny * r;
                const rx = vx - mx, ry = vy - my, vn = rx * nx + ry * ny;
                if (vn < 0) { vx = mx + rx - (1 + MOVER_E) * vn * nx; vy = my + ry - (1 + MOVER_E) * vn * ny; if (-vn > 0.15) ev('mover', i, -vn); }
                const cap = V_MAX * 1.1, s2 = Math.hypot(vx, vy);
                if (s2 > cap) { vx *= cap / s2; vy *= cap / s2; }
            }
        }
        // up and down: carried by the ground, or falling towards it
        if (land) {
            const g = heightOf(h, x, y);
            vz -= FALL * DT;
            const free = z + vz * DT;
            if (free > g + 1e-4) { z = free; air = true; }
            else {
                const lift = (g - z) / DT, hit = air ? -vz : 0;
                if (air && hit > SOFT) { ev('land', 0, hit); z = g; vz = hit * BOUNCE; air = true; }
                else { vz = air ? 0 : lift; air = false; z = g; }
            }
            if (air && z - g > BALL_R) { inMouth = -1; if (step % SAMPLE === 0) keep(false); if (!onLane(h, x, y)) { ev('splash', 1, 0); return end(false, true); } continue; }
        }
        // tunnels and loops
        cool -= DT;
        const tunnels = h.tunnels ?? [];
        let mouth = -1;
        for (let i = 0; i < tunnels.length; i++) { const tn = tunnels[i]!, dx = x - tn.a[0], dy = y - tn.a[1]; if (dx * dx + dy * dy < tn.ar * tn.ar) { mouth = i; break; } }
        if (mouth >= 0 && mouth !== inMouth && cool <= 0) {
            const tn = tunnels[mouth]!, s = Math.hypot(vx, vy);
            if (tn.need && s < tn.need) {
                // not fast enough up the loop or the ramp: it rolls back out
                vx = -vx * 0.45; vy = -vy * 0.45; cool = 0.3;
                ev('back', mouth, s);
            } else {
                out = exitOf(tn, t);
                outV = Math.max(0.6, s * (tn.keep ?? 0.85));
                const far = Math.hypot(out.b[0] - tn.a[0], out.b[1] - tn.a[1]);
                hidden = t + clamp(far / Math.max(1.2, s), 0.35, 1.6);
                ev('tunnel', mouth, s);
                x = tn.a[0]; y = tn.a[1];
            }
        }
        inMouth = mouth;
        if (hidden >= 0) { if (step % SAMPLE === 0) path.push({ t: t - t0, x, y, hidden: true }); continue; }
        // the cup
        const cx = x - h.cup[0], cy = y - h.cup[1], cd = Math.hypot(cx, cy);
        if (cd < CUP_R) {
            const s = Math.hypot(vx, vy);
            if (s < DROP_V || (cd < CUP_R * 0.45 && s < DROP_MID)) { ev('cup', 0, s); x = h.cup[0]; y = h.cup[1]; return end(true, false); }
            if (!lipped) {
                // round the lip and on: turned a little away from the side it caught, slower
                lipped = true;
                const side = cx * vy - cy * vx >= 0 ? 1 : -1, a = 0.35 * side * (1 - cd / CUP_R), c = Math.cos(a), sn = Math.sin(a);
                const nvx = (vx * c - vy * sn) * 0.75, nvy = (vx * sn + vy * c) * 0.75;
                vx = nvx; vy = nvy;
                ev('lip', 0, s);
            }
        } else lipped = false;
        // water, or off the lane altogether (it never should be)
        if (surf === 'water' || surfaceAt(h, x, y, t) === 'water') { ev('splash', 0, Math.hypot(vx, vy)); return end(false, true); }
        if (!onLane(h, x, y)) { ev('splash', 1, 0); return end(false, true); }
        if (step % SAMPLE === 0) keep(false);
    }
    return end(false, false);
}

/** Where the ball is along a shot's path `dt` seconds after the hit. */
export function pathAt(s: Shot, dt: number): Sample {
    const p = s.path;
    if (dt <= 0) return p[0]!;
    if (dt >= s.time) return p[p.length - 1]!;
    let lo = 0, hi = p.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (p[mid]!.t <= dt) lo = mid; else hi = mid; }
    const a = p[lo]!, b = p[hi]!, k = b.t > a.t ? (dt - a.t) / (b.t - a.t) : 0;
    if (a.hidden || b.hidden) return { t: dt, x: a.x, y: a.y, hidden: true };
    const at: Sample = { t: dt, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, hidden: false };
    if (a.up || b.up) at.up = (a.up ?? 0) + ((b.up ?? 0) - (a.up ?? 0)) * k;
    return at;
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
