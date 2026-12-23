// Riding a train between the towns, for the local player: "Stig på" at an open door of a train standing
// at a platform, "Stig av" (or just walking out) at a platform of a town with ground, and put off at
// the last one on its way. In a train with an inside (inside/) one walks about and sits down, in the
// car's own frame (inside/walk.ts): the place in the train is sent beside the place in the world, and
// the others draw one there (inside/others.ts). In the others one sits unseen, the camera outside. The train is the one
// everybody sees (the shared plan, carPose.ts): the rider's place is sent as usual, with anim
// RIDE_ANIM, so two riders of one train are together (voice) and the streaming follows the train. The
// rules are ride.ts's; this runs them each physics tick (player/Player.tsx).
import { signal } from 'sigx';
import { Matrix4, Vector3 } from 'three';
import { runs, wrapAngle } from '@elmhood/protocol';
import region from '../../../../town/region.json';
import { clock } from '../physics/loop.ts';
import { FOOT, type PlayerBody } from '../physics/playerBody.ts';
import { at, rail } from '../world/rail/railData.ts';
import { builtTown } from '../world/rail/towns.ts';
import { areaKey, boxDistance, type TownBox } from '../world/stream/towns.ts';
import { standAt } from '../world/terrain.ts';
import { aboard, me, savedInstead, sendHold, teleport } from '../state.ts';
import { remotes } from '../net/net.ts';
import { othersIn } from '../net/others.ts';
import { JustIn } from '../player/beside.ts';
import { myGame } from '../games/state.ts';
import { poseAt, type Plan, type Pose } from './plan.ts';
import { carFrame, currentPlans, newAt } from './carPose.ts';
import { carModel } from './modelWorker.ts';
import { lineGraph, loadLine } from './lineGraph.ts';
import { doorSide } from './doorSide.ts';
import { seatPress, seatUi, type SeatAct } from '../seats/state.ts';
import { floorAt, LIFT } from './inside/plan.ts';
import { passengerOn } from './inside/people.ts';
import { along, enter, free, insideOf, keep, refusal, seatNear, sit, stand, walk, type Open, type Spot } from './inside/walk.ts';
import type { Door } from './cars/shapes.ts';
import type { CarType } from './models.ts';
import { WAY_IN } from './route.ts';
import { endsHere, getOffNote, onwardNote } from './onward.ts';
import { boardingRefused, canBoard, offYaw, within, DOOR_REACH, doorsOpen, lastStop, OPEN, platformSide, putOffNote, rideLost, rideView, staying, stationSpot, type RideStop } from './ride.ts';

/** The prompt (X, the gamepad's RB, a tap; a seat's, Z, is seats/'), whether one is inside a train, a line under the banner, and how dark the picture is. */
/** What X does at or in a train: get on, look into one that takes nobody on to a station of ours, get off. */
export type RideAct = '' | 'on' | 'look' | 'off';
export const rideUi = signal({ main: '' as RideAct, inside: false, note: '', black: 0 });
/** The prompt's button was pressed (until the player's tick takes them). */
export const ridePress = { main: false };

/** The local player's ride: the train (its call's id; '' when not riding), the car and door they sit by. */
export const trainRide = {
    id: '', car: 0, door: 0,
    /** in a train with an inside: the place in it (null in another, or not riding), and the kind of car that is */
    spot: null as Spot | null, type: null as CarType | null,
    /** where a reload puts them: the platform they last stood at */
    home: null as null | { x: number; z: number; yaw: number },
    /** the last station with ground the train stood at (or where they got on) */
    last: '',
    /** the station they got on at ('' after a reload in the train) */
    from: '',
    /** the picture is faded out, and our place isn't sent until it comes back (riding: net.ts) */
    hold: false,
    /** in a train with an inside: the middle of the car's width beside us, at the rail's height, half its width inside and its ceiling over that */
    room: { x: 0, y: 0, z: 0, half: 0, ceil: 0 },
    /** the train's heading (yaw: forward is (-sin, -cos)), for the camera */
    yaw: 0,
};

/** Is the local player riding a train? */
export const onTrain = () => trainRide.id !== '';

