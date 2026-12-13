// Keeps `environment` (environment.ts) up to date: mounted first in the canvas, so whatever reads
// it in a frame reads this frame's.
import { component } from 'sigx';
import { newPicture } from '../kuller/bones.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { startTimetable } from '../trains/timetable.ts';
import { startWeather, updateEnvironment } from './environment.ts';

export const EnvironmentTick = component(() => {
    startTimetable();   // the server's clock
    startWeather();
    updateEnvironment(0);
    useTimedFrame('himmel', (_, dt) => { newPicture(); updateEnvironment(dt); });
    return () => null;
});
