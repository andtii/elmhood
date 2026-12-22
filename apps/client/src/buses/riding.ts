// Riding a bus, for the local player: getting on at a door ("Stig på"), standing and walking about
// inside (the floor is a carrier: bodies.ts), sitting down ("Sätt dig") and up ("Res dig"),
// pressing stop ("Stopp": off at the next stop) and getting off ("Stig av"). The bus is the one
// everybody sees (Buses.tsx draws it from the timetable and the server clock), so the ride follows
// its real route. The rules are board.ts's; this runs them.
//
// Others see a rider where their snapshots put them, but those come late and the bus moves on: so a
// remote player whose samples lie inside a bus is drawn at the same place in the bus now (`alongBus`).
import { wrapAngle } from '@elmhood/protocol';
import { signal } from 'sigx';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PerspectiveCamera, Vector3 } from 'three';
import { clock } from '../physics/loop.ts';
import { FOOT, type PlayerBody } from '../physics/playerBody.ts';
import { serverNow } from '../net/clock.ts';
import { around, setsOut } from '../net/samples.ts';
import { standAt } from '../world/terrain.ts';
import { liveBuses, type BusView } from './Buses.tsx';
import { BusBodies } from './bodies.ts';
import { seatPress, seatUi } from '../seats/state.ts';
import { actions, keepSolid, alightSpot, boardSpot, camPull, doorNear, insideBus, nearestDoor, OPEN, putOff, seatNear, seatSpot, standSpot, toLocal, toWorld, type Action, type BusFrame, type SeatAction } from './board.ts';
import { frameAt, newFrame } from './frame.ts';
import { endsInTown, nextCall, wayEnd } from './next.ts';
import { busOffset, busPlan, busTown } from './store.ts';
import { pastBorder } from '../world/border.ts';
import { sittersOf } from './interior.ts';

/** What the HUD shows: X's action, Z's, and a line under the banner. */
export const busUi = signal({ main: '' as Action, riding: false, note: '' });
/** The prompt's buttons were pressed (until the player's tick takes them). */
export const busPress = { main: false };

/** The local player's ride: the bus (its run's key), the seat (-1: standing), stop pressed. */
export const ride = { key: '', seat: -1, asked: false, yaw: 0 };

type Solid = { v: BusView; bodies: BusBodies; f: BusFrame; taken: Set<number> };
/** The buses that are solid now (those with an inside), and where each is this tick. */
const solid = new Map<string, Solid>();
/** Solid within this of the player (m from the bus's middle). */
const SOLID = 40;

const p3 = { x: 0, y: 0, z: 0 }, w3 = { x: 0, y: 0, z: 0 };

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
            s = { v, bodies: new BusBodies(R, world, v.model.spec, v.inside.plan, f), f, taken: new Set(sittersOf(v.inside.plan, v.seed)) };
            solid.set(v.key, s);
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
        if (insideBus(s.v.inside.plan, p3)) return s;
    }
    return null;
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

let note = 0;
function say(text: string) { busUi.note = text; note = 4; }

/**
 * One tick of the player's ride, after the world has stepped (player/Player.tsx). `can`: no game,
 * flying, bicycle or jump in the way. Returns true while the player sits: then the seat moves them,
 * not their own feet.
 */
