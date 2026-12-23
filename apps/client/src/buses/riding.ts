// Riding a bus, for the local player: getting on at a door ("Stig på"), standing and walking about
// inside (the floor is a carrier: bodies.ts), sitting down ("Sätt dig") and up ("Res dig"),
// pressing stop ("Stopp": off at the next stop) and getting off ("Stig av"). The bus is the one
// everybody sees (Buses.tsx draws it from the timetable and the server clock), so the ride follows
// its real route. The rules are board.ts's; this runs them.
//
// What any vehicle does with its rider (the seat holds them, up, in and out, the camera) is vehicles/rider.ts's, and
// how the others who ride are drawn vehicles/along.ts's.
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PerspectiveCamera, Vector3 } from 'three';
import { clock } from '../physics/loop.ts';
import type { PlayerBody } from '../physics/playerBody.ts';
import { serverNow } from '../net/clock.ts';
import { standAt } from '../world/terrain.ts';
import { liveBuses, type BusView } from './Buses.tsx';
import { BusBodies } from './bodies.ts';
import { seatUi } from '../seats/state.ts';
import { ridesAlong } from '../vehicles/along.ts';
import { inside, seatNear, toLocal } from '../vehicles/cabin.ts';
import { camWithin, Rider, rides, type Floor, type Turn } from '../vehicles/rider.ts';
import { othersAboard } from '../vehicles/others.ts';
import { offer, sayRide, sayTick, vehiclePress, vehicleUi, type Action } from '../vehicles/ui.ts';
import { actions, keepSolid, alightSpot, boardSpot, doorNear, nearestDoor, OPEN, putOff, seatSpot, standsIn, standSpot, type BusFrame } from './board.ts';
import { frameAt, newFrame } from './frame.ts';
import { endsInTown, nextCall, wayEnd } from './next.ts';
import { busOffset, busPlan, busTown } from './store.ts';
import { pastBorder } from '../world/border.ts';

/** The local player's ride: the bus (its run's key), the seat (-1: standing), stop pressed. */
export const ride = Object.assign(new Rider(), { asked: false });
rides({
    kind: 'bus', rider: ride, frame: (key) => liveBuses.get(key)?.frame, shell: (key) => liveBuses.get(key)?.model.spec,
    next: (key) => { const next = liveBuses.get(key)?.next ?? ''; return next && ride.asked ? `${next} · stannar` : next; },
    letGo() { solid.get(ride.key)?.taken.delete(ride.seat); const v = liveBuses.get(ride.key); if (v) v.asked = false; ride.forget(); ride.asked = false; },
});

type Solid = { v: BusView; bodies: BusBodies; f: BusFrame; taken: Set<number>;
    /** the passengers `taken` was last told of */ sitting: readonly number[] };
/** The buses that are solid now (those with an inside), and where each is this tick. */
const solid = new Map<string, Solid>();
/** Solid within this of the player (m from the bus's middle). */
const SOLID = 40;

const p3 = { x: 0, y: 0, z: 0 };

/** Before the world steps: the colliders of the buses with an inside, at this tick's time. */
export function busBodiesTick(R: typeof RAPIER, world: RAPIER.World, dt: number, px: number, pz: number) {
    const p = busPlan();
    const t = clock.t + busOffset();
    for (const [key, s] of solid) {
        const v = keepSolid(s.v, liveBuses.get(key), key === ride.key, Math.hypot(s.f.x - px, s.f.z - pz) > SOLID + 10);
        if (v) s.v = v;
        else { s.bodies.dispose(); solid.delete(key); }
    }
    if (!p) return;
    for (const v of liveBuses.values()) {
        if (!v.inside) continue;
        let s = solid.get(v.key);
        const f = s?.f ?? newFrame();
        if (s) { f.yaw = s.f.yaw; f.slope = s.f.slope; }
        if (!frameAt(p, v.run, t, f)) continue;
        if (!s) {
            if (Math.hypot(f.x - px, f.z - pz) > SOLID) continue;
            s = { v, bodies: new BusBodies(R, world, v.model.spec, v.inside.plan, f), f, taken: new Set(), sitting: [] };
            solid.set(v.key, s);
        }
        if (s.sitting !== v.inside.sitting) {
            for (const i of s.sitting) s.taken.delete(i);
            for (const i of s.sitting = v.inside.sitting) s.taken.add(i);
            if (ride.key === v.key && ride.seat >= 0) s.taken.add(ride.seat);
        }
        s.bodies.update(f, v.open, dt, clock.snapped);
    }
}

