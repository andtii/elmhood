// Draws what the vehicles leave in the air behind them (exhaust.ts), once every car and bus has said what.
import { component } from 'sigx';
import { AFTER_ALL, useTimedFrame } from '../meter/timing.ts';
import { thrown } from './exhaust.ts';

export const Thrown = component(() => {
    useTimedFrame('trafik', () => thrown.flush(), AFTER_ALL);
    return () => <primitive object={thrown.points} />;
});
