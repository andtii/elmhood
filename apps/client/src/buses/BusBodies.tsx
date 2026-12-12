// The buses with an inside are solid (bodies.ts), moved each physics tick before the world steps,
// to where the buses' timetable puts them at that tick's time (riding.ts).
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { me } from '../state.ts';
import { onTick } from '../physics/loop.ts';
import { busBodiesTick, dropBusBodies } from './riding.ts';
import { BUSES_OFF } from './store.ts';

export const BusBodies = component((ctx) => {
    const rapier = useRapier();
    const R = rapier.rapier!;
    const off = BUSES_OFF ? () => {} : onTick('pre', (dt, world) => busBodiesTick(R, world, dt, me.position.x, me.position.z));
    ctx.onUnmounted(() => { off(); if (rapier.world) dropBusBodies(); });
    return () => null;
});
