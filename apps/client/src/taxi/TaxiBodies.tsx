// The taxis are solid: those standing, and those others drive (one's own is moved by car.ts and in nobody's way).
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { bikes } from '../bikes/store.ts';
import { onTick } from '../physics/loop.ts';
import { me } from '../state.ts';
import { CarBodies, RANGE } from '../traffic/carBodies.ts';
import { carMatrix } from '../traffic/Cars.tsx';
import { TAXI, carModels } from '../traffic/models.ts';
import { taxis } from './taxis.ts';
import { standing } from '../start/standing.ts';

export const TaxiBodies = component((ctx) => {
    const rapier = useRapier(), cars = new CarBodies(rapier.rapier!);
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), one = new Vector3(1, 1, 1);
    const off = onTick('pre', (dt, world) => {
        if (!standing.on) return;   // (the first one builds every car's model, and the ground comes first)
        const { list, n } = taxis(performance.now()), p = me.position;
        cars.begin();
        for (let i = 0; i < n; i++) {
            const t = list[i]!;
            if (t.id === bikes.mine || Math.hypot(t.x - p.x, t.z - p.z) > RANGE) continue;
            cars.put(world, t.id, () => carModels()[TAXI]!, carMatrix(t, t, m, q, e, v, one), dt, false);
        }
        cars.end(world);
    });
    ctx.onUnmounted(() => { off(); cars.clear(rapier.world ?? null); });
    return () => null;
});
