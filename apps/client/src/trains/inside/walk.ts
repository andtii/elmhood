// Walking about in a train, in the car's own frame: the car stands still there however fast the train
// goes, so nothing is ever run over or fallen through. Somebody is a circle on the floor; seats,
// tables, screens and walls are boxes; an open door leads out, a gangway into the next car. And who
// sits where: the nearest seat, how one sits in it, where one stands up. Pure (walk.test.ts).
import { wrapAngle } from '@elmhood/protocol';
import type { Aboard } from '@elmhood/protocol';
import { beside, type Place } from '../../player/beside.ts';
import type { CarType } from '../models.ts';
import { INSIDES } from './rooms.ts';
import { floorAt, seatBox, yawOf, type Inside } from './plan.ts';

/** Half the width of somebody walking (m): narrower than outside, so that two seats' aisle is room enough. */
export const BODY = 0.2;
/** A seat within this of one is offered (m). */
export const SIT = 1.15;

/** What this needs of a train's cars (consist.ts). */
export type Coach = { type: CarType; len: number; flip: boolean };
/** Where one is: the car, the place in its frame, the seat or -1. */
export type Spot = { car: number; x: number; y: number; z: number; yaw: number; seat: number };
/** Which doors are open, on the car's right (+z) and left. */
export type Open = { right: boolean; left: boolean };

export const insideOf = (cars: readonly Coach[], car: number): Inside | null => (cars[car] && INSIDES[cars[car]!.type]?.plan) ?? null;

type Rect = [number, number, number, number];
const rects = new WeakMap<Inside, Rect[]>();
/** What one can't walk through. */
function solid(p: Inside): Rect[] {
    let r = rects.get(p);
    if (!r) rects.set(p, (r = [...p.seats.filter((s) => !s.folds).map(seatBox), ...p.seats.filter((s) => s.folds).map((s): Rect => { const b = seatBox(s); return s.z < 0 ? [b[0], b[1], b[2], b[2] + 0.24] : [b[0], b[1], b[3] - 0.24, b[3]]; }), ...p.boxes.map((b): Rect => [b.x0, b.x1, b.z0, b.z1])]));
    return r;
}

const open = (o: Open, z: number) => (z > 0 ? o.right : o.left);
/** The doorway whose opening x is in, or -1. */
const doorAt = (p: Inside, x: number, by = 0) => p.doors.findIndex((d) => Math.abs(x - d.x) < d.w / 2 - by);

/** Pushes a body out of what is solid. `o`: the doors one can go out of. */
function clear(p: Inside, at: { x: number; z: number }, o: Open) {
    for (let k = 0; k < 4; k++) {
        let moved = false;
        for (const r of solid(p)) {
            const nx = Math.max(r[0], Math.min(at.x, r[1])), nz = Math.max(r[2], Math.min(at.z, r[3])), dx = at.x - nx, dz = at.z - nz, d = Math.hypot(dx, dz);
            if (d >= BODY - 1e-6) continue;
            moved = true;
            if (d > 1e-6) { at.x = nx + (dx / d) * BODY; at.z = nz + (dz / d) * BODY; continue; }
            // in the middle of it: out the nearest way
            const way = [at.x - r[0], r[1] - at.x, at.z - r[2], r[3] - at.z], m = way.indexOf(Math.min(...way));
            if (m === 0) at.x = r[0] - BODY; else if (m === 1) at.x = r[1] + BODY; else if (m === 2) at.z = r[2] - BODY; else at.z = r[3] + BODY;
        }
        // the walls, but for an open door
        const wall = p.half - BODY, out = Math.abs(at.z) > wall && doorAt(p, at.x, BODY) >= 0 && open(o, at.z);
        if (Math.abs(at.z) > wall && !out) at.z = Math.sign(at.z) * wall;
        // the ends, but for the way into the next car
        for (const [e, has, dir] of [[p.x1, p.ends.front, 1], [p.x0, p.ends.rear, -1]] as const) {
            const over = (at.x - e) * dir;
            if (over > -BODY && !(has && Math.abs(at.z) < p.gangway)) at.x = e - dir * BODY;
            else if (has && over > 0) at.z = Math.max(-p.gangway + BODY, Math.min(p.gangway - BODY, at.z));
        }
        if (!moved) return;
    }
}

