import { expect, it } from 'vitest';
import { readPos, writePos } from './pos.ts';

it('what is written is read back, to the decimetre and the hundredth', () => {
    for (const p of [{ x: 74, z: -60, yaw: 1.5, pitch: -0.15 }, { x: -4888.3, z: 9102.7, yaw: -3.14, pitch: 1.2 }, { x: 0, z: 0.4, yaw: 0, pitch: 0 }, { x: 1, z: 2, yaw: 3 }, { x: 1.5, z: -2 }]) expect(readPos(writePos(p))).toEqual(p);
    expect(writePos({ x: 74.04, z: -60.06, yaw: 1.504, pitch: -0.149 })).toBe('74.0,-60.1,1.50,-0.15');
    // the short way round, and never a minus before nothing
    expect(writePos({ x: -0.01, z: -0.04, yaw: 2 * Math.PI, pitch: -0.001 })).toBe('0.0,0.0,0.00,0.00');
    expect(writePos({ x: 1, z: 1, yaw: 7 })).toBe('1.0,1.0,0.72');
});

it('links from before are read as ever, and what says no place is none', () => {
    expect(readPos('74,-60')).toEqual({ x: 74, z: -60 });
    expect(readPos('74,-60,1.5')).toEqual({ x: 74, z: -60, yaw: 1.5 });
    for (const no of [null, undefined, '', '74', '74,', ',', 'a,b', '74,-60,x', '74,-60,1,', '1,Infinity']) expect(readPos(no), `${no}`).toBeNull();
});

it('nobody looks farther up or down than one can', () => {
    expect(readPos('1,2,0,9')!.pitch).toBe(1.2);
    expect(readPos('1,2,0,-9')!.pitch).toBe(-1.4);
});