export function dropBusBodies() {
    for (const s of solid.values()) s.bodies.dispose();
    solid.clear();
}

/** The bus a point is inside (feet, world), with the point in its frame in `p3`. */
function busAround(x: number, y: number, z: number): Solid | null {
    for (const s of solid.values()) {
        if (!s.v.inside) continue;
        toLocal(s.f, x, y, z, p3);
        if (inside(s.v.inside.plan, p3)) return s;
    }
    return null;
}

/** Its floor, for whoever gets on. */
function floor(s: Solid): Floor {
    const { spec } = s.v.model, { plan } = s.v.inside!;
    return { mid: { x: 0, z: (plan.front + plan.rear) / 2 }, ok: (p) => standsIn(spec, plan, p), others: () => othersAboard(s.f, plan) };
}

/** Is there a stop ahead for this bus (in town, or on its way on to the next town: buses/line.ts)? */
function stopAhead(s: Solid): boolean {
    const p = busPlan();
    return !!p && nextCall(p, s.v.run.trip, s.f.s, false) >= 0;
}

/** What the bus leaves when no stop is left ahead: the town, or (its way ends past the border) the kommun. */
function leaves(s: Solid): string {
    const p = busPlan();
    return p && pastBorder(...wayEnd(p, s.v.run.trip)) ? 'kommunen' : busTown();
}

/**
 * One tick of the player's ride, after the world has stepped (player/Player.tsx). `can`: no game,
 * flying, bicycle or jump in the way. Returns true while the player sits: then the seat moves them,
 * not their own feet.
 */
export function busStep(b: PlayerBody, can: boolean, dt: number, walk: number, yaw: Turn): boolean {
    const feet = b.curr;
    let s = ride.key ? solid.get(ride.key) ?? null : null;
    if (s && ride.seat < 0 && !(toLocal(s.f, feet.x, feet.y, feet.z, p3), inside(s.v.inside!.plan, p3))) s = null;
    if (!s && ride.seat < 0) s = busAround(feet.x, feet.y, feet.z);
    if (ride.key && (!s || s.v.key !== ride.key)) {
        // the bus went (or we left it): if we were sitting, put us beside where it was
        if (ride.seat >= 0) { const old = solid.get(ride.key); if (old) off(b, old); else ride.seat = -1; }
        if (ride.key) { const v = liveBuses.get(ride.key); if (v) v.asked = false; }
        ride.forget(); ride.asked = false;
    }
    if (s && !ride.key) { ride.key = s.v.key; ride.asked = false; }
    sayTick(dt);

    let main: Action = '';
    if (s) {
        const plan = s.v.inside!.plan, open = s.f.standing && s.v.open >= OPEN, ahead = stopAhead(s);
        if (!can) { off(b, s, 'Du kliver av bussen'); return false; }
        if (!ahead && !s.f.standing && s.f.v > 4) { off(b, s, `Bussen lämnar ${leaves(s)} – du kliver av`); return false; }
        if (putOff(open, ride.asked, ahead) && s.v.open > 0.95) {
            off(b, s, ahead ? '' : s.f.standing && busPlan() && endsHere(s) ? 'Slutstation – alla kliver av' : `Bussen lämnar ${leaves(s)} – du kliver av här`);
            return false;
        }
        toLocal(s.f, feet.x, feet.y, feet.z, p3);
        if (ride.seat < 0) ride.makeRoom(b, s.f, floor(s), walk !== 0, dt);
        const near = ride.seat < 0 ? seatNear(plan, p3, s.taken) : -1;
        ({ main } = actions({ can, inside: true, atDoor: false, open, stopAhead: ahead, asked: ride.asked, seated: ride.seat >= 0, nearSeat: near >= 0 }));
        if (vehiclePress.main && main === 'off') { off(b, s); offer('bus', main, true); return false; }
        if (vehiclePress.main && main === 'stop') { ride.asked = true; s.v.asked = true; sayRide('Stannar vid nästa hållplats'); }
        if (ride.seats(b, s, near, (i) => seatSpot(plan, i), (i) => standSpot(plan, i), walk, dt, yaw)) { offer('bus', main, true); return true; }
    } else if (can) {
        // outside: at a door of a bus standing at a stop with its doors open?
        for (const o of solid.values()) {
            if (!o.f.standing || o.v.open < OPEN) continue;
            toLocal(o.f, feet.x, feet.y, feet.z, p3);
            const d = doorNear(o.v.model.spec, p3);
            if (d < 0) continue;
            // its last stop here: nobody gets on, and whoever stands at the door reads why
            if (!stopAhead(o)) { if (!endsHere(o)) sayRide(`Bussen lämnar ${leaves(o)}`); continue; }
            main = 'on';
            if (vehiclePress.main) {
                ride.board(b, o.v.key, o.f, boardSpot(o.v.model.spec, o.v.inside!.plan, d), floor(o));
                ride.asked = false;
                yaw.set = o.f.yaw + Math.PI / 2;     // facing in, across the bus
                main = '';
            }
            break;
        }
    }
    offer('bus', main, !!s);
    return false;
}

