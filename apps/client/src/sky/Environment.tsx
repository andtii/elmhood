// Keeps `environment` (environment.ts) up to date: mounted first in the canvas, so whatever reads
// it in a frame reads this frame's.
import { component } from 'sigx';
import { useFrame } from '@sigx/three';
import { startTimetable } from '../trains/timetable.ts';
import { startWeather, updateEnvironment } from './environment.ts';

export const EnvironmentTick = component(() => {
    startTimetable();   // the server's clock
    startWeather();
    updateEnvironment(0);
    useFrame((_, dt) => updateEnvironment(dt));
    return () => null;
});
