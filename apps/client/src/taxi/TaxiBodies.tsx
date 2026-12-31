// The taxis and the monster trucks are solid: those standing, and those others drive (one's own is moved by car.ts and in nobody's way, nor is the one a friend drives one in).
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { bikes } from '../bikes/store.ts';
import { onTick } from '../physics/loop.ts';
import { me } from '../state.ts';
import { CarBodies, RANGE } from '../traffic/carBodies.ts';
import { carMatrix } from '../traffic/Cars.tsx';
import { TAXI, carModels, carsMade } from '../traffic/models.ts';
import { SPECS, carIn, taxis } from './taxis.ts';

/** A monster truck's solid: its own size, as it is drawn (monster/model.ts). */
const TRUCK_BOX = { width: SPECS.monster.halfWid * 2, height: 3.1, len: SPECS.monster.halfLen * 2 };
const truckBox = () => TRUCK_BOX;

export const TaxiBodies = component((ctx) => {
    const rapier = useRapier(), cars = new CarBodies(rapier.rapier!);
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), one = new Vector3(1, 1, 1);
    const off = onTick('pre', (dt, world) => {
        if (!carsMade()) return;   // (Rest.tsx has them made, in parts, once there is ground)
        const { list, n } = taxis(performance.now()), p = me.position;
        cars.begin();
        for (let i = 0; i < n; i++) {
            const t = list[i]!;
            if (t.id === bikes.mine || t.id === carIn.id || Math.hypot(t.x - p.x, t.z - p.z) > RANGE) continue;
            cars.put(world, t.id, t.kind === 'monster' ? truckBox : () => carModels()[TAXI]!, carMatrix(t, t, m, q, e, v, one), dt, false);
        }
        cars.end(world);
    });
    ctx.onUnmounted(() => { off(); cars.clear(rapier.world ?? null); });
    return () => null;
});
