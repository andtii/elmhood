// Car traffic, drawn (docs/design/traffic.md). The server simulates the cars and sends each car's
// motion segment when it changes (store.ts); every frame each car's pose comes from its segment
// at the frame's sim time, so all players see the same car in the same place, with its
// wheels turned and its body on its springs (vehicles/ride.ts). No allocation per frame.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useTimedFrame } from '../meter/timing.ts';
import { Color, Euler, Group, Matrix4, Quaternion, Vector3 } from 'three';
import { BRAKE, LEFT, RIGHT, type CarPose } from '@elmhood/traffic';
import { me, teleport } from '../state.ts';
import { serverNow, startTimetable } from '../trains/timetable.ts';
import { renderTime } from '../physics/loop.ts';
import { environment } from '../sky/environment.ts';
import { BRAKE_GLARE, Beams, Glare, TAIL_GLARE, beamGeometry, lightsOn, pointsAt } from '../sky/headlights.ts';
import { light } from '../sky/materials.ts';
import { traffic, startTraffic, followPlayer } from './store.ts';
import { AXLES, TAXI, besideOf, carFleet, carModels, modelOf, paintOf, seedOf, type CarModel } from './models.ts';
import { CAR_WORDS, RARE, SEEN_AT, RareFleets, rareModel, rareOf, rareReady } from './rare.ts';
import { sightings } from '../sightings.ts';
import { MID, levelAt } from '../vehicles/fleet.ts';
import { LITE } from '../device.ts';
import { COLD, Exhaust, SEEN } from '../vehicles/exhaust.ts';
import { BRAKE_LAMP, RED_LAMP, WHITE_LAMP, mirrored, streaks } from '../sky/streaks.ts';
import { BEHIND, BESIDE, BRAKING, DRIVING, FARE, NIGHT, TO_LEFT, TO_RIGHT, uWipe } from '../vehicles/material.ts';
import { CAR, newRide, ride, type Ride } from '../vehicles/ride.ts';
import { carGround, newGround, type Ground } from './ground.ts';
import { pruneHeights } from './heights.ts';
import { bikes } from '../bikes/store.ts';
import { rideView } from '../rideview/state.ts';
import { isCarId } from '../taxi/carIds.ts';
import { carIn, mine, taxis } from '../taxi/taxis.ts';

/** Draw cars within this distance of the player (m); the server sends the 3×3 tiles around us. */
const VIEW = 420;
/** The few rare cars are drawn with all they have out to this distance (m). */
const RARE_NEAR = LITE ? 45 : 80;
/** Indicators: on and off for this long each (ms). */
const BLINK_MS = 400;
/** Headlights light the road within this distance of the player (m). */
const BEAM = 130;
/** The wheels turn and the body sways within this distance (m). */
const LIVELY = 110;
/** Tail lamps glow within this distance (m). */
const TAIL = 260;
const SIDES = [-1, 1] as const;
/** The taxis' yellow: one tells them from the town's own. */
const TAXI_PAINT = new Color('#f2b705');

/** A car's world matrix from its pose and the road under it (wheels on the road, pitched with it). */
export function carMatrix(p: Pick<CarPose, 'x' | 'z' | 'yaw'>, g: Ground, out: Matrix4, q: Quaternion, e: Euler, v: Vector3, s: Vector3): Matrix4 {
    e.set(g.pitch, p.yaw, 0, 'YXZ');
    q.setFromEuler(e);
    v.set(p.x, g.y, p.z);
    return out.compose(v, q, s);
}

const sawCar = sightings('elmhood:rare-cars', RARE, CAR_WORDS);

