// Getting on, riding and getting off a bus: the rules, pure (tested in board.test.ts). riding.ts
// runs them for the local player every physics tick; bodies.ts makes the bus solid. What any vehicle one rides in
// shares (its frame, inside or not, the nearest seat, the camera) is vehicles/cabin.ts's.
// A bus's frame (models.ts): x to the right (the doors' side), y up from the road, -z forward.
import type { CabinFrame, P3 } from '../vehicles/cabin.ts';
import type { SeatAction } from '../vehicles/rider.ts';
import type { Action } from '../vehicles/ui.ts';
import type { BusSpec, SeatPlan } from './seats.ts';

/** Its middle on the road (vehicles/cabin.ts), and how it goes. */
export type BusFrame = CabinFrame & {
    v: number;                         // m/s
    standing: boolean;                 // stands at a stop
    stop: number;                      // which (stop index), else -1
    s: number;                         // metres along its trip's shape (its front door)
};

export const newFrame = (): BusFrame => ({ x: 0, y: 0, z: 0, yaw: 0, slope: 0, v: 0, standing: false, stop: -1, s: 0 });

/** Within this of a door (m, out from the bus's side) a player standing outside may get on. */
export const DOOR_REACH = 2.6;
/** Doors at least this open let people through. */
export const OPEN = 0.6;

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

/** Can one stand at (x, z), its frame: on the low floor behind the cab, not where a seat is? */
export function standsIn(s: BusSpec, p: SeatPlan, { x, z }: { x: number; z: number }): boolean {
    const [a, b] = s.doors[0]!;
    return Math.abs(x) <= p.wall - 0.45 && z >= Math.min((a + b) / 2, a) && z <= Math.min(p.bench, p.rear) - 0.4
        && !p.seats.some((q) => !q.fold && Math.abs(q.x - x) < 0.4 && z > q.z - 0.2 && z < q.z + 0.6);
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
