// Draws the lamps of cars and buses in a wet road (sky/streaks.ts), once every one of them has said where its lamps are.
import { component } from 'sigx';
import { AFTER_ALL, useTimedFrame } from '../meter/timing.ts';
import { streaks } from '../sky/streaks.ts';

export const WetLamps = component(() => {
    const lamps = streaks();
    useTimedFrame('trafik', () => lamps.flush(), AFTER_ALL);
    return () => <primitive object={lamps.mesh} />;
});
