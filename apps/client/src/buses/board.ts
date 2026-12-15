// Getting on, riding and getting off a bus: the rules, pure (tested in board.test.ts). riding.ts
// runs them for the local player every physics tick; bodies.ts makes the bus solid.
// A bus's frame (models.ts): x to the right (the doors' side), y up from the road, -z forward.
import type { BusSpec, SeatPlan } from './seats.ts';

export type BusFrame = {
    x: number; y: number; z: number;   // the middle of the bus on the road
    yaw: number;                       // rotation.y: the front (-z) points along (-sin, -cos)
    slope: number;                     // rotation.x: up the hill
    v: number;                         // m/s
    standing: boolean;                 // stands at a stop
    stop: number;                      // which (stop index), else -1
    s: number;                         // metres along its trip's shape (its front door)
};

export const newFrame = (): BusFrame => ({ x: 0, y: 0, z: 0, yaw: 0, slope: 0, v: 0, standing: false, stop: -1, s: 0 });

/** A point in the bus's frame (x right, y up from the road, -z forward) -> world. */
export function toWorld(f: BusFrame, x: number, y: number, z: number, out: { x: number; y: number; z: number }) {
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw), cp = Math.cos(f.slope), sp = Math.sin(f.slope);
    // pitch about x first (YXZ: yaw of a pitched frame)
    const y1 = y * cp - z * sp, z1 = y * sp + z * cp;
    out.x = f.x + x * c + z1 * s; out.y = f.y + y1; out.z = f.z - x * s + z1 * c;
    return out;
}

/** A world point -> the bus's frame (the inverse of toWorld). */
export function toLocal(f: BusFrame, x: number, y: number, z: number, out: { x: number; y: number; z: number }) {
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw), cp = Math.cos(f.slope), sp = Math.sin(f.slope);
    const dx = x - f.x, dy = y - f.y, dz = z - f.z;
    const lx = dx * c - dz * s, z1 = dx * s + dz * c;
    out.x = lx; out.y = dy * cp + z1 * sp; out.z = -dy * sp + z1 * cp;
    return out;
}

type P3 = { x: number; y: number; z: number };

/** Within this of a door (m, out from the bus's side) a player standing outside may get on. */
export const DOOR_REACH = 2.6;
/** Within this of a seat (m) one may sit down on it. */
export const SEAT_REACH = 1.2;
/** Doors at least this open let people through. */
export const OPEN = 0.6;

/** Is a player's feet at `l` (bus frame) inside the bus? */
export function insideBus(p: SeatPlan, l: P3): boolean {
    return Math.abs(l.x) < p.wall + 0.05 && l.z > p.front - 0.1 && l.z < p.rear + 0.1 && l.y > p.floor - 0.35 && l.y < p.ceil;
}

/** The door a player outside at `l` stands at (index), or -1. */
export function doorNear(s: BusSpec, l: P3): number {
    const hx = s.width / 2;
    if (l.x < hx - 0.05 || l.x > hx + DOOR_REACH || Math.abs(l.y) > 1.2) return -1;
    let best = -1, d = Infinity;
    s.doors.forEach(([a, b], i) => {
        const m = Math.max(a - l.z, l.z - b, 0);
        if (m < 0.9 && m < d) { d = m; best = i; }
    });
    return best;
}

/** Where one who gets on through door `i` stands (bus frame): just inside it. */
export function boardSpot(s: BusSpec, p: SeatPlan, i: number): P3 {
    const [a, b] = s.doors[i]!;
    return { x: p.wall - 0.55, y: p.floor, z: (a + b) / 2 };
}

/** Where one who gets off through door `i` stands (bus frame, on the road's level): out on the kerb. */
export function alightSpot(s: BusSpec, i: number): P3 {
    const [a, b] = s.doors[i]!;
    return { x: s.width / 2 + 1.1, y: 0, z: (a + b) / 2 };
}

/** The door nearest a point inside. */
export function nearestDoor(s: BusSpec, l: P3): number {
    let best = 0, d = Infinity;
    s.doors.forEach(([a, b], i) => { const m = Math.abs(l.z - (a + b) / 2); if (m < d) { d = m; best = i; } });
    return best;
}

/** The free seat nearest `l`, within reach (index into the plan's seats), or -1. `taken`: who sits there already. */
export function seatNear(p: SeatPlan, l: P3, taken: ReadonlySet<number>): number {
    let best = -1, d = SEAT_REACH;
    p.seats.forEach((st, i) => {
        if (st.fold || taken.has(i) || Math.abs(l.y - st.y) > 0.7) return;
        const e = Math.hypot(l.x - st.x, l.z - (st.z + 0.25));
        if (e < d) { d = e; best = i; }
    });
    return best;
}