/** The car beyond an end of car `i` (dir 1: its front) that one can walk into, and which of its ends faces ours; null: none. */
export function next(cars: readonly Coach[], i: number, dir: 1 | -1): { car: number; end: 1 | -1 } | null {
    const a = cars[i], p = insideOf(cars, i);
    if (!a || !p || !(dir > 0 ? p.ends.front : p.ends.rear)) return null;
    const j = i + (dir > 0 === !a.flip ? -1 : 1), q = insideOf(cars, j);
    if (!q) return null;
    // the one ahead turns its rear to us, unless it runs backwards
    const end = (j < i) === !cars[j]!.flip ? -1 : 1;
    return (end > 0 ? q.ends.front : q.ends.rear) ? { car: j, end } : null;
}

export type Step = { spot: Spot; /** gone out of this door, on the car's right or left */ out: { door: number; side: 1 | -1 } | null };
/** One step of (dx, dz) metres in the car's frame. */
export function walk(cars: readonly Coach[], s: Spot, dx: number, dz: number, o: Open): Step {
    let car = s.car, x = s.x, z = s.z, yaw = s.yaw, p = insideOf(cars, car);
    if (!p) return { spot: s, out: null };
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.08));
    let sx = dx / n, sz = dz / n;
    for (let i = 0; i < n; i++) {
        const at = { x: x + sx, z: z + sz };
        clear(p, at, o);
        const over = Math.abs(at.x) - cars[car]!.len / 2;
        if (over > 0) {
            const dir = at.x > 0 ? 1 : -1, to = next(cars, car, dir);
            if (!to) at.x = dir * (cars[car]!.len / 2 - 0.01);
            else {
                // the same place, seen from the next car: turned half round when it runs the other way
                const turned = cars[car]!.flip !== cars[to.car]!.flip;
                at.x = to.end * (cars[to.car]!.len / 2 - over);
                if (turned) { at.z = -at.z; sx = -sx; sz = -sz; yaw += Math.PI; o = { right: o.left, left: o.right }; }
                car = to.car; p = insideOf(cars, car)!;
            }
        }
        x = at.x; z = at.z;
        const d = doorAt(p, x);
        if (Math.abs(z) > p.half + 0.12 && d >= 0) return { spot: { car, x, y: p.doors[d]!.sill, z, yaw, seat: -1 }, out: { door: d, side: z > 0 ? 1 : -1 } };
    }
    return { spot: { car, x, y: floorAt(p, x, z), z, yaw, seat: -1 }, out: null };
}

/** Which way one makes room there: along the car, to its middle, not into the view of whoever looks in. */
export const along = (at: Place): Place => ({ x: at.x > 0 ? at.x - 1 : at.x + 1, z: at.z });
/** Through a door: where one stands just within it, looking in; beside the `others` who stand there. */
export function enter(cars: readonly Coach[], car: number, door: number, side: 1 | -1, others: readonly Place[] = []): Spot | null {
    const p = insideOf(cars, car), d = p?.doors[door];
    if (!p || !d) return null;
    const at = { x: d.x, z: side * (p.half - BODY - 0.1) }, { x, z } = beside(at, along(at), others, (q) => free(p, q));
    return { car, x, y: floorAt(p, x, z), z, yaw: side > 0 ? -Math.PI / 2 : Math.PI / 2, seat: -1 };
}

/** The free seat nearest to somebody standing, within reach; -1: none. */
export function seatNear(p: Inside, at: { x: number; z: number }, taken: (seat: number) => boolean): number {
    let best = -1, d = SIT;
    p.seats.forEach((s, i) => {
        // (across the aisle is as near, so the one on the side one stands at)
        const q = Math.hypot(s.x - at.x, s.z - at.z) + (s.z * at.z < -0.02 ? 0.15 : 0);
        if (q < d && !taken(i)) { d = q; best = i; }
    });
    return best;
}