const towns = region.towns as TownBox[];
const built = (station: string) => station === 'Älmhult' || builtTown(areaKey(station));
/** The station (town) a point is at, by the towns' boxes; '' between them. */
const stationAt = (x: number, z: number) => towns.find((t) => boxDistance(t, x, z) === 0)?.name ?? '';

/** Where its riders can get on or off: where there is ground. */
const stopsOf = (p: Plan): RideStop[] => (p.stops ?? []).filter((s) => built(s.station));

/** Every platform we know of: Älmhult's, and the line's (with the line). */
const platforms = () => [...rail.stops, ...(lineGraph.data?.stops ?? [])];

const pose: Pose = { line: null!, head: 0, v: 0, flipped: false };
const A = newAt(), B = newAt(), H = newAt();
const m4 = new Matrix4(), v3 = new Vector3();

/** The point (x along the car, y up from the rail, z across) of car `ci` of a posed plan, in the world. */
function carPoint(p: Plan, ci: number, x: number, y: number, z: number): Vector3 | null {
    if (!carFrame(pose.line, pose.head, p.cars[ci]!, m4, A, B)) return null;
    return v3.set(x, y, z).applyMatrix4(m4);
}

/** A car's doors and width; none while its model is still being made, so nobody gets on before one sees it. */
const UNMADE = { doors: [] as Door[], width: 1.55 };
const shapeOf = (type: CarType) => carModel(type) ?? UNMADE;

let note = 0;
function say(text: string) { rideUi.note = text; note = 4; }
/** For the probe: a note of the ride, as one shows while riding (the HUD check looks at it beside the rest). */
export const rideSay = say;

/** Take the rider off: beside their door (in a train with an inside the `nearest`) on the platform's side, on their feet. */
function alight(b: PlayerBody, p: Plan, nearest = false) {
    if (nearest && trainRide.spot) {
        const doors = shapeOf(p.cars[trainRide.car]!.type).doors, x = trainRide.spot.x;
        doors.forEach((d, i) => { if (Math.abs(d.x - x) < Math.abs(doors[trainRide.door]!.x - x)) trainRide.door = i; });
    }
    const car = p.cars[trainRide.car]!, model = shapeOf(car.type);
    const d = model.doors[trainRide.door]?.x ?? 0, w = model.width + 0.9;
    const l = carPoint(p, trainRide.car, d, 0, -w), left = l && { x: l.x, y: l.y, z: l.z };
    const r = carPoint(p, trainRide.car, d, 0, w), right = r && { x: r.x, y: r.y, z: r.z };
    if (!left || !right) { lost(); return; }
    const q = platformSide(left, right, platforms()) ? right : left, o = q === right ? left : right;
    // on the platform (above the rail) or the ground, whichever is higher: the body drops onto the slab
    const y = Math.max(standAt(q.x, q.z) ?? q.y, q.y + 0.75);
    b.place(q.x, y, q.z);
    // out of an inside: along the platform, to the way off it; else facing the train (the camera behind them stands on the platform)
    const here = stationAt(q.x, q.z), mid = stationSpot(platforms(), here), to = here === 'Älmhult' ? { x: WAY_IN[0], z: WAY_IN[1] } : mid ?? o;
    const ax = o.z - q.z, az = q.x - o.x, al = Math.hypot(ax, az) || 1;
    me.yaw = trainRide.spot ? offYaw(q, ax / al, az / al, to) : Math.atan2(-(o.x - q.x), -(o.z - q.z));
    end();
}

/** The ride ended without the train (cancelled, gone from the board, a game): to the last station's platform. */
function lost(why = 'Tåget går inte vidare – du är kvar på stationen') {
    const at = stationSpot(platforms(), trainRide.last);
    const home = trainRide.home;
    end();
    if (at) teleport(at.x, at.z, home?.yaw ?? me.yaw, 'spot');
    else if (home) teleport(home.x, home.z, home.yaw, 'spot');
    say(why);
}

function end() {
    trainRide.id = ''; trainRide.spot = null; trainRide.type = null; heading = NaN; told = '';
    aboard.at = undefined; aboard.refused = false;
    rideUi.inside = false;
    savedInstead.at = null;
    if (trainRide.hold) sendHold.jump = true;
    trainRide.hold = sendHold.on = false;
    rideUi.black = 0;
}

