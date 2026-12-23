// What a lift does (pure): it rests at its last stop with the doors shut; walking up to a landing
// door calls it there and the doors open; standing in the car a moment shuts them and takes you to
// the other end; at the end they open, and shut again once nobody is in the car or the doorway.
// Shutting doors reopen for someone in the doorway, like a real lift's sensor. Each client runs
// its own lifts for its own player: a car another player rides follows theirs (others.ts), and with
// both in it the one that sets off first takes the other along.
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

/** Doors shut this quickly when the others' car has gone already (s). */
export const HURRY = 0.6;
/** Somebody else in the doorway, or on their way here in it, holds the doors for at most this long (s): their page may be asleep. */
export const HELD = 10;
/** A car another player stands still in is theirs for so long (s), then whoever calls it gets it. */
export const RESTS = RIDE_AGAIN + CLOSE_TIME + 3;

export type Phase = 'idle' | 'opening' | 'open' | 'closing' | 'moving' | 'remote';

/** A car this near a stop's floor stands at it, and this far from it has left (m). */
const AT = 0.05, AWAY = 0.12;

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
    /** seconds another player has held the doors, and the car another one rides has stood still */
    held: number; rests: number;
    /** we stand in it, and so did another whose car was at this stop too: when theirs goes, so does ours */
    together: boolean;
};

export type Feet = { x: number; y: number; z: number };
/** `player`: the local player's feet (null: not near); `remote`: how high the car of another player in
 *  the shaft is (null: nobody there), `rides`: they say they ride in it; `held`: another player stands
 *  in the doorway where our car is. */
export type LiftInput = { player: Feet | null; remote: number | null; rides?: boolean; held?: boolean };

export function newLift(l: Lift): LiftState {
    return { y: l.stops[0]!.y, v: 0, stop: 0, target: -1, doors: 0, phase: 'idle', idle: 0, inside: 0, boarded: -1, arrived: false, held: 0, rests: 0, together: false };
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
    const p = inp.player, here = l.stops[s.stop]!, r = inp.remote;
    const carIn = !!p && inCar(l, s.y, p.x, p.y, p.z);
    s.rests = r != null && Math.abs(l.stops[nearestStop(l, r)]!.y - r) < AT ? s.rests + dt : 0;
    // a car somebody rides goes where they go, whoever calls it
    const theirs = r != null && !!inp.rides && s.rests < RESTS;
    if (s.phase === 'moving' && (carIn || !theirs)) { move(l, s, dt, carIn && inp.rides ? r : null); return s; }

    const doorway = !!p && Math.abs(here.y - s.y) < AT && inDoorway(l, here.side, here.y, p.x, p.y, p.z);
    let call = -1;
    if (p && !carIn) for (let k = 0; k < l.stops.length; k++) if (calling(l, k, p.x, p.y, p.z)) { call = k; break; }
    const involved = carIn || doorway || (call >= 0 && !theirs);

    // another player rides it, and we have nothing to do with it: the car follows them
    if (!involved && r != null) {
        s.phase = 'remote';
        const lo = l.stops[0]!.y, hi = l.stops[l.stops.length - 1]!.y;
        const want = Math.min(hi, Math.max(lo, r));
        s.y += Math.max(-FOLLOW * dt, Math.min(FOLLOW * dt, want - s.y));
        s.v = 0; s.target = -1; s.together = false;
        s.stop = nearestStop(l, s.y);
        const at = Math.abs(l.stops[s.stop]!.y - s.y) < 0.03 && (!inp.rides || Math.abs(l.stops[s.stop]!.y - r) < AT);
        s.doors = at ? Math.min(1, s.doors + dt / OPEN_TIME) : Math.max(0, s.doors - dt / HURRY);
        return s;
    }
    if (s.phase === 'remote' || s.phase === 'moving') {
        // back to our own: from wherever the other player left it
        s.stop = nearestStop(l, s.y);
        if (Math.abs(l.stops[s.stop]!.y - s.y) >= AT) {
            s.doors = 0; s.v = 0;
            s.target = call >= 0 ? call : s.stop;
            s.phase = 'moving';
            return s;
        }
        s.y = l.stops[s.stop]!.y; s.v = 0; s.target = -1;
        s.phase = s.doors > 0 ? 'open' : 'idle';
    }

    // both in it: gone on their page, it goes on ours, the same way
    const off = carIn && inp.rides && r != null ? r - here.y : 0;
    if (!carIn || r == null || !inp.rides) s.together = false;
    else if (Math.abs(off) < AT) s.together = true;
    const gone = s.together && Math.abs(off) > AWAY;
    // (their page is slower: theirs is still on its way, ours waits for it)
    const late = carIn && !!inp.rides && !s.together && s.rests === 0;
    s.held = inp.held || late ? s.held + dt : 0;
    const held = s.held > 0 && s.held < HELD;

    // what is wanted of the doors here
    let open: boolean;
    if (carIn) {
        if (s.boarded < 0) s.boarded = s.stop;
        if (!doorway) s.inside += dt;
        else if (s.inside > 0) s.inside = 0;
        if (held) s.inside = Math.min(s.inside, 0);
        if (gone) { s.target = off > 0 ? l.stops.length - 1 : 0; open = false; }
        else if (s.inside >= BOARD) { s.target = destination(l, s.boarded); open = false; }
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
    if (!open && (doorway || (held && !gone))) { open = true; s.idle = 0; }

    if (open) {
        s.doors = Math.min(1, s.doors + dt / OPEN_TIME);
        s.phase = s.doors >= 1 ? 'open' : 'opening';
    } else if (s.doors > 0) {
        s.doors = Math.max(0, s.doors - dt / (gone ? HURRY : CLOSE_TIME));
        s.phase = s.doors > 0 ? 'closing' : 'idle';
    } else s.phase = 'idle';
    if (s.phase === 'idle' && s.doors <= 0 && s.target >= 0 && s.target !== s.stop) { s.phase = 'moving'; s.v = 0; s.together = false; }
    return s;
}

/** `theirs`: how high the car is on the page of another who rides in it: behind it, ours hurries. */
function move(l: Lift, s: LiftState, dt: number, theirs: number | null) {
    const ty = l.stops[s.target]!.y, dist = ty - s.y;
    const top = theirs != null && (theirs - s.y) * Math.sign(dist) > AWAY ? FOLLOW : SPEED;
    const want = Math.sign(dist) * Math.min(top, Math.sqrt(2 * ACC * Math.abs(dist)));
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