/** Where somebody sitting on seat `i` has their feet (bus frame); they face the way the seat does (forward). */
export function seatSpot(p: SeatPlan, i: number): P3 {
    const st = p.seats[i]!;
    return { x: st.x, y: st.y, z: st.z + 0.12 };
}

/** Where one who stands up from seat `i` stands: in the aisle beside it. */
export function standSpot(p: SeatPlan, i: number): P3 {
    const st = p.seats[i]!;
    if (st.z >= p.bench) return { x: st.x * 0.5, y: p.floor + p.podium, z: st.z - 0.45 };
    return { x: 0, y: p.floor, z: st.z + 0.2 };
}

export type Action = '' | 'on' | 'off' | 'stop';
/** What the seats' prompt (Z) does in a bus (seats/). */
export type SeatAction = '' | 'sit' | 'up';

/** What the player can do now. `can`: no game, flying, bicycle or jump in the way. */
export type Situation = {
    can: boolean;
    inside: boolean;          // in a bus
    atDoor: boolean;          // outside, at a door of a bus that stands with its doors open
    open: boolean;            // (inside) its doors are open
    stopAhead: boolean;       // (inside) it has a stop ahead in town
    asked: boolean;           // (inside) somebody pressed stop
    seated: boolean;
    nearSeat: boolean;
};

/** The prompt: what X does (`main`), and what Z does (`seat`: the seats' prompt, seats/). */
export function actions(s: Situation): { main: Action; seat: SeatAction } {
    if (!s.inside) return { main: s.can && s.atDoor ? 'on' : '', seat: '' };
    const seat: SeatAction = s.seated ? 'up' : s.nearSeat ? 'sit' : '';
    const main: Action = s.open ? 'off' : s.stopAhead && !s.asked ? 'stop' : '';
    return { main, seat };
}

/** Whether a solid bus stays solid this tick (riding.ts): the live bus it stays for, or null. `was`: the live bus it was
 *  made for; `now`: the one its key has now; `far`: its frame is beyond the solid buses' reach of the player. The bus
 *  the player rides stays wherever its plan puts it: a new live delay can move it on a few hundred metres at once, and
 *  the seat moves the rider only after it; and a bus made anew with the same model is the same bus. */
export function keepSolid<V extends { inside?: unknown; model: { spec: unknown } }>(was: V, now: V | undefined, riding: boolean, far: boolean): V | null {
    if (!now || !now.inside) return null;
    if (now !== was && !(riding && now.model.spec === was.model.spec)) return null;
    if (far && !riding) return null;
    return now;
}

/** Does the bus put the player off now? Doors open and stop pressed, or doors open where it goes no farther in town. */
export function putOff(open: boolean, asked: boolean, stopAhead: boolean): boolean {
    return open && (asked || !stopAhead);
}

/**
 * How far along the way from the player's head (`from`, bus frame, inside) to the camera (`to`) it
 * may go and stay inside the bus, 0..1: so the third-person camera never looks through a wall.
 */
export function camInside(p: SeatPlan, from: P3, to: P3, margin = 0.15): number {
    const lo = [-p.wall + margin, p.floor + 0.25, p.front + 0.3], hi = [p.wall - margin, p.ceil - margin, p.rear - margin];
    const a = [from.x, from.y, from.z], d = [to.x - from.x, to.y - from.y, to.z - from.z];
    let t = 1;
    for (let k = 0; k < 3; k++) {
        const s = Math.max(lo[k]!, Math.min(hi[k]!, a[k]!));
        if (d[k]! > 1e-9) t = Math.min(t, (hi[k]! - s) / d[k]!);
        else if (d[k]! < -1e-9) t = Math.min(t, (lo[k]! - s) / d[k]!);
    }
    return Math.max(0, Math.min(1, t));
}

/** Nearer than this to the head (m), the camera would see into the rider's own figure: it is hidden then. */
export const CAM_NEAR = 0.8;
/** `camInside`, and whether the camera then stands so near the head (`from`) that the rider's own figure must be hidden. */
export function camPull(p: SeatPlan, from: P3, to: P3): { k: number; near: boolean } {
    const k = camInside(p, from, to), len = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    return { k, near: k * len < CAM_NEAR };
}