/**
 * One tick of the ride, before the player's own motion (player/Player.tsx). `can`: no game, flying or
 * bicycle in the way; `jumping`: a jump elsewhere is under way. Returns true while the player rides: then the train carries them.
 */
export function trainStep(b: PlayerBody, can: boolean, jumping: boolean, dt: number, walkIn: { ahead: number; run: boolean }): boolean {
    note = Math.max(0, note - dt);
    if (!note && rideUi.note) rideUi.note = '';
    const t = clock.t;
    let main: RideAct = '';
    if (trainRide.id) {
        const p = currentPlans().find((q) => q.call.id === trainRide.id);
        if (jumping) { end(); return finish(main, false); }      // a jump elsewhere (the map, the search) takes us off
        if (!can) { lost('Du kliver av tåget'); return finish(main, false); }
        if (!p || !p.cars.length || rideLost(true, !runs(p.call), t, p.t1)) { lost(); return finish(main, false); }
        // the plan is made anew when the board changes: a shorter train keeps us in a car it has
        if (trainRide.spot) {
            const s = keep(p.cars, trainRide.spot, trainRide.type!);
            if (!s) {
                // (no car of it can be walked in any more: they ride on unseen, as in any such train)
                trainRide.spot = trainRide.type = null; aboard.at = undefined; rideUi.inside = false;
            } else if (s !== trainRide.spot) { trainRide.spot = s; trainRide.type = p.cars[s.car]!.type; heading = NaN; }
            if (s) trainRide.car = s.car;
        }
        const w = within(trainRide.car, trainRide.door, p.cars.length, (c) => shapeOf(p.cars[c]!.type).doors.length);
        trainRide.car = w.car; trainRide.door = w.door;
        const posed = !!poseAt(p, t, pose);
        if (rideView(posed, posed ? pose.v : 0) === 'fade') {
            // where nothing is drawn, faster than a train: dark until it is back (and nothing is sent)
            trainRide.hold = sendHold.on = true;
            rideUi.black = Math.min(1, rideUi.black + dt * 2);
            if (posed) { if (trainRide.spot) inside(b, p, dt, STILL, SHUT); else seat(b, p, dt); }
            return finish(main, true);
        }
        if (trainRide.hold) { trainRide.hold = sendHold.on = false; sendHold.jump = true; }
        savedInstead.at = trainRide.home;
        rideUi.black = Math.max(0, rideUi.black - dt * 2);
        if (trainRide.spot) return finish(...aboardTick(b, p, dt, walkIn));
        seat(b, p, dt);
        if (pose.stand && pose.since != null && pose.until != null) {
            at(pose.line, pose.head, H);
            const here = stationAt(H.x, H.z), list = stopsOf(p);
            if (here && list.some((s) => s.station === here)) {
                if (trainRide.last !== here) {
                    trainRide.last = here;
                    const spot = stationSpot(platforms(), here);
                    if (spot) trainRide.home = { ...spot, yaw: trainRide.yaw };
                }
                const open = doorsOpen(pose.since, pose.until);
                if (lastStop(list, here)) {
                    if (open > 0.95) { alight(b, p); say(here === 'Älmhult' ? 'Tåget stannar i Älmhult – alla kliver av' : `Slutet på resan: ${here}`); return finish('', false); }
                } else if (open >= OPEN) main = 'off';
                if (main === 'off' && ridePress.main) { alight(b, p); return finish('', false); }
            }
        }
        return finish(main, true);
    }
    if (can) main = boardTick(b);
    return finish(main, false);
}

function finish(main: RideAct, riding: boolean, more: SeatAct = ''): boolean {
    if (rideUi.main !== main) rideUi.main = main;
    // (off the train the rooms' seats and the buses' say what Z does)
    if (riding) { if (seatUi.act !== more) seatUi.act = more; seatPress.pressed = false; }
    ridePress.main = false;
    if (!riding && rideUi.black) rideUi.black = 0;
    return riding;
}

/** How fast one walks in a train (m/s), and runs. */
const PACE = 2.2, HURRY = 3.6;
const SHUT: Open = { right: false, left: false }, STILL = { ahead: 0, run: false };
/** which way the car we are in pointed the last tick (yaw): we turn with it */
let heading = NaN;
/** the station where we were told that the train goes no farther for us */
let told = '';

