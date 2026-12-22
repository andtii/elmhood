import { MathUtils } from 'three';
import type { Hole } from './course.ts';
import { carry } from './sim.ts';

export const strength = (p: number) => MathUtils.clamp(p, 0, 1);

/** Point down the opening lane on the tee, towards the flag for a recovery. */
export function setup(h: Hole, x: number, y: number) {
    const [tx, ty] = x === h.tee[0] && y === h.tee[1] ? h.line[1]! : h.cup;
    const distance = Math.hypot(h.cup[0] - x, h.cup[1] - y);
    let power = 0.01;
    while (power < 1 && carry(power) < distance * 0.85) power += 0.01;
    return { aim: Math.atan2(tx - x, ty - y), power: strength(power), distance };
}

export function rows(strokes: number[], pars: number[]) {
    return [0, 6, 12].map((start) => {
        const row = strokes.slice(start, start + 6);
        if (row.length !== 6 || row.some((n) => n <= 0)) return null;
        return row.reduce((sum, n, i) => sum + n - pars[start + i]!, 0);
    });
}
