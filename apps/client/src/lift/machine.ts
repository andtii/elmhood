// What a lift does (pure): it rests at its last stop with the doors shut; walking up to a landing
// door calls it there and the doors open; standing in the car a moment shuts them and takes you to
// the other end; at the end they open, and shut again once nobody is in the car or the doorway.
// Shutting doors reopen for someone in the doorway, like a real lift's sensor. Each client runs
// its own lifts for its own player (nothing is sent): a car another player rides follows them.
import { calling, inCar, inDoorway } from './geom.ts';
import type { Lift } from './types.ts';

/** Top speed (m/s) and the acceleration and braking (m/s²). */
export const SPEED = 1, ACC = 0.6;
/** How long the doors take to open and to shut (s). */
export const OPEN_TIME = 1.5, CLOSE_TIME = 2;
/** Standing in the car this long (out of the doorway) sends it off (s). */
export const BOARD = 1.5;
/** Doors stand open this long once nobody is about (s). */
export const DWELL = 4;
/** Staying in the car after it arrived: it goes back after this long (s). */
export const RIDE_AGAIN = 5;
/** A car another player rides follows their feet at most this fast (m/s). */
export const FOLLOW = 1.4;

export type Phase = 'idle' | 'opening' | 'open' | 'closing' | 'moving' | 'remote';

export type LiftState = {
    /** the car's floor (world y) and its vertical speed (m/s) */
    y: number;
    v: number;
    /** the stop it stands at (or last stood at, while moving) */
    stop: number;
    /** where it goes once the doors are shut, or while moving; -1: nowhere */
    target: number;
    /** how open the doors at `stop` are: car and landing doors together, 0 shut .. 1 open */
    doors: number;
    phase: Phase;
    /** seconds the doors have stood open with nobody in the car, the doorway or in front */
    idle: number;
    /** seconds the player has stood in the car out of the doorway (negative: just arrived) */
    inside: number;
    /** the stop where the player got in, -1 */
    boarded: number;
    /** true on the tick the car arrives at a stop (the chime) */
    arrived: boolean;
};

export type Feet = { x: number; y: number; z: number };
/** `player`: the local player's feet (null: not near); `remote`: feet height of another player in
 *  the shaft's footprint, or null. */
export type LiftInput = { player: Feet | null; remote: number | null };

export function newLift(l: Lift): LiftState {
    return { y: l.stops[0]!.y, v: 0, stop: 0, target: -1, doors: 0, phase: 'idle', idle: 0, inside: 0, boarded: -1, arrived: false };
}

/** Where a ride from `from` goes: the farthest stop away from where you got in. */
export function destination(l: Lift, from: number): number {
    const top = l.stops.length - 1;
    return from >= top ? 0 : top;
}

/** The stop nearest height `y`. */
export function nearestStop(l: Lift, y: number): number {
    let best = 0;
    l.stops.forEach((s, i) => { if (Math.abs(s.y - y) < Math.abs(l.stops[best]!.y - y)) best = i; });
    return best;
}

/** One step of `dt` seconds. Mutates and returns `s`. */
export function stepLift(l: Lift, s: LiftState, inp: LiftInput, dt: number): LiftState {
    s.arrived = false;
    if (s.phase === 'moving') { move(l, s, dt); return s; }

    const p = inp.player, here = l.stops[s.stop]!;
    const carIn = !!p && inCar(l, s.y, p.x, p.y, p.z);
    const doorway = !!p && s.phase !== 'remote' && inDoorway(l, here.side, here.y, p.x, p.y, p.z);
    let call = -1;
    if (p && !carIn) for (let k = 0; k < l.stops.length; k++) if (calling(l, k, p.x, p.y, p.z)) { call = k; break; }
    const involved = carIn || doorway || call >= 0;

    // another player rides it, and we have nothing to do with it: the car follows them
    if (!involved && inp.remote != null) {
        s.phase = 'remote';
        const lo = l.stops[0]!.y, hi = l.stops[l.stops.length - 1]!.y;
        const want = Math.min(hi, Math.max(lo, inp.remote));
        s.y += Math.max(-FOLLOW * dt, Math.min(FOLLOW * dt, want - s.y));
        s.v = 0;
        s.stop = nearestStop(l, s.y);
        const at = Math.abs(l.stops[s.stop]!.y - s.y) < 0.03;
        s.doors = at ? Math.min(1, s.doors + dt / OPEN_TIME) : Math.max(0, s.doors - dt / 0.6);
        return s;
    }
    if (s.phase === 'remote') {
        // back to our own: from wherever the other player left it
        s.stop = nearestStop(l, s.y);
        if (Math.abs(l.stops[s.stop]!.y - s.y) > 0.01) {
            s.doors = 0; s.v = 0;
            s.target = call >= 0 ? call : s.stop;
            s.phase = 'moving';
            return s;
        }
        s.y = l.stops[s.stop]!.y;
        s.phase = s.doors > 0 ? 'open' : 'idle';
    }

    // what is wanted of the doors here
    let open: boolean;
    if (carIn) {
        if (s.boarded < 0) s.boarded = s.stop;
        if (!doorway) s.inside += dt;
        else if (s.inside > 0) s.inside = 0;
        if (s.inside >= BOARD) { s.target = destination(l, s.boarded); open = false; }
        else open = true;
        s.idle = 0;
    } else {
        s.inside = 0;
        s.boarded = -1;
        if (call === s.stop || doorway) { open = true; s.target = -1; s.idle = 0; }
        else if (call >= 0) { open = false; s.target = call; }
        else {
            s.idle += dt;
            open = s.doors > 0 && s.idle < DWELL;
            if (s.target >= 0 && s.target === s.stop) s.target = -1;
        }
    }
    // the sensor: shutting doors never meet somebody in the doorway
    if (!open && doorway) open = true;

    if (open) {
        s.doors = Math.min(1, s.doors + dt / OPEN_TIME);
        s.phase = s.doors >= 1 ? 'open' : 'opening';
    } else if (s.doors > 0) {
        s.doors = Math.max(0, s.doors - dt / CLOSE_TIME);
        s.phase = s.doors > 0 ? 'closing' : 'idle';
    } else s.phase = 'idle';
    if (s.phase === 'idle' && s.doors <= 0 && s.target >= 0 && s.target !== s.stop) { s.phase = 'moving'; s.v = 0; }
    return s;
}

function move(l: Lift, s: LiftState, dt: number) {
    const ty = l.stops[s.target]!.y, dist = ty - s.y;
    const want = Math.sign(dist) * Math.min(SPEED, Math.sqrt(2 * ACC * Math.abs(dist)));
    s.v += Math.max(-ACC * dt, Math.min(ACC * dt, want - s.v));
    s.y += s.v * dt;
    const past = dist > 0 ? s.y >= ty : s.y <= ty;
    if (past || Math.abs(ty - s.y) < 0.003) {
        s.y = ty; s.v = 0;
        s.stop = s.target; s.target = -1;
        s.phase = 'opening';
        s.idle = 0;
        s.inside = BOARD - RIDE_AGAIN;
        s.boarded = -1;
        s.arrived = true;
    }
}