/** whoever got on in the same moment as we did, and was first, stays where they are */
const justIn = new JustIn();
/** The other players in car `car` of a train, at their place in it. */
const othersInCar = (train: string, car: number) => othersIn(({ aboard: a }) => (a?.t === train && a.c === car ? { x: a.x, z: a.z } : null));

/** no seat is offered for this long after a refusal (s) */
let noSeat = 0;

/** Does somebody else sit there, as far as we know? */
function taken(train: string, car: number, seat: number): boolean {
    return passengerOn(train, car, seat) || playerOn(train, car, seat);
}
/** ...another player? */
function playerOn(train: string, car: number, seat: number): boolean {
    for (const r of remotes.values()) {
        const a = r.samples[r.samples.length - 1]?.e.aboard;
        if (a && a.t === train && a.c === car && a.s === seat) return true;
    }
    return false;
}

/** Has a player that seat, oneself or another? */
export const seatOf = (train: string, car: number, seat: number): boolean =>
    (trainRide.id === train && trainRide.spot?.car === car && trainRide.spot.seat === seat) || playerOn(train, car, seat);

/** One tick in the car's own frame, then put where the car is now. The door walked out of, or null. */
function inside(b: PlayerBody, p: Plan, dt: number, go: { ahead: number; run: boolean }, open: Open): { door: number; side: 1 | -1 } | null {
    let s = trainRide.spot!, out: { door: number; side: 1 | -1 } | null = null;
    if (!carFrame(pose.line, pose.head, p.cars[s.car]!, m4, A, B)) return null;
    const e = m4.elements, now = Math.atan2(-e[0]!, -e[2]!);
    if (!Number.isNaN(heading)) me.yaw += wrapAngle(now - heading);
    heading = now;
    at(pose.line, pose.head, H);
    trainRide.yaw = Math.atan2(-H.tx, -H.tz);
    // which way we look, in the car
    const dx = -Math.sin(me.yaw), dz = -Math.cos(me.yaw), yaw = Math.atan2(dx * e[8]! + dz * e[10]!, dx * e[0]! + dz * e[2]!);
    const v = s.seat >= 0 ? 0 : Math.max(-1, Math.min(1, go.ahead)) * (go.run ? HURRY : PACE) * dt;
    if (v) {
        const r = walk(p.cars, s, Math.cos(yaw) * v, Math.sin(yaw) * v, open);
        out = r.out;
        if (r.spot.car !== s.car) {
            trainRide.car = r.spot.car; trainRide.type = p.cars[r.spot.car]!.type;
            if (carFrame(pose.line, pose.head, p.cars[r.spot.car]!, m4, A, B)) heading = Math.atan2(-e[0]!, -e[2]!);
        }
        s = r.spot;
    } else if (s.seat < 0) s = { ...s, yaw };
    trainRide.spot = s;
    const r = trainRide.room, mid = carPoint(p, s.car, s.x, 0, 0), plan = insideOf(p.cars, s.car);
    if (mid && plan) { r.x = mid.x; r.y = mid.y; r.z = mid.z; r.half = plan.half; r.ceil = plan.ceil; }
    const q = carPoint(p, s.car, s.x, s.y + (s.seat >= 0 ? LIFT : 0), s.z);
    if (q) { b.reset(); b.moveTo(q.x, q.y + FOOT + 0.02, q.z, dt); }
    const cm = (k: number) => Math.round(k * 100) / 100, turned = p.cars[s.car] ? Math.atan2(dx * e[8]! + dz * e[10]!, dx * e[0]! + dz * e[2]!) : yaw;
    aboard.at = { t: p.call.id, c: s.car, x: cm(s.x), y: cm(s.y), z: cm(s.z), yaw: cm(turned), ...(s.seat >= 0 ? { s: s.seat } : {}) };
    return out;
}