/** Sitting in a seat. */
export function sit(p: Inside, car: number, seat: number): Spot | null {
    const s = p.seats[seat];
    return s ? { car, x: s.x, y: s.y, z: s.z, yaw: yawOf(s.face), seat } : null;
}

/** After the server said that somebody else was first on our seat, none is offered for this long (s): its answers to what we sent before we stood up are still on their way. */
export const REFUSED = 0.5;
/** One tick of that. `said`: the server refused our seat since the last tick; `wait`: what is left of the time. `up`: stand up, at the first word of it. */
export function refusal(said: boolean, seat: number, wait: number, dt: number): { up: boolean; wait: number } {
    return said && seat >= 0 ? { up: true, wait: REFUSED } : { up: false, wait: Math.max(0, wait - dt) };
}

/** Up from a seat: the nearest free place in the aisle. */
export function stand(p: Inside, at: Spot): Spot {
    let best: { x: number; z: number } | null = null, d = Infinity;
    for (let i = -12; i <= 12; i++) for (let j = -4; j <= 4; j++) {
        const q = { x: at.x + i * 0.1, z: j * 0.08 }, e = Math.hypot(q.x - at.x, q.z - at.z);
        if (e < d && q.x > p.x0 + BODY && q.x < p.x1 - BODY && free(p, q)) { d = e; best = q; }
    }
    const q = best ?? { x: p.doors[0]!.x, z: 0 };
    return { ...at, ...q, y: floorAt(p, q.x, q.z), seat: -1 };
}
/** Is there room for somebody standing here? */
export function free(p: Inside, at: { x: number; z: number }): boolean {
    return Math.abs(at.z) <= p.half - BODY && !solid(p).some((r) => Math.hypot(Math.max(r[0] - at.x, 0, at.x - r[1]), Math.max(r[2] - at.z, 0, at.z - r[3])) < BODY - 1e-6);
}

/**
 * The same spot in the train as it is now: the board may have changed, and the train with it. A car
 * that isn't there any more, or is of another kind: standing by the first door of the nearest car
 * with an inside. Null: the train has none.
 */
export function keep(cars: readonly Coach[], s: Spot, type: CarType): Spot | null {
    if (cars[s.car]?.type === type) return s;
    for (let k = 0; k < cars.length; k++) {
        const c = Math.max(0, Math.min(s.car, cars.length - 1)) - k, p = insideOf(cars, c) ? c : insideOf(cars, c + 2 * k) ? c + 2 * k : -1;
        if (p < 0) continue;
        const q = insideOf(cars, p)!, x = q.doors[0]!.x;
        return { car: p, x, y: floorAt(q, x, 0), z: 0, yaw: s.yaw, seat: -1 };
    }
    return null;
}

/**
 * Where to draw somebody whose state says they are in a train: null when we can't tell (a train with
 * fewer cars than that, a car without an inside, a place or a seat it hasn't), and then they are
 * treated as any rider is (RemotePlayers.tsx).
 */
export function placeOf(cars: readonly Coach[], a: Aboard): Spot | null {
    const p = insideOf(cars, a.c), len = cars[a.c]?.len ?? 0;
    if (!p || !(Math.abs(a.x) <= len / 2 + 0.3) || !(Math.abs(a.z) <= p.half + 0.4) || !Number.isFinite(a.yaw)) return null;
    if (a.s !== undefined) return sit(p, a.c, a.s);
    return { car: a.c, x: a.x, y: floorAt(p, a.x, a.z), z: a.z, yaw: a.yaw, seat: -1 };
}

/** Between two places of one train, u of the way from a to b: in another car, or down on a seat, at once. */
export function between(a: Spot, b: Spot, u: number): Spot {
    if (a.car !== b.car || a.seat !== b.seat) return b;
    const k = Math.max(0, Math.min(1, u)), turn = wrapAngle(b.yaw - a.yaw);
    return { ...b, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, yaw: a.yaw + turn * k };
}
