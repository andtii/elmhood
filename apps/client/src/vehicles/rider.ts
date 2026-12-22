// The local player in a vehicle that others see too (a bus, a boat): which one, on which seat, and what moves them: on
// a seat the seat does, standing its floor does (physics/movingBoxes.ts). When one may get on, sit or get off is the
// vehicle's own to say (buses/riding.ts); this does it. Tested in rider.test.ts.
import { wrapAngle } from '@elmhood/protocol';
import type { PerspectiveCamera, Vector3 } from 'three';
import { seatPress, seatUi } from '../seats/state.ts';
import { FOOT, type PlayerBody } from '../physics/playerBody.ts';
import { camPull, inside, toLocal, toWorld, type Cabin, type CabinFrame, type P3 } from './cabin.ts';

/** What the player's tick turns the player by: to a yaw (`set`, NaN: no) and along with the vehicle (`add`). */
export type Turn = { set: number; add: number };
/** What the seats' prompt (Z, seats/) does in a vehicle. */
export type SeatAction = '' | 'sit' | 'up';
/** The vehicle as its rider needs it: where it is this tick, and which seats somebody has. */
export type Ridden = { f: CabinFrame; taken: Set<number> };

const w = { x: 0, y: 0, z: 0 };

export class Rider {
    /** the vehicle's key ('' none), the seat (-1: standing) and the vehicle's yaw at the last tick on it */
    key = ''; seat = -1; yaw = 0;
    /** somebody else has our seat (rideSeatRefused) */
    refused = false;

    /** In it from now, standing at `at` (its frame). */
    enter(b: PlayerBody, key: string, f: CabinFrame, at: P3) {
        this.put(b, f, at);
        this.key = key; this.seat = -1;
    }

    sit(v: Ridden, seat: number, turn: Turn) {
        this.seat = seat;
        v.taken.add(seat);
        turn.set = this.yaw = v.f.yaw;
    }

    /** On the seat this tick: `at` is where its sitter's feet are (the vehicle's frame). It turns with the vehicle. */
    hold(b: PlayerBody, v: Ridden, at: P3, dt: number, turn: Turn) {
        toWorld(v.f, at.x, at.y, at.z, w);
        b.reset();
        b.moveTo(w.x, w.y + FOOT + 0.02, w.z, dt);
        turn.add = wrapAngle(v.f.yaw - this.yaw);
        this.yaw = v.f.yaw;
    }

    /** Sitting down and getting up this tick: by the seats' prompt (Z, a tap), and walking gets one up. `near`: the free seat
     *  within reach (-1: none); `at`, `up`: where one sits on a seat and stands up from it. True while seated: then the
     *  seat moves the player, not their own feet. */
    seats(b: PlayerBody, v: Ridden, near: number, at: (seat: number) => P3, up: (seat: number) => P3, walk: number, dt: number, turn: Turn): boolean {
        const press = seatPress.pressed;
        seatPress.pressed = false;
        if (this.seat < 0) { if (press && near >= 0) this.sit(v, near, turn); }
        else if (press || this.refused || Math.abs(walk) > 0.5) this.stand(b, v, up(this.seat));
        this.refused = false;
        const act: SeatAction = this.seat >= 0 ? 'up' : near >= 0 ? 'sit' : '';
        if (seatUi.act !== act) seatUi.act = act;
        if (this.seat < 0) return false;
        this.hold(b, v, at(this.seat), dt, turn);
        return true;
    }

    /** Up from the seat, to `at` beside it. */
    stand(b: PlayerBody, v: Ridden, at: P3) {
        v.taken.delete(this.seat);
        this.seat = -1;
        this.put(b, v.f, at);
    }

    /** Out of it, to `at` (its frame); `ground`: the height there, when it is known. */
    leave(b: PlayerBody, v: Ridden, at: P3, ground: (x: number, z: number) => number | null) {
        if (this.seat >= 0) v.taken.delete(this.seat);
        toWorld(v.f, at.x, at.y, at.z, w);
        b.place(w.x, ground(w.x, w.z) ?? w.y, w.z);
        this.forget();
    }

    forget() { this.key = ''; this.seat = -1; }

    private put(b: PlayerBody, f: CabinFrame, at: P3) {
        toWorld(f, at.x, at.y, at.z, w);
        b.place(w.x, w.y, w.z);
    }
}

/** A kind of vehicle the player may ride: its rider, where the one ridden is drawn, and what its displays say comes next. */
export type Vehicle = { kind: 'bus' | 'boat'; rider: Rider; frame(key: string): CabinFrame | undefined; next(key: string): string;
    /** a seat's name in our state (`seat`), where the server settles whose it is (packages/protocol/src/roomSeat.ts) */ seatName?(key: string, seat: number): string };
const kinds: Vehicle[] = [];
export function rides(v: Vehicle) { kinds.push(v); }
/** What the local player rides now, standing or seated; and only when seated. */
export const ridden = (): Vehicle | null => kinds.find((v) => v.rider.key !== '') ?? null;
export const seated = (): Vehicle | null => kinds.find((v) => v.rider.key !== '' && v.rider.seat >= 0) ?? null;

/** The name of the seat the player has in one, for their state ('' none, or one the server knows nothing of). */
export function rideSeat(): string { const v = seated(); return v?.seatName?.(v.rider.key, v.rider.seat) ?? ''; }
/** The server says somebody else was on it first: up again. False when we sit on none it knows. */
export function rideSeatRefused(): boolean { const v = seated(); if (!v?.seatName) return false; return (v.rider.refused = true); }

/** The third-person camera kept inside the vehicle the player rides, `f` as it is drawn (it would look through a wall).
 *  True when that leaves it so near the head that the player's own figure must be hidden (just
 *  in by the door, facing in: the camera behind them is pulled in from outside the door). */
export function camWithin(cam: PerspectiveCamera, target: Vector3, f: CabinFrame, p: Cabin): boolean {
    const a = toLocal(f, target.x, target.y, target.z, { x: 0, y: 0, z: 0 });
    if (!inside(p, { x: a.x, y: p.floor, z: a.z })) return false;
    const { k, near } = camPull(p, a, toLocal(f, cam.position.x, cam.position.y, cam.position.z, { x: 0, y: 0, z: 0 }));
    if (k >= 1) return false;
    cam.position.set(target.x + (cam.position.x - target.x) * k, target.y + (cam.position.y - target.y) * k, target.z + (cam.position.z - target.z) * k);
    cam.lookAt(target);
    return near;
}