/** A tick in a train with an inside, posed at `pose`: walking, sitting, the doors, the last stop. */
function aboardTick(b: PlayerBody, p: Plan, dt: number, go: { ahead: number; run: boolean }): ['' | 'off', boolean, SeatAct] {
    let main: '' | 'off' = '', more: SeatAct = '';
    const plan = insideOf(p.cars, trainRide.spot!.car)!, open: Open = { right: false, left: false };
    if (pose.stand && pose.since != null && pose.until != null) {
        at(pose.line, pose.head, H);
        const here = stationAt(H.x, H.z), list = stopsOf(p);
        if (here && list.some((s) => s.station === here)) {
            if (trainRide.last !== here) {
                trainRide.last = here;
                const spot = stationSpot(platforms(), here);
                if (spot) trainRide.home = { ...spot, yaw: me.yaw };
            }
            const goesOn = canBoard(list, here), stay = staying(goesOn, pose.until);
            if (stay === 'off') { alight(b, p, true); say(putOffNote(here, trainRide.from, endsHere(p.call, here))); return ['', false, '']; }
            if (!goesOn && told !== `${here} ${stay}`) {
                told = `${here} ${stay}`;
                say(getOffNote(p.call, here, stay, trainRide.last === here && pose.since > 8000));
            }
            if (doorsOpen(pose.since, pose.until) >= OPEN) {
                main = 'off';
                const side = doorSide(pose.line, pose.head - p.length / 2), flip = p.cars[trainRide.spot!.car]!.flip;
                open.right = side !== (flip ? 'right' : 'left'); open.left = side !== (flip ? 'left' : 'right');
            }
        }
    }
    const s = trainRide.spot!;
    // somebody else was first on our seat
    const no = refusal(aboard.refused, s.seat, noSeat, dt);
    aboard.refused = false; noSeat = no.wait;
    if (no.up) { trainRide.spot = stand(plan, s); say('Någon annan sitter där'); }
    else if (s.seat >= 0) { more = 'up'; if (seatPress.pressed || Math.abs(go.ahead) > 0.5) { trainRide.spot = stand(plan, s); more = ''; } }
    else {
        const n = noSeat ? -1 : seatNear(plan, s, (i) => taken(p.call.id, s.car, i));
        if (n >= 0) {
            more = 'sit';
            if (seatPress.pressed) {
                trainRide.spot = sit(plan, s.car, n)!; more = 'up';
                // looking the way the seat does
                if (carFrame(pose.line, pose.head, p.cars[s.car]!, m4, A, B)) me.yaw = worldYaw(trainRide.spot.yaw);
            }
        }
    }
    const own = trainRide.spot!, to = own.seat < 0 && justIn.tick(dt, go.ahead !== 0, own, along(own), () => othersInCar(p.call.id, own.car), (q) => free(plan, q));
    if (to) trainRide.spot = { ...own, x: to.x, z: to.z, y: floorAt(plan, to.x, to.z) };
    const out = inside(b, p, dt, go, open);
    if (out) trainRide.door = out.door;
    if (out || (main && ridePress.main)) { alight(b, p, !out); return ['', false, '']; }
    return [main, true, more];
}

/** A way to look in the car whose frame is in m4, as a yaw in the world. */
function worldYaw(y: number): number {
    const e = m4.elements, c = Math.cos(y), s = Math.sin(y);
    return Math.atan2(-(c * e[0]! + s * e[8]!), -(c * e[2]! + s * e[10]!));
}

/** The rider on their seat (by their door, in the middle of the car), facing the way it goes. */
function seat(b: PlayerBody, p: Plan, dt: number) {
    const car = p.cars[trainRide.car]!, model = shapeOf(car.type);
    const d = model.doors[trainRide.door]?.x ?? 0;
    const q = carPoint(p, trainRide.car, d + (car.flip ? -1.4 : 1.4), 1.25, 0);
    if (!q) return;
    at(pose.line, pose.head, H);
    trainRide.yaw = Math.atan2(-H.tx, -H.tz);
    b.reset();
    b.moveTo(q.x, q.y + FOOT + 0.02, q.z, dt);
}