export const Cars = component((ctx) => {
    const three = useThree();
    startTimetable();
    startTraffic();
    const root = new Group();
    root.name = 'traffic';
    const models = carModels(), fleet = carFleet();
    root.add(fleet.root);
    const beams = new Beams(beamGeometry(2.2), 64);
    const glare = new Glare();
    const exhaust = new Exhaust();
    root.add(beams.mesh, glare.points, exhaust.points);
    /** how each car near us rides */
    const rides = new Map<number, Ride>(), still = newRide();
    /** the level each car was drawn at (vehicles/fleet.ts) */
    const levels = new Map<number, number>();
    const springOf = (m: CarModel) => ({ ...CAR, base: m.len * AXLES * 2, r: m.wheelR });
    const springs = models.map(springOf), rareSprings: (ReturnType<typeof springOf> | undefined)[] = [];
    const rares = new RareFleets((f) => root.add(f.root)), seen = new Vector3();

    const pose: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
    const ground = newGround();
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), one = new Vector3(1, 1, 1);
    let frames = 0, looked = 0;

    useTimedFrame('trafik', (_s, dt) => {
        // which town's cars: looked at about once a second (area.ts)
        if (++looked % 60 === 0) followPlayer(me.position.x, me.position.z);
        const view = traffic.view;
        const rt = renderTime();
        const t = rt !== null && Number.isFinite(rt) ? rt : serverNow();
        // indicators blink on the server clock, so every client blinks a car's in step
        const blink = Math.floor(t / BLINK_MS) % 2 === 0;
        const dark = lightsOn(light.night, light.grey, Math.max(environment.rain, environment.snowfall, environment.fog));
        const cold = environment.airTemperature < COLD;
        const wet = Math.max(environment.rain, environment.snowfall * 0.6);
        // faster the harder it rains
        uWipe.value.y = wet > 0.05 ? 1 : 0;
        uWipe.value.x = (uWipe.value.x + dt * (3 + 3 * wet)) % (2000 * Math.PI);
        const cam = three.camera.position, roadWet = Math.max(environment.wetness, environment.rain * 0.9);
        const px = me.position.x, pz = me.position.z;
        const inRoad = streaks();
        inRoad.now(light.night, roadWet, environment.snowCover);
        /** Car `id` as `pose` and `ground` have it: `lit` its signals, `driven`: somebody is in it, `fare`: and in the back seat, `beside`: and beside the driver, `behind`: and behind them. */
        const draw = (id: number, rare: number, type: number, paint: Color, seed: number, lit: number, driven: boolean, fare = false, beside = false, behind = false) => {
            const dx = pose.x - px, dz = pose.z - pz, model = rare < 0 ? models[type]! : rareModel(rare);
            carMatrix(pose, ground, m, q, e, v, one);
            const d2 = dx * dx + dz * dz;
            let r = still;
            if (d2 < LIVELY * LIVELY) {
                r = rides.get(id) ?? newRide();
                if (r.fresh) rides.set(id, r);
                ride(r, rare < 0 ? springs[type] : rareSprings[rare] ??= springOf(model), t, pose.x, pose.z, pose.yaw, pose.v, ground.y, ground.pitch);
            }
            const lamps = !driven ? 0 : DRIVING + (fare ? FARE : 0) + (beside ? BESIDE : 0) + (behind ? BEHIND : 0) + (dark ? NIGHT : 0) + (lit & BRAKE ? BRAKING : 0) + (blink && lit & LEFT ? TO_LEFT : 0) + (blink && lit & RIGHT ? TO_RIGHT : 0);
            const level = rare < 0 ? levelAt(d2, levels.get(id)) : levelAt(d2, levels.get(id), MID, RARE_NEAR);
            levels.set(id, level);
            (rare < 0 ? fleet : rares.of(rare)).push(type, level, m, paint, r.spin, r.steer, lamps, 0, r.up, r.pitch, r.roll, seed);
            fleet.under(m, model, Math.sqrt(d2));
            if (rare >= 0 && d2 < SEEN_AT * SEEN_AT) {
                seen.set(pose.x, ground.y + 0.7, pose.z).project(three.camera);
                if (seen.z < 1 && Math.abs(seen.x) < 0.85 && Math.abs(seen.y) < 0.85) sawCar(rare);
            }
            if (!driven) return;
            if (cold && (rare < 0 || RARE[rare]!.exhaust) && d2 < SEEN * SEEN) {
                v.set(model.width * -0.3, 0.3, model.len / 2).applyMatrix4(m);
                exhaust.add(v.x, v.y, v.z, pose.yaw, pose.v, t, id);
            }
            if (dark && d2 < BEAM * BEAM) {
                mirrored(inRoad, m, model.headlamp[0], model.headlamp[1], -model.len / 2, cam, WHITE_LAMP);
                mirrored(inRoad, m, model.tail[0], model.tail[1], model.tail[2], cam, lit & BRAKE ? BRAKE_LAMP : RED_LAMP);
            }
            if (dark) {
                // (the one we drive lights the town itself: flashlight/state.ts)
                if (light.night > 0.05 && d2 < BEAM * BEAM && id !== bikes.mine && id !== carIn.id) beams.push(m);
                // the glare of lamps that point our way (-z is forward)
                if (pointsAt(pose.x, pose.z, pose.yaw, cam.x, cam.z)) {
                    const [hx, hy, hz] = model.headlamp;
                    for (const sx of SIDES) { v.set(sx * hx, hy, hz - 0.05).applyMatrix4(m); glare.add(v.x, v.y, v.z); }
                } else if (d2 < TAIL * TAIL && pointsAt(pose.x, pose.z, pose.yaw + Math.PI, cam.x, cam.z)) {
                    // and of its tail lamps, seen from behind
                    const [tx, ty, tz] = model.tail;
                    for (const sx of SIDES) { v.set(sx * tx, ty, tz + 0.05).applyMatrix4(m); glare.add(v.x, v.y, v.z, lit & BRAKE ? BRAKE_GLARE : TAIL_GLARE); }
                }
            }
        };
        if (view) for (const id of view.cars.keys()) {
            if (!view.pose(id, t, pose)) continue;
            const dx = pose.x - px, dz = pose.z - pz;
            if (dx * dx + dz * dz > VIEW * VIEW) continue;
            if (!carGround(id, pose, ground)) continue;
            const rare = rareOf(pose.kind, id), type = rare < 0 ? modelOf(pose.kind, id) : 0;
            if (rare >= 0 && !rareReady(rare)) continue;
            draw(id, rare, type, rare < 0 ? paintOf(pose.kind, id) : RARE[rare]!.paint, seedOf(pose.kind, id), view.signals(id, pose.v), true, false, type !== TAXI && besideOf(pose.kind, id));
        }
        // the taxis: in their rank, left somewhere, or with a player in them (taxi/)
        const cabs = taxis(performance.now());
        for (let i = 0; i < cabs.n; i++) {
            const c = cabs.list[i]!;
            if (c.kind !== 'taxi') continue;   // (a monster truck is drawn by monster/Trucks.tsx)
            if ((c.x - px) ** 2 + (c.z - pz) ** 2 > VIEW * VIEW || (c.id === bikes.mine && mine.hidden) || (c.id === carIn.id && !rideView.on)) continue;
            pose.x = c.x; pose.z = c.z; pose.yaw = c.yaw; pose.v = c.v; pose.kind = 0; pose.len = models[TAXI]!.len;
            ground.y = c.y; ground.pitch = c.pitch;
            draw(c.id, -1, TAXI, TAXI_PAINT, (c.id % 9973) / 9973, c.brake ? BRAKE : 0, c.driven, c.fare || c.seats[2]! > 0, c.seats[0]! > 0, c.seats[1]! > 0);
        }
        fleet.flush();
        rares.flush();
        beams.flush();
        glare.flush(light.night);
        exhaust.flush();
        if (++frames % 600 === 0) {
            pruneHeights();
            for (const id of rides.keys()) if (!view?.cars.has(id) && !isCarId(id)) rides.delete(id);
            for (const id of levels.keys()) if (!view?.cars.has(id) && !isCarId(id)) levels.delete(id);
        }
    });

    // dev builds: lets the headless traffic check read where this client shows each car
    if (import.meta.env.DEV) {
        (window as unknown as { __traffic: unknown }).__traffic = {
            traffic,
            /** every known car at server time t (default now): [id, x, z, yaw, v] */
            cars(t?: number): (number | string)[][] {
                const view = traffic.view;
                if (!view) return [];
                const out: (number | string)[][] = [];
                const p: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
                for (const id of view.cars.keys()) if (view.exact(id, t ?? serverNow(), p)) out.push([id, p.x, p.z, p.yaw, p.v, JSON.stringify(view.cars.get(id)!.seg)]);
                return out;
            },
            serverNow,
            teleport,
            /** a car's current segment and cursor (debugging) */
            seg(id: number) { const c = traffic.view?.cars.get(id); return c ? { seg: c.seg, cur: c.cur, d: c.d } : null; },
        };
    }

    ctx.onUnmounted(() => {
        root.remove(fleet.root);
        rares.dispose();
        beams.dispose();
        glare.dispose();
        exhaust.dispose();
    });
    return () => <primitive object={root} />;
});
