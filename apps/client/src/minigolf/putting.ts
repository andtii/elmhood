import { MathUtils } from 'three';
import type { Hole } from './course.ts';
import { carry, climb, cupHeight, FELT, floorAt, heightOn, inBox, lieHeight, rollsTo, speedOf } from './sim.ts';

export const strength = (p: number) => MathUtils.clamp(p, 0, 1);

/** Which leg of the line of play (x, y) lies nearest to. */
function legOf(h: Hole, x: number, y: number): number {
    let near = 0, best = Infinity;
    for (let i = 0; i + 1 < h.line.length; i++) {
        const [ax, ay] = h.line[i]!, [bx, by] = h.line[i + 1]!, dx = bx - ax, dy = by - ay, k = MathUtils.clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1), d = Math.hypot(x - ax - dx * k, y - ay - dy * k);
        if (d < best) { best = d; near = i; }
    }
    return near;
}

/** Of a lane that winds: the point furthest along the line of play that the ball rolls straight to, clear of the walls and posts; over a bridge that has
 *  come down for this lie (`state`) too. */
function ahead(h: Hole, x: number, y: number, state: number): readonly [number, number] {
    // along the line of play: how far on is the ball already?
    const near = legOf(h, x, y);
    // (behind a post, with no way past it to any of them: along the line all the same)
    for (const posts of [true, false]) for (let i = h.line.length - 1; i > near; i--) {
        const [tx, ty] = h.line[i]!;
        if (Math.hypot(tx - x, ty - y) >= 0.3 && rollsTo(h, x, y, tx, ty, state, posts)) return [tx, ty];
    }
    return h.cup;
}

/** Point down the opening lane on the tee, towards the flag for a recovery. */
export function setup(h: Hole, x: number, y: number, s = 0) {
    const first = x === h.tee[0] && y === h.tee[1];
    const [tx, ty] = first && (h.teeV || !h.winds) ? h.line[1]! : h.winds ? ahead(h, x, y, s) : h.cup;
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
    const says = (first && h.teeV) || h.legV?.[legOf(h, x, y)];
    const enough = () => (says ? speedOf(power) >= says : carry(power) >= reach);
    while (power < 1 && !enough()) power += 0.01;
    return { aim: Math.atan2(tx - x, ty - y), power: strength(power), distance };
}

export function rows(strokes: number[], pars: number[]) {
    return [0, 6, 12].map((start) => {
        const row = strokes.slice(start, start + 6);
        if (row.length !== 6 || row.some((n) => n <= 0)) return null;
        return row.reduce((sum, n, i) => sum + n - pars[start + i]!, 0);
    });
}
