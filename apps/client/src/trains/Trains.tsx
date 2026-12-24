// Trains moving through Älmhult. Every client computes the same positions from the shared
// timetable and the server clock (see plan.ts): no per-frame network traffic. The cars are drawn by
// fleet.ts, doors, bogies, wheels, lamps and displays and all; here it is worked out what each does
// this frame. At the platform the doors slide open a few seconds after the stop and close, after the
// door signal, before leaving.
import { hashString } from '@elmhood/protocol';
import { component } from 'sigx';
import { Frustum, Matrix4, Sphere } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { at } from '../world/rail/railData.ts';
import { me } from '../state.ts';
import { carShown, followLine } from './lineGraph.ts';
import { FOLLOWED } from './line.ts';
import { serverNow, startTimetable } from './timetable.ts';
import { poseAt, type Plan, type Pose } from './plan.ts';
import { besideCar, bogieTurn, carFrame, currentPlans, newAt } from './carPose.ts';
import { renderTime } from '../physics/loop.ts';
import { buildingUniforms } from '@elmhood/town-kit';
import { SEEN } from './inside/rooms.ts';
import { TrainPeople } from './inside/people.ts';
import { signText } from './inside/sign.ts';
import { doorSide, type Side } from './doorSide.ts';
import { doorSignal } from './doorSignal.ts';
import { doorsOpen } from './ride.ts';
import { seatOf, trainRide } from './riding.ts';
import { NEAR, TrainFleet, type Motion } from './fleet.ts';
import { GLOW, TrainGlow, hasWindows } from './glow.ts';
import { carModel } from './modelWorker.ts';
import { light } from '../sky/materials.ts';
import { rowFor } from './cars/atlas.ts';
import { HOLLOW, LIT, RED, WHITE } from './cars/material.ts';
import { WHEEL_R } from './cars/shapes.ts';

const AROUND = 60;      // cars this near the camera are drawn wherever it looks: their shadows may show

export const Trains = component((ctx) => {
    startTimetable();
    const fleet = new TrainFleet(), glow = new TrainGlow(fleet.root);
    const people = new TrainPeople(fleet.root);
    const signalled = new Set<string>();
    const pose: Pose = { line: null!, head: 0, v: 0, flipped: false };
    const A = newAt(), B = newAt(), M = newAt();
    const m4 = new Matrix4(), view = new Matrix4();
    const seen = new Frustum(), ball = new Sphere();
    const o: Motion = { spin: 0, front: 0, rear: 0, right: 0, left: 0, lamps: 0, row: 0, seed: 0 };
    /** what is worked out once for each plan: a number of its own, and the doors' side at each stop */
    const known = new WeakMap<Plan, { seed: number; side: Side | null; line: unknown }>();

    let looked = 0;
    useTimedFrame('tåg', ({ camera }) => {
        // beyond Älmhult's tracks the line comes, and trains on it (lineGraph.ts)
        if (++looked % 60 === 0) followLine(me.position.x, me.position.z);
        const plans = currentPlans();
        // the physics sim time of this frame (train colliders are there), else the server clock
        const t = renderTime() ?? serverNow();
        const mx = me.position.x, mz = me.position.z;
        const eye = camera.position;
        seen.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        const dark = buildingUniforms.uNight.value > 0.15;
        for (const pl of plans) {
            if (!poseAt(pl, t, pose)) continue;
            const l = pose.line;
            at(l, Math.max(0, Math.min(l.len, pose.head - pl.length / 2)), A);
            const far = Math.hypot(A.x - mx, A.z - mz);
            if (far > FOLLOWED + pl.length) continue;
            let k = known.get(pl);
            if (!k) known.set(pl, (k = { seed: (hashString(pl.call.ident) % 997) / 997, side: null, line: null }));
            // doors: open 4 s after stopping, signal and close 8 s before leaving
            let open = 0;
            if (pose.stand && pose.since != null && pose.until != null) {
                // (where the arriving train is the departing one from now on, they stay open)
                open = doorsOpen(pose.since, pose.stays ? Infinity : pose.until);
                if (!pose.stays && pose.until < 8000 && pose.since > 6000 && !signalled.has(pl.call.id)) { signalled.add(pl.call.id); doorSignal(far); }
                if (pose.until > 9000) signalled.delete(pl.call.id);
                if (!k.side || k.line !== l) { k.side = doorSide(l, pose.head - pl.length / 2); k.line = l; }
            }
            const last = pl.cars.length - 1;
            let sign: string | null = null;
            const ridden = pl.call.id === trainRide.id;   // the one we ride is drawn wherever it is
            pl.cars.forEach((car, ci) => {
                const f = carFrame(l, pose.head, car, m4, A, B);
                if (!f) return;
                const x = m4.elements[12]!, y = m4.elements[13]!, z = m4.elements[14]!;
                if (!ridden && !carShown(x, z)) return;
                const away = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
                ball.center.set(x, y + 2, z); ball.radius = car.len / 2 + 1;
                if (away > AROUND && !seen.intersectsSphere(ball)) return;
                const near = away < NEAR + car.len / 2;
                if (light.night > 0.05 && away < GLOW + car.len / 2) {
                    const model = carModel(car.type);
                    if (model && hasWindows(car.type)) glow.car(m4, model);
                    if (model && ci === 0 && !car.flip) glow.head(m4, car.type, model, eye);
                }
                const flip = car.flip, turn = f.s1 / WHEEL_R;
                o.spin = (flip ? -turn : turn) % (Math.PI * 6);   // (three turns: a loco's larger wheels turn two)
                at(l, f.s1, M, A.i); const ahead = bogieTurn(m4, M.tx, M.tz, flip);
                at(l, f.s2, M, 0); const behind = bogieTurn(m4, M.tx, M.tz, flip);
                o.front = flip ? behind : ahead; o.rear = flip ? ahead : behind;
                const right = k!.side === 'left' ? 0 : open, left = k!.side === 'right' ? 0 : open;
                o.right = flip ? left : right; o.left = flip ? right : left;
                // white ahead, red behind
                o.lamps = (ci === 0 && !flip ? WHITE : 0) + (ci === last ? RED : 0) + (dark ? LIT : 0);
                o.row = near ? rowFor(pl.call.to, car.number) : 0;
                o.seed = k!.seed;
                // a standing train beside the camera, or the one we ride: what is in its cars (made a little before; never for one that only passes)
                const room = near && !pl.call.pass ? fleet.room(car.type) : null, beside = room && (pose.stand || ridden) ? besideCar(m4, eye, car.len) : Infinity;
                if (room && beside < SEEN) { 
                    o.lamps += HOLLOW;
                    // (the displays inside say the next stop, the one outside where it goes)
                    const outside = o.row;
                    o.row = rowFor(sign ??= signText(pl, t), ''); room.push(m4, o); o.row = outside;
                    people.push(pl, ci, car, k!.seed, m4, beside, t, (seat) => seatOf(pl.call.id, ci, seat));
                }
                fleet.push(car.type, near, m4, o);
                if (o.lamps >= HOLLOW) fleet.glass(car.type, m4, o);
            });
        }
        fleet.flush();
        glow.flush(light.night);
        people.flush();
    });

    ctx.onUnmounted(() => { people.dispose(); glow.dispose(); fleet.dispose(); });
    return () => <primitive object={fleet.root} />;
});
