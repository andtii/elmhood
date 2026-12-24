// The refuse truck near the player: drawn as the buses are (vehicles/fleet.ts); what is solid of it: RefuseBody.tsx.
// Its model is made when the first one comes in sight; until then, and on every evening, it costs a look a second.
import { component } from 'sigx';
import { Color, Group } from 'three';
import { LITEST } from '../device.ts';
import { newFrame } from '../buses/frame.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { renderTime } from '../physics/loop.ts';
import { environment } from '../sky/environment.ts';
import { RoadBeams, lightsOn } from '../sky/headlights.ts';
import { light } from '../sky/materials.ts';
import { TRUCK } from '@elmhood/protocol';
import { busGroundAhead } from '../buses/ground.ts';
import { me } from '../state.ts';
import { Fleet, NEAR } from '../vehicles/fleet.ts';
import { BRAKING, DRIVING, NIGHT, TO_LEFT, TO_RIGHT, vehicleMaterial } from '../vehicles/material.ts';
import { BUS, newRide, ride, type Springs } from '../vehicles/ride.ts';
import { TruckLights, sideAt } from './lights.ts';
import { refuseModel, type RefuseModel } from './model.ts';
import { backs, followTruck, truckAt } from './state.ts';

/** It is drawn within this distance (m), as the buses are. */
const VIEW = 650;
const PAINT = new Color(1, 1, 1);

/** (null until the first one has come in sight) */
export let model: RefuseModel | null = null;

export const RefuseTruck = component((ctx) => {
    const root = new Group(), at = new Group();
    root.name = 'refuse';
    root.add(at);
    let fleet: Fleet | null = null, beam: RoadBeams | null = null, lights: TruckLights | null = null, springs: Springs = BUS, was = 0, drawn = false;
    const fr = newFrame(), r = newRide();

    useTimedFrame('sopbilen', () => {
        const p = me.position, t = renderTime() ?? serverNow();
        followTruck(p.x, p.z);
        const d = truckAt(t, fr) ? Math.hypot(fr.x - p.x, fr.z - p.z) : Infinity;
        if (d < VIEW) {
            if (!fleet) {
                const m = model ??= refuseModel();
                springs = { ...BUS, base: m.axles[1] - m.axles[0], r: m.wheelR };
                root.add((fleet = new Fleet('refuse', [m.body], vehicleMaterial, { near: 1, far: 1 })).root);
                root.add((beam = new RoadBeams(1)).mesh);
                at.add((lights = new TruckLights(LITEST)).root);
            }
            const tail = backs(fr), v = tail ? -fr.v : fr.v, dark = lightsOn(light.night, light.grey, Math.max(environment.rain, environment.snowfall, environment.fog));
            at.position.set(fr.x, fr.y, fr.z);
            at.rotation.set(fr.slope, fr.yaw, 0, 'YXZ');
            at.updateMatrix();
            ride(r, springs, t, fr.x, fr.z, fr.yaw, v, fr.y, fr.slope);
            fleet.under(at.matrix, model!, d);
            if (light.night > 0.05) beam!.push(at.matrix, TRUCK / 2, fr.y, fr.slope, (a) => busGroundAhead(fr.x, fr.z, fr.yaw, a));
            lights!.show(t, light.night, dark, fr.v < 0.3);
            const brakes = fr.v < 0.05 || fr.v < was - 0.004;
            was = fr.v;
            // (its turning lights and the blinkers go by the same lamps: one side and then the other, always)
            fleet.push(0, d < NEAR * 1.5, at.matrix, PAINT, r.spin, r.steer, DRIVING + (sideAt(t) ? TO_RIGHT : TO_LEFT) + (dark ? NIGHT : 0) + (brakes ? BRAKING : 0), 0, r.up, r.pitch, r.roll, 0.37);
        } else lights?.hide();
        if (d < VIEW || drawn) { fleet?.flush(); beam?.flush(); }
        drawn = d < VIEW;
    });

    ctx.onUnmounted(() => { fleet?.dispose(); beam?.dispose(); lights?.dispose(); });
    return () => <primitive object={root} />;
});
