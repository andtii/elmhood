// The monster trucks in the world: standing at their track, left somewhere, or driven (by us or by
// others), wherever the car fleet says they are (taxi/taxis.ts). Their wheels turn with the speed and steer, the front
// ones and, against them, the rear; the body squats and dives on its springs, one's own sinks as it lands (feel.ts). On
// the track the wheels press ruts and throw up earth and dust. Two draws a truck, and two for all that flies.
import { component } from 'sigx';
import { Euler, Group, Matrix4, Quaternion, Vector3 } from 'three';
import { wrapAngle } from '@elmhood/protocol';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { bikes } from '../bikes/store.ts';
import { environment } from '../sky/environment.ts';
import { Beams, beamGeometry, lightsOn } from '../sky/headlights.ts';
import { light } from '../sky/materials.ts';
import { mine, taxis } from '../taxi/taxis.ts';
import { underCar } from '../world/contact.ts';
import { heightAt } from '../world/terrain.ts';
import { inFrame, onTrackArea, TRUCK_BAYS } from './depot.ts';
import { LOOKS, WHEEL, makeTruck, type TruckMesh } from './model.ts';
import { ruts } from './ruts.ts';
import { Spray } from './spray.ts';
import { heightOn } from './track.ts';
import { drawnFeel, truckFeel, type Drawn } from './feel.ts';

/** Drawn this near, and its dust and marks (m). */
const VIEW = 400, DUST = 130;
const PLACES = [-WHEEL.along, WHEEL.along].flatMap((along) => [-WHEEL.side, WHEEL.side].map((side) => ({ along, side })));
const SHADE = { width: 2.7, len: 5 };

type Truck = TruckMesh & { roll: number; feel: Drawn; /** how each wheel last stood: over the ground (m), at most, since it left it */ up: number[]; seen: boolean };

export const Trucks = component((ctx) => {
    const root = new Group(), spray = new Spray(), beams = new Beams(beamGeometry(2.6), TRUCK_BAYS.length);
    root.add(spray.mesh, spray.puffs.points, beams.mesh);
    const trucks = new Map<number, Truck>();
    TRUCK_BAYS.forEach((b, i) => {
        const t: Truck = { ...makeTruck(LOOKS[i % LOOKS.length]!), roll: 0, feel: { v: 0, yaw: b.yaw, squat: 0, steer: 0 }, up: [0, 0, 0, 0], seen: false };
        t.group.visible = false;
        root.add(t.group);
        trucks.set(b.id, t);
    });
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(), at = new Vector3(), one = new Vector3(1, 1, 1);
    let settle = 0;

    useTimedFrame('monstertruck', (_, dt) => {
        for (const t of trucks.values()) t.group.visible = false;
        const { list, n } = taxis(performance.now()), p = me.position, snowy = environment.snowCover > 0.25, dry = snowy ? 0.8 : Math.max(0.06, 1 - environment.wetness * 1.6);
        const lit = lightsOn(light.night, light.grey, environment.rain + environment.snowfall);
        for (let i = 0; i < n; i++) {
            const c = list[i]!, t = c.kind === 'monster' ? trucks.get(c.id) : undefined, d = Math.hypot(c.x - p.x, c.z - p.z);
            if (!t || d > VIEW) { if (t) t.seen = false; continue; }
            const own = c.id === bikes.mine;
            if (!t.seen) { t.feel.v = c.v; t.feel.yaw = c.yaw; t.up.fill(0); t.seen = true; }
            drawnFeel(t.feel, dt, c.v, wrapAngle(c.yaw - t.feel.yaw), c.yaw);
            t.roll -= (c.v * dt) / WHEEL.r;
            t.group.position.set(c.x, c.y, c.z);
            t.group.rotation.set(c.pitch, c.yaw, 0, 'YXZ');
            t.group.updateMatrixWorld();
            if (!(mine.hidden && own)) {
                t.group.visible = true;
                const { live } = t.material;
                live.body.value.set(own ? truckFeel.dip : 0, own ? truckFeel.lean : 0, t.feel.squat, 0);
                live.lamps.value = c.driven && lit ? 1 : c.brake ? 0.5 : 0;
                live.snow.value = c.driven ? 0 : 0.9;
                PLACES.forEach((w, k) => t.wheels.setMatrixAt(k, m.compose(at.set(w.side, WHEEL.r, w.along), q.setFromEuler(e.set(t.roll, t.feel.steer * (w.along < 0 ? 1 : -0.6), 0, 'YXZ')), one)));
                t.wheels.instanceMatrix.needsUpdate = true;
                underCar(t.group.matrixWorld, SHADE, d, root);
                if (c.driven && !own && light.night > 0.05 && d < 90) beams.push(t.group.matrixWorld);
            }
            if (d > DUST || !onTrackArea(c.x, c.z, 1.5)) { t.up.fill(0); continue; }
            // on the track: marks and earth from each wheel that is on the ground, a cloud where one comes down
            const speed = Math.abs(c.v), way = Math.sign(c.v) || 1, bx = Math.sin(c.yaw) * way, bz = Math.cos(c.yaw) * way, digs = Math.min(1, speed / 11) * 0.5 + Math.min(0.5, Math.abs(t.feel.squat) * 7) + Math.min(0.4, Math.abs(t.feel.steer) * speed * 0.06);
            PLACES.forEach((w, k) => {
                at.set(w.side, 0, w.along).applyMatrix4(t.group.matrixWorld);
                const g = heightAt(at.x, at.z), f = inFrame(at.x, at.z);
                if (g === null) return;
                const ground = g + heightOn(f.a, f.b), up = at.y - ground, was = t.up[k]!;
                if (was > 0.4 && up < 0.25) { spray.burst(at.x, ground, at.z, Math.min(7, 2 + was * 3), dry); }
                // (up in the air it remembers how high it has been)
                t.up[k] = up > 0.25 ? Math.max(was, up) : 0;
                if (up > 0.25 || speed < 0.4) return;
                ruts.press(at.x, at.z, c.yaw, t.roll * WHEEL.r, 0.75 + 0.25 * digs);
                if (speed > 2 && Math.random() < dt * 34) spray.dig(at.x + bx * 0.6, ground, at.z + bz * 0.6, bx, bz, speed, digs, dry);
            });
        }
        if ((settle += dt) > 0.5) { settle = 0; ruts.settle(); }
        const from = environment.windDirection * Math.PI / 180, wind = Math.min(5, environment.wind * 0.35);
        spray.draw(Math.min(dt, 0.05), -Math.sin(from) * wind, Math.cos(from) * wind, snowy);
        beams.flush();
    });
    ctx.onUnmounted(() => { for (const t of trucks.values()) t.dispose(); spray.dispose(); beams.dispose(); });
    return () => <primitive object={root} />;
});
