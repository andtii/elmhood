import { MathUtils } from 'three';
import type { Hole } from './course.ts';
import { carry, climb, cupHeight, FELT, floorAt, heightOn, inBox, lieHeight, onLane } from './sim.ts';

export const strength = (p: number) => MathUtils.clamp(p, 0, 1);

/** Of a lane that winds: the point furthest along the line of play that the ball rolls straight to, clear of the walls; over a bridge that has
 *  come down for this lie (`state`) too. */
function ahead(h: Hole, x: number, y: number, state: number): readonly [number, number] {
    // along the line of play: how far on is the ball already?
    let near = 0, best = Infinity;
    for (let i = 0; i + 1 < h.line.length; i++) {
        const [ax, ay] = h.line[i]!, [bx, by] = h.line[i + 1]!, dx = bx - ax, dy = by - ay, k = MathUtils.clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1), d = Math.hypot(x - ax - dx * k, y - ay - dy * k);
        if (d < best) { best = d; near = i; }
    }
    for (let i = h.line.length - 1; i > near; i--) {
        const [tx, ty] = h.line[i]!, l = Math.hypot(tx - x, ty - y); if (l < 0.3) continue;
        const u = ((ty - y) / l) * 0.06, v = ((tx - x) / l) * 0.06; let clear = true;
        for (let s = 0.12; clear && s < l; s += 0.08) { const px = x + ((tx - x) * s) / l, py = y + ((ty - y) * s) / l; clear = onLane(h, px + u, py - v, state) && onLane(h, px - u, py + v, state); }
        if (clear) return [tx, ty];
    }
    return h.cup;
}

/** Point down the opening lane on the tee, towards the flag for a recovery. */
export function setup(h: Hole, x: number, y: number, s = 0) {
    const first = x === h.tee[0] && y === h.tee[1];
    const [tx, ty] = h.winds ? ahead(h, x, y, s) : first ? h.line[1]! : h.cup;
    const distance = Math.hypot(h.cup[0] - x, h.cup[1] - y);
    // (a winding lane, after the first putt: all of the way, up to the highest on it, or a ball below a slope would roll back to where it
    // lay for ever; and what a conveyor against it takes)
    let top = cupHeight(h), against = 0;
    const l = Math.hypot(tx - x, ty - y), z = lieHeight(h, x, y, s), step = 0.05;
    if (h.winds) for (let at = step; at < l; at += step) {
        const px = x + ((tx - x) * at) / l, py = y + ((ty - y) * at) / l, f = floorAt(h, px, py, s);
        if (!f) continue;
        top = Math.max(top, heightOn(f, px, py));
        for (const q of f.zones) if (q.k === 'boost' && inBox(q.box, px, py)) against += Math.max(0, -(q.ax * (tx - x) + q.ay * (ty - y)) / l) * step;
    }
    const reach = h.winds && !first ? Math.max(0.25, distance + climb(Math.max(0, top - z)) + against / FELT) : distance * 0.85;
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