export function busStep(b: PlayerBody, can: boolean, dt: number, walk: number, yaw: { set: number; add: number }): boolean {
    const feet = b.curr;
    let s = ride.key ? solid.get(ride.key) ?? null : null;
    if (s && ride.seat < 0 && !(toLocal(s.f, feet.x, feet.y, feet.z, p3), insideBus(s.v.inside!.plan, p3))) s = null;
    if (!s && ride.seat < 0) s = busAround(feet.x, feet.y, feet.z);
    if (ride.key && (!s || s.v.key !== ride.key)) {
        // the bus went (or we left it): if we were sitting, put us beside where it was
        if (ride.seat >= 0) { const old = solid.get(ride.key); if (old) off(b, old); else ride.seat = -1; }
        if (ride.key) { const v = liveBuses.get(ride.key); if (v) v.asked = false; }
        ride.key = ''; ride.seat = -1; ride.asked = false;
    }
    if (s && !ride.key) { ride.key = s.v.key; ride.asked = false; }
    note = Math.max(0, note - dt);
    if (!note && busUi.note) busUi.note = '';

    let main: Action = '', seat: SeatAction = '';
    if (s) {
        const plan = s.v.inside!.plan, open = s.f.standing && s.v.open >= OPEN, ahead = stopAhead(s);
        if (!can) { off(b, s, 'Du kliver av bussen'); return false; }
        if (!ahead && !s.f.standing && s.f.v > 4) { off(b, s, `Bussen lämnar ${leaves(s)} – du kliver av`); return false; }
        if (putOff(open, ride.asked, ahead) && s.v.open > 0.95) {
            off(b, s, ahead ? '' : s.f.standing && busPlan() && endsHere(s) ? 'Slutstation – alla kliver av' : `Bussen lämnar ${leaves(s)} – du kliver av här`);
            return false;
        }
        toLocal(s.f, feet.x, feet.y, feet.z, p3);
        const near = ride.seat < 0 ? seatNear(plan, p3, s.taken) : -1;
        ({ main, seat } = actions({ can, inside: true, atDoor: false, open, stopAhead: ahead, asked: ride.asked, seated: ride.seat >= 0, nearSeat: near >= 0 }));
        if (busPress.main && main === 'off') off(b, s);
        else if (busPress.main && main === 'stop') { ride.asked = true; s.v.asked = true; say('Stannar vid nästa hållplats'); }
        // sitting down and getting up are the seats' prompt (Z, a tap: seats/)
        else if (seatPress.pressed && seat === 'sit' && near >= 0) { ride.seat = near; s.taken.add(near); yaw.set = ride.yaw = s.f.yaw; }
        else if (seatPress.pressed && seat === 'up') stand(b, s);
        else if (ride.seat >= 0 && Math.abs(walk) > 0.5) stand(b, s);       // walking gets you up
        seatPress.pressed = false;
        if (ride.seat >= 0) seat = 'up';
        if (ride.seat >= 0 && ride.key) {
            const sp = seatSpot(plan, ride.seat);
            toWorld(s.f, sp.x, sp.y, sp.z, w3);
            b.reset();
            b.moveTo(w3.x, w3.y + FOOT + 0.02, w3.z, dt);
            // turn with the bus
            const d = wrapAngle(s.f.yaw - ride.yaw);
            yaw.add = d; ride.yaw = s.f.yaw;
            busUi.main = main; busUi.riding = true; seatUi.act = seat;
            busPress.main = false;
            return true;
        }
    } else if (can) {
        // outside: at a door of a bus standing at a stop with its doors open?
        for (const o of solid.values()) {
            if (!o.f.standing || o.v.open < OPEN) continue;
            toLocal(o.f, feet.x, feet.y, feet.z, p3);
            const d = doorNear(o.v.model.spec, p3);
            if (d < 0) continue;
            // its last stop here: nobody gets on, and whoever stands at the door reads why
            if (!stopAhead(o)) { if (!endsHere(o)) say(`Bussen lämnar ${leaves(o)}`); continue; }
            main = 'on';
            if (busPress.main) {
                const at = boardSpot(o.v.model.spec, o.v.inside!.plan, d);
                toWorld(o.f, at.x, at.y, at.z, w3);
                b.place(w3.x, w3.y, w3.z);
                ride.key = o.v.key; ride.seat = -1; ride.asked = false;
                yaw.set = o.f.yaw + Math.PI / 2;     // facing in, across the bus
                main = '';
            }
            break;
        }
    }
    busUi.main = main; busUi.riding = !!s;
    if (s) seatUi.act = seat;
    busPress.main = false;
    return false;
}

function endsHere(s: Solid): boolean {
    return endsInTown(busPlan()!, s.v.run.trip);
}

/** Up from the seat, into the aisle beside it. */
function stand(b: PlayerBody, s: Solid) {
    const plan = s.v.inside!.plan, at = standSpot(plan, ride.seat);
    s.taken.delete(ride.seat);
    ride.seat = -1;
    toWorld(s.f, at.x, at.y, at.z, w3);
    b.place(w3.x, w3.y, w3.z);
}

/** Out through the nearest door, onto the kerb. */
function off(b: PlayerBody, s: Solid, why = '') {
    const spec = s.v.model.spec;
    if (ride.seat >= 0) s.taken.delete(ride.seat);
    toLocal(s.f, b.curr.x, b.curr.y, b.curr.z, p3);
    const at = alightSpot(spec, nearestDoor(spec, p3));
    toWorld(s.f, at.x, at.y, at.z, w3);
    const h = standAt(w3.x, w3.z) ?? w3.y;
    b.place(w3.x, h, w3.z);
    s.v.asked = false;
    ride.key = ''; ride.seat = -1; ride.asked = false;
    if (why) say(why);
}

