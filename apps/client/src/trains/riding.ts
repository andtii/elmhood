// Riding a train between the towns, for the local player: "Stig på" at an open door of a train standing
// at a platform, seated in it while it runs (the camera outside, the figure not drawn), "Stig av" at a
// platform of a town with ground, and put off at the last one on its way. The train is the one
// everybody sees (the shared plan, carPose.ts): the rider's place is sent as usual, with anim
// RIDE_ANIM, so two riders of one train are together (voice) and the streaming follows the train. The
// rules are ride.ts's; this runs them each physics tick (player/Player.tsx).
import { signal } from 'sigx';
import { Matrix4, Vector3 } from 'three';
import type { TrainCall } from '@elmhood/protocol';
import region from '../../../../town/region.json';
import { clock } from '../physics/loop.ts';
import { FOOT, type PlayerBody } from '../physics/playerBody.ts';
import { at, rail } from '../world/rail/railData.ts';
import { builtTown } from '../world/rail/towns.ts';
import { areaKey, boxDistance, type TownBox } from '../world/stream/towns.ts';
import { standAt } from '../world/terrain.ts';
import { me, savedInstead, sendHold, teleport } from '../state.ts';
import { myGame } from '../games/state.ts';
import { timetable } from './timetable.ts';
import { poseAt, type Plan, type Pose } from './plan.ts';
import { carFrame, currentPlans, newAt } from './carPose.ts';
import { carModel } from './models.ts';
import { lineGraph, loadLine } from './lineGraph.ts';
import { boardingRefused, canBoard, within, DOOR_REACH, doorsOpen, lastStop, OPEN, platformSide, rideLost, rideStops, rideView, stationSpot, type RideStop } from './ride.ts';

/** The prompt (X, the gamepad's RB, a tap), a line under the banner, and how dark the picture is. */
export const rideUi = signal({ main: '' as '' | 'on' | 'off', note: '', black: 0 });
/** The prompt's button was pressed (until the player's tick takes it). */
export const ridePress = { main: false };

/** The local player's ride: the train (its call's id; '' when not riding), the car and door they sit by. */
export const trainRide = {
    id: '', car: 0, door: 0,
    /** where a reload puts them: the platform they last stood at */
    home: null as null | { x: number; z: number; yaw: number },
    /** the last station with ground the train stood at (or where they got on) */
    last: '',
    /** the picture is faded out, and our place isn't sent until it comes back (riding: net.ts) */
    hold: false,
    /** the train's heading (yaw: forward is (-sin, -cos)), for the camera */
    yaw: 0,
};

/** Is the local player riding a train? */
export const onTrain = () => trainRide.id !== '';

const towns = region.towns as TownBox[];
const built = (station: string) => station === 'Älmhult' || builtTown(areaKey(station));
/** The station (town) a point is at, by the towns' boxes; '' between them. */
const stationAt = (x: number, z: number) => towns.find((t) => boxDistance(t, x, z) === 0)?.name ?? '';

let callsVersion = -1;
let callsById = new Map<string, Map<string, TrainCall>>();
/** A train's calls at the line's other stations, by station. */
function callsOf(id: string): Map<string, TrainCall> {
    if (callsVersion !== timetable.version) {
        callsVersion = timetable.version;
        callsById = new Map();
        for (const b of timetable.others) for (const c of b.trains) {
            let m = callsById.get(c.id);
            if (!m) callsById.set(c.id, (m = new Map()));
            m.set(b.station, c);
        }
    }
    return callsById.get(id) ?? new Map();
}
const stopsOf = (p: Plan): RideStop[] => rideStops(p.call, callsOf(p.call.id), built);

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

let note = 0;
function say(text: string) { rideUi.note = text; note = 4; }

/** Take the rider off: beside their door on the platform's side, on their feet. */
function alight(b: PlayerBody, p: Plan) {
    const car = p.cars[trainRide.car]!, model = carModel(car.type);
    const d = model.doors[trainRide.door]?.x ?? 0, w = model.width + 0.9;
    const l = carPoint(p, trainRide.car, d, 0, -w), left = l && { x: l.x, y: l.y, z: l.z };
    const r = carPoint(p, trainRide.car, d, 0, w), right = r && { x: r.x, y: r.y, z: r.z };
    if (!left || !right) { lost(); return; }
    const q = platformSide(left, right, platforms()) ? right : left, o = q === right ? left : right;
    // on the platform (above the rail) or the ground, whichever is higher: the body drops onto the slab
    const y = Math.max(standAt(q.x, q.z) ?? q.y, q.y + 0.75);
    b.place(q.x, y, q.z);
    me.yaw = Math.atan2(-(o.x - q.x), -(o.z - q.z));    // facing the train: the camera behind them stands on the platform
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
    trainRide.id = '';
    savedInstead.at = null;
    if (trainRide.hold) sendHold.jump = true;
    trainRide.hold = sendHold.on = false;
    rideUi.black = 0;
}

