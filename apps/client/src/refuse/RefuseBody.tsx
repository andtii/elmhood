// The refuse truck as a solid thing that moves, as a car is (traffic/carBodies.ts), but for when it backs (rules.ts).
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Group } from 'three';
import { newFrame } from '../buses/frame.ts';
import { clock, onTick } from '../physics/loop.ts';
import { me } from '../state.ts';
import { CarBodies, RANGE } from '../traffic/carBodies.ts';
import { model } from './RefuseTruck.tsx';
import { solidTo } from './rules.ts';
import { backs, truckAt } from './state.ts';

export const RefuseBody = component((ctx) => {
    const rapier = useRapier(), cars = new CarBodies(rapier.rapier!), f = newFrame(), at = new Group();
    let solid = false;
    const off = onTick('pre', (_dt, world) => {
        const p = me.position;
        cars.begin();
        if (model && truckAt(clock.t, f) && Math.hypot(f.x - p.x, f.z - p.z) < RANGE) {
            solid = solidTo(backs(f), f.x, f.z, f.yaw, p.x, p.z, solid);
            if (solid) {
                at.position.set(f.x, f.y, f.z);
                at.rotation.set(f.slope, f.yaw, 0, 'YXZ');
                at.updateMatrix();
                cars.put(world, 1, () => model!, at.matrix, (clock.t - clock.prev) / 1000, clock.snapped);
            }
        } else solid = false;
        cars.end(world);
    });
    ctx.onUnmounted(() => { off(); cars.clear(rapier.world ?? null); });
    return () => null;
});