/** The third-person camera, kept inside the bus the player rides (it would look through a wall).
 *  True when that leaves it so near the head that the player's own figure must be hidden (just
 *  in by the door, facing in: the camera behind them is pulled in from outside the door). */
export function busCam(cam: PerspectiveCamera, target: Vector3): boolean {
    if (!ride.key) return false;
    const v = liveBuses.get(ride.key);
    if (!v?.inside) return false;
    const f = v.frame, plan = v.inside.plan;
    const a = toLocal(f, target.x, target.y, target.z, { x: 0, y: 0, z: 0 });
    if (!insideBus(plan, { x: a.x, y: plan.floor, z: a.z })) return false;
    const c = toLocal(f, cam.position.x, cam.position.y, cam.position.z, { x: 0, y: 0, z: 0 });
    const { k, near } = camPull(plan, a, c);
    if (k >= 1) return false;
    cam.position.set(target.x + (cam.position.x - target.x) * k, target.y + (cam.position.y - target.y) * k, target.z + (cam.position.z - target.z) * k);
    cam.lookAt(target);
    return near;
}

// ---------- others riding ----------

/** How late a sample is, about (ms): the way to the server and back to us (its wait there is taken off: samples.ts). */
const LATE = 60;
const la = { x: 0, y: 0, z: 0 }, lb = { x: 0, y: 0, z: 0 }, tf = newFrame();

type Sample = { t: number; e: { x: number; y: number; z: number; yaw: number } };
type Pose = { x: number; y: number; z: number; yaw: number };

/**
 * A remote player who was inside the same bus is drawn where they were in that
 * bus, in the bus as it is now: so they ride along smoothly instead of lagging out of its back.
 * `now`: performance.now(); `pose` is poseAt's (net.ts) and is corrected in place.
 */
export function alongBus(r: { samples: Sample[] }, now: number, pose: Pose, delay: number): boolean {
    const n = r.samples.length, p = busPlan();
    if (n < 2 || !p || !liveBuses.size) return false;
    const [a, b] = around(r.samples, now - delay), from = setsOut(a, b);
    const busT = serverNow() + busOffset();
    for (const v of liveBuses.values()) {
        if (!v.inside || Math.hypot(v.frame.x - b.e.x, v.frame.z - b.e.z) > 12) continue;
        const plan = v.inside.plan;
        tf.yaw = v.frame.yaw; tf.slope = v.frame.slope;
        if (!frameAt(p, v.run, busT - (now - a.t) - LATE, tf)) continue;
        toLocal(tf, a.e.x, a.e.y, a.e.z, la);
        const ya = a.e.yaw - tf.yaw;
        if (!insideBus(plan, la)) continue;
        if (!frameAt(p, v.run, busT - (now - b.t) - LATE, tf)) continue;
        toLocal(tf, b.e.x, b.e.y, b.e.z, lb);
        const yb = b.e.yaw - tf.yaw;
        if (!insideBus(plan, lb)) continue;
        // between the two, as poseAt goes, and on into the bus as drawn now
        const u = Math.max(0, Math.min(1, (now - delay - from) / Math.max(1, b.t - from)));
        const x = la.x + (lb.x - la.x) * u, y = la.y + (lb.y - la.y) * u, z = la.z + (lb.z - la.z) * u;
        const f = v.frame;
        toWorld(f, Math.max(-plan.wall + 0.3, Math.min(plan.wall - 0.3, x)), Math.max(plan.floor, y), z, pose);
        const dy = wrapAngle(yb - ya);
        pose.yaw = f.yaw + ya + dy * u;
        return true;
    }
    return false;
}

/** For the probe and the browser check: the ride, and the buses one could get on or is in. */
export function busProbe() {
    return {
        ride: { ...ride }, ui: { main: busUi.main, seat: seatUi.act, riding: busUi.riding, note: busUi.note },
        solid: [...solid.values()].map((s) => ({ key: s.v.key, x: s.f.x, y: s.f.y, z: s.f.z, yaw: s.f.yaw, v: s.f.v, standing: s.f.standing, open: s.v.open, s: s.f.s, ahead: stopAhead(s), doors: s.v.model.spec.doors, width: s.v.model.spec.width })),
    };
}