function endsHere(s: Solid): boolean {
    return endsInTown(busPlan()!, s.v.run.trip);
}

/** Out through the nearest door, onto the kerb. */
function off(b: PlayerBody, s: Solid, why = '') {
    const spec = s.v.model.spec;
    toLocal(s.f, b.curr.x, b.curr.y, b.curr.z, p3);
    ride.leave(b, s, alightSpot(spec, nearestDoor(spec, p3)), standAt);
    s.v.asked = false;
    ride.asked = false;
    if (why) sayRide(why);
}

/** The third-person camera, kept inside the bus the player rides; true: the player's own figure must be hidden. */
export function busCam(cam: PerspectiveCamera, target: Vector3): boolean {
    const v = ride.key ? liveBuses.get(ride.key) : undefined;
    return !!v?.inside && camWithin(cam, target, v.frame, v.inside.plan);
}

// the others who ride a bus (vehicles/along.ts)
const NONE: BusView[] = [];
ridesAlong<BusView>({
    near: 12,
    all: () => (busPlan() ? liveBuses.values() : NONE),
    cabin: (v) => v.inside?.plan ?? null,
    frame: (v) => v.frame,
    was(v, ago, out) {
        tf.yaw = out.yaw; tf.slope = out.slope;
        const p = busPlan();
        if (!p || !frameAt(p, v.run, serverNow() + busOffset() - ago, tf)) return false;
        out.x = tf.x; out.y = tf.y; out.z = tf.z; out.yaw = tf.yaw; out.slope = tf.slope;
        return true;
    },
});
const tf = newFrame();

/** For the probe and the browser check: the ride, and the buses one could get on or is in. */
export function busProbe() {
    return {
        ride: { key: ride.key, seat: ride.seat, asked: ride.asked, yaw: ride.yaw }, ui: { main: vehicleUi.main, seat: seatUi.act, riding: vehicleUi.riding, note: vehicleUi.note },
        solid: [...solid.values()].map((s) => ({ key: s.v.key, x: s.f.x, y: s.f.y, z: s.f.z, yaw: s.f.yaw, v: s.f.v, standing: s.f.standing, open: s.v.open, s: s.f.s, ahead: stopAhead(s), doors: s.v.model.spec.doors, width: s.v.model.spec.width })),
    };
}