/**
 * One tick of the ride, before the player's own motion (player/Player.tsx). `can`: no game, flying or
 * bicycle in the way; `jumping`: a jump elsewhere is under way. Returns true while the player rides: then the train carries them.
 */
export function trainStep(b: PlayerBody, can: boolean, jumping: boolean, dt: number): boolean {
    note = Math.max(0, note - dt);
    if (!note && rideUi.note) rideUi.note = '';
    const t = clock.t;
    let main: '' | 'on' | 'off' = '';
    if (trainRide.id) {
        const p = currentPlans().find((q) => q.call.id === trainRide.id);
        if (jumping) { end(); return finish(main, false); }      // a jump elsewhere (the map, the search) takes us off
        if (!can) { lost('Du kliver av tåget'); return finish(main, false); }
        if (!p || !p.cars.length || rideLost(true, !!p.call.canceled, t, p.t1)) { lost(); return finish(main, false); }
        // the plan is made anew when the board changes: a shorter train keeps us in a car it has
        const w = within(trainRide.car, trainRide.door, p.cars.length, (c) => carModel(p.cars[c]!.type).doors.length);
        trainRide.car = w.car; trainRide.door = w.door;
        const posed = !!poseAt(p, t, pose);
        if (rideView(posed, posed ? pose.v : 0) === 'fade') {
            // where nothing is drawn, faster than a train: dark until it is back (and nothing is sent)
            trainRide.hold = sendHold.on = true;
            rideUi.black = Math.min(1, rideUi.black + dt * 2);
            if (posed) seat(b, p, dt);
            return finish(main, true);
        }
        if (trainRide.hold) { trainRide.hold = sendHold.on = false; sendHold.jump = true; }
        savedInstead.at = trainRide.home;
        rideUi.black = Math.max(0, rideUi.black - dt * 2);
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

function finish(main: '' | 'on' | 'off', riding: boolean): boolean {
    if (rideUi.main !== main) rideUi.main = main;
    ridePress.main = false;
    if (!riding && rideUi.black) rideUi.black = 0;
    return riding;
}

/** The rider on their seat (by their door, in the middle of the car), facing the way it goes. */
function seat(b: PlayerBody, p: Plan, dt: number) {
    const car = p.cars[trainRide.car]!, model = carModel(car.type);
    const d = model.doors[trainRide.door]?.x ?? 0;
    const q = carPoint(p, trainRide.car, d + (car.flip ? -1.4 : 1.4), 1.25, 0);
    if (!q) return;
    at(pose.line, pose.head, H);
    trainRide.yaw = Math.atan2(-H.tx, -H.tz);
    b.reset();
    b.moveTo(q.x, q.y + FOOT + 0.02, q.z, dt);
}

/** Not riding: at an open door of a train standing at a station, from where it goes on to one with ground? */
function boardTick(b: PlayerBody): '' | 'on' {
    const f = b.curr;
    for (const p of currentPlans()) {
        if (!poseAt(p, clock.t, pose) || !pose.stand || pose.since == null || pose.until == null) continue;
        at(pose.line, pose.head, H);
        if (Math.hypot(H.x - f.x, H.z - f.z) > p.length + 40) continue;
        if (doorsOpen(pose.since, pose.until) < OPEN) continue;
        const here = stationAt(H.x, H.z), list = stopsOf(p);
        if (!canBoard(list, here)) continue;
        if (here === 'Älmhult') loadLine();     // its run beyond Älmhult's tracks comes with the line
        for (let ci = 0; ci < p.cars.length; ci++) {
            const model = carModel(p.cars[ci]!.type), w = model.width;
            for (let di = 0; di < model.doors.length; di++) for (const side of [-1, 1]) {
                const q = carPoint(p, ci, model.doors[di]!.x, 0, side * w);
                if (!q || Math.abs(q.y - f.y) > 2.5 || Math.hypot(q.x - f.x, q.z - f.z) > DOOR_REACH) continue;
                // nobody in a game gets on: a round starting between the towns would leave them there
                const no = boardingRefused(!!myGame());
                if (no) { if (!rideUi.note) say(no); return ''; }
                if (ridePress.main) {
                    trainRide.id = p.call.id; trainRide.car = ci; trainRide.door = di;
                    trainRide.last = here; trainRide.home = { x: f.x, z: f.z, yaw: me.yaw };
                    trainRide.hold = false;
                    savedInstead.at = trainRide.home;
                    const next = list[list.findIndex((s) => s.station === here) + 1]!;
                    say(`Du åker mot ${next.station}`);
                    return '';
                }
                return 'on';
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
            const model = carModel(p.cars[ci]!.type), w = model.width + 1.2;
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
        ride: { ...trainRide, home: trainRide.home && { ...trainRide.home } }, ui: { main: rideUi.main, note: rideUi.note, black: rideUi.black },
        stops: p ? stopsOf(p) : [],
    };
}
