// The local player in a vehicle that others see too (a bus, a boat): which one, on which seat, and what moves them: on
// a seat the seat does, standing its floor does (physics/movingBoxes.ts). When one may get on, sit or get off is the
// vehicle's own to say (buses/riding.ts); this does it. Tested in rider.test.ts.
import { wrapAngle } from '@elmhood/protocol';
import type { PerspectiveCamera, Vector3 } from 'three';
import { seatPress, seatUi } from '../seats/state.ts';
import { FOOT, type PlayerBody } from '../physics/playerBody.ts';
import { beside, JustIn, type Other, type Place } from '../player/beside.ts';
import { camPull, inside, toLocal, toWorld, type Cabin, type CabinFrame, type P3 } from './cabin.ts';

/** What the player's tick turns the player by: to a yaw (`set`, NaN: no) and along with the vehicle (`add`). */
export type Turn = { set: number; add: number };
/** What the seats' prompt (Z, seats/) does in a vehicle. */
export type SeatAction = '' | 'sit' | 'up';
/** The vehicle as its rider needs it: where it is this tick, and which seats somebody has. */
export type Ridden = { f: CabinFrame; taken: Set<number> };
/** The floor one gets on to: its middle, where one can stand on it, and who else is there now (vehicles/others.ts). */
export type Floor = { mid: Place; ok(p: Place): boolean; others(): readonly Other[] };

const w = { x: 0, y: 0, z: 0 };

export class Rider {
    /** the vehicle's key ('' none), the seat (-1: standing) and the vehicle's yaw at the last tick on it */
    key = ''; seat = -1; yaw = 0;
    /** the server says somebody else had our seat first: up again */
    refused = false;

    /** In it from now, standing at `at` (its frame). */
    enter(b: PlayerBody, key: string, f: CabinFrame, at: P3) {
        this.put(b, f, at);
        this.key = key; this.seat = -1;
    }

    /** In through its door or gate, to `at` or beside whoever stands there. */
    board(b: PlayerBody, key: string, f: CabinFrame, at: P3, floor: Floor) {
        this.enter(b, key, f, { ...beside(at, floor.mid, floor.others(), floor.ok), y: at.y });
        this.justIn.start();
    }
    private readonly justIn = new JustIn();
    /** Standing in it, a tick: aside for somebody who got on in the same moment and was first. */
    makeRoom(b: PlayerBody, f: CabinFrame, floor: Floor, walks: boolean, dt: number) {
        const at = toLocal(f, b.curr.x, b.curr.y, b.curr.z, { x: 0, y: 0, z: 0 }), to = this.justIn.tick(dt, walks, at, floor.mid, floor.others, floor.ok);
        if (to) this.put(b, f, { x: to.x, y: at.y, z: to.z });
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
export type Vehicle = { kind: 'bus' | 'boat' | 'balloon' | 'plane' | 'taxi'; rider: Rider; frame(key: string): CabinFrame | undefined; next(key: string): string;
    /** the player isn't in it any more, wherever they are: its seat is free, and their state says so */ letGo(): void;
    /** its size outside, when it has a roof and walls (the weather stays out: sky/dryRide.ts) */ shell?(key: string): { len: number; width: number; height: number } | undefined };
const kinds: Vehicle[] = [];
export function rides(v: Vehicle) { kinds.push(v); }
/** Before any jump (player/Player.tsx): out of whatever one rides, or a shut gate or a seat takes one back to it from where one lands. */
export function letGo() { for (const v of kinds) if (v.rider.key !== '') v.letGo(); }
/** What the local player rides now, standing or seated; and only when seated. */
export const ridden = (): Vehicle | null => kinds.find((v) => v.rider.key !== '') ?? null;
export const seated = (): Vehicle | null => kinds.find((v) => v.rider.key !== '' && v.rider.seat >= 0) ?? null;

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
