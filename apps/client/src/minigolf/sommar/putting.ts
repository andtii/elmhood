import { MathUtils } from 'three';
import type { Hole } from './course.ts';
import { carry, climb, heightOf, onLane } from './sim.ts';

export const strength = (p: number) => MathUtils.clamp(p, 0, 1);

/** Where a lane winds: the last of its line a ball gets to straight from (x, y), without touching an edge. */
function ahead(h: Hole, x: number, y: number): readonly [number, number] {
    for (let i = h.line.length - 1; i >= 0; i--) {
        const [tx, ty] = h.line[i]!, l = Math.hypot(tx - x, ty - y); if (l < 0.3 || ty < y) continue; const u = ((ty - y) / l) * 0.06, v = ((tx - x) / l) * 0.06;
        let clear = true; for (let s = 0.12; clear && s < l; s += 0.08) { const px = x + ((tx - x) * s) / l, py = y + ((ty - y) * s) / l; clear = onLane(h, px + u, py - v) && onLane(h, px - u, py + v); }
        if (clear) return [tx, ty];
    }
    return h.cup;
}

/** Point down the opening lane on the tee, towards the flag for a recovery. */
export function setup(h: Hole, x: number, y: number) {
    const teed = x === h.tee[0] && y === h.tee[1], [tx, ty] = h.winds ? ahead(h, x, y) : teed ? h.line[1]! : h.cup;
    const distance = Math.hypot(h.cup[0] - x, h.cup[1] - y);
    // out of doors the way up (or down) to the cup counts too. On the tee a little is left to add oneself, as in the cellar; after
    // that the whole way, or a ball below a slope would roll back to where it lay for ever
    const reach = h.land ? Math.max(0.25, distance * (h.winds || !teed ? 1 : 0.8) + climb(heightOf(h, ...h.cup) - heightOf(h, x, y))) : distance * 0.85;
    let power = 0.01;
    while (power < 1 && carry(power) < reach) power += 0.01;
    return { aim: Math.atan2(tx - x, ty - y), power: strength(power), distance };
}

export function rows(strokes: number[], pars: number[]) {
    return [0, 6, 12].map((start) => {
        const row = strokes.slice(start, start + 6);
        if (row.length !== 6 || row.some((n) => n <= 0)) return null;
        return row.reduce((sum, n, i) => sum + n - pars[start + i]!, 0);
    });
}