/** Not riding: at an open door of a train standing at a station, from where it goes on to one with ground? */
function boardTick(b: PlayerBody): '' | 'on' | 'look' {
    const f = b.curr;
    for (const p of currentPlans()) {
        if (!poseAt(p, clock.t, pose) || !pose.stand || pose.since == null || pose.until == null) continue;
        at(pose.line, pose.head, H);
        if (Math.hypot(H.x - f.x, H.z - f.z) > p.length + 40) continue;
        if (doorsOpen(pose.since, pose.until) < OPEN) continue;
        const here = stationAt(H.x, H.z), list = stopsOf(p);
        // a train that doesn't go on to a town can be looked into, while it stands
        const goesOn = canBoard(list, here);
        if (!list.some((s) => s.station === here) || staying(goesOn, pose.until) === 'off') continue;
        if (here === 'Älmhult') loadLine();     // its run beyond Älmhult's tracks comes with the line
        for (let ci = 0; ci < p.cars.length; ci++) {
            const model = shapeOf(p.cars[ci]!.type), w = model.width;
            if (!goesOn && !insideOf(p.cars, ci)) continue;
            for (let di = 0; di < model.doors.length; di++) for (const side of [-1, 1]) {
                const q = carPoint(p, ci, model.doors[di]!.x, 0, side * w);
                if (!q || Math.abs(q.y - f.y) > 2.5 || Math.hypot(q.x - f.x, q.z - f.z) > DOOR_REACH) continue;
                // nobody in a game gets on: a round starting between the towns would leave them there
                const no = boardingRefused(!!myGame());
                if (no) { if (!rideUi.note) say(no); return ''; }
                // it can be looked into, but not ridden: why, for as long as one stands there
                const why = onwardNote(p.call, list, here);
                if (why && (!rideUi.note || rideUi.note === why)) say(why);
                if (ridePress.main) {
                    trainRide.id = p.call.id; trainRide.car = ci; trainRide.door = di;
                    trainRide.last = trainRide.from = here; trainRide.home = { x: f.x, z: f.z, yaw: me.yaw };
                    trainRide.hold = false;
                    savedInstead.at = trainRide.home;
                    const to = list[list.findIndex((s) => s.station === here) + 1];
                    trainRide.spot = enter(p.cars, ci, di, side as 1 | -1, othersInCar(p.call.id, ci));
                    justIn.start();
                    trainRide.type = trainRide.spot && p.cars[ci]!.type;
                    rideUi.inside = !!trainRide.spot;
                    heading = NaN; told = '';
                    if (trainRide.spot && carFrame(pose.line, pose.head, p.cars[ci]!, m4, A, B)) me.yaw = worldYaw(trainRide.spot.yaw);
                    if (to) say(`Du åker mot ${to.station}`);
                    return '';
                }
                return goesOn ? 'on' : 'look';
            }
        }
    }
    return '';
}

/** For the probe: the doors of the trains standing with their doors open within `r` m, each on its platform's side. */
export function doorsNear(x: number, z: number, r = 300): { id: string; x: number; z: number }[] {
    const out: { id: string; x: number; z: number }[] = [];
    for (const p of currentPlans()) {
        if (!poseAt(p, clock.t, pose) || !pose.stand || pose.since == null || pose.until == null || doorsOpen(pose.since, pose.until) < OPEN) continue;
        at(pose.line, pose.head, H);
        if (Math.hypot(H.x - x, H.z - z) > r + p.length) continue;
        for (let ci = 0; ci < p.cars.length; ci++) {
            const model = shapeOf(p.cars[ci]!.type), w = model.width + 1.2;
            for (const { x: d } of model.doors) {
                const l = carPoint(p, ci, d, 0, -w), left = l && { x: l.x, z: l.z };
                const q = carPoint(p, ci, d, 0, w), right = q && { x: q.x, z: q.z };
                if (left && right) out.push({ id: p.call.id, ...(platformSide(left, right, platforms()) ? right : left) });
            }
        }
    }
    return out;
}

/** For the probe: the ride and what the prompt offers. */
export function rideProbe() {
    const p = trainRide.id ? currentPlans().find((q) => q.call.id === trainRide.id) : null;
    return {
        ride: { ...trainRide, home: trainRide.home && { ...trainRide.home } }, ui: { main: rideUi.main, seat: seatUi.act, note: rideUi.note, black: rideUi.black },
        stops: p ? stopsOf(p) : [], at: aboard.at,
    };
}
