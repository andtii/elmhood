// Plays a hole through (pure, for the tests): a search over aims, speeds and how long to wait for
// the things that move, a few strokes deep, keeping the balls that got furthest along the line of
// play. It proves a hole can be holed, and in how many strokes at best.
import type { Hole } from './course.ts';
import { cupHeight, lieHeight, shoot, V_MAX, V_MIN } from './sim.ts';

export type Stroke = { x: number; y: number; aim: number; v: number; t: number; s?: number };
export type Solution = { strokes: Stroke[]; t0: number };

/** How far the ball still is from the cup along the line of play (plus how far off it, and how far under it when it lies in state `s`). */
export function remaining(h: Hole, x: number, y: number, s = 0): number {
    const L = h.line;
    let best = Infinity, after = 0;
    const lens: number[] = [];
    for (let i = 0; i + 1 < L.length; i++) lens.push(Math.hypot(L[i + 1]![0] - L[i]![0], L[i + 1]![1] - L[i]![1]));
    for (let i = lens.length - 1; i >= 0; i--) {
        const [ax, ay] = L[i]!, [bx, by] = L[i + 1]!, l = lens[i]!;
        const s = l > 0 ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (l * l))) : 0;
        const px = ax + (bx - ax) * s, py = ay + (by - ay) * s, off = Math.hypot(x - px, y - py);
        const r = (1 - s) * l + after + off * 1.5;
        if (r < best) best = r;
        after += l;
    }
    return best + (h.decks ? 1.5 * Math.max(0, cupHeight(h) - lieHeight(h, x, y, s) - 0.05) : 0);
}

type Lie = { x: number; y: number; s: number; t: number; plan: Stroke[] };

/**
 * The fewest strokes found (up to `most`) from the tee with the clock starting at t0, or null.
 * `aims` and `speeds` set how fine the search is; `keep` how many balls go on to the next stroke.
 */
export function solve(h: Hole, t0: number, most: number, aims = 120, speeds = 18, keep = 6): Solution | null {
    const moving = (h.movers?.length ?? 0) > 0 || !!h.pads?.some((p) => p.clock) || !!h.decks?.some((d) => d.clock) || !!h.rides?.some((r) => r.clock || r.leaves || r.every) || (h.tunnels ?? []).some((t) => t.to.length > 1);
    const waits = moving ? [0, 0.7, 1.4, 2.1, 2.8, 3.5] : [0];
    let lies: Lie[] = [{ x: h.tee[0], y: h.tee[1], s: 0, t: t0, plan: [] }];
    for (let n = 1; n <= most; n++) {
        const next: (Lie & { r: number })[] = [];
        for (const lie of lies) {
            for (const w of waits) {
                const t = lie.t + w;
                for (let i = 0; i < aims; i++) {
                    const aim = (i / aims) * 2 * Math.PI;
                    for (let j = 0; j < speeds; j++) {
                        const v = V_MIN + ((V_MAX - V_MIN) * (j + 1)) / speeds;
                        const s = shoot(h, lie.x, lie.y, aim, v, t, lie.s);
                        const stroke = { x: lie.x, y: lie.y, aim, v, t, s: lie.s };
                        if (s.holed) return { strokes: [...lie.plan, stroke], t0 };
                        if (s.water) continue;
                        next.push({ x: s.x, y: s.y, s: s.s, t: t + s.time, plan: [...lie.plan, stroke], r: remaining(h, s.x, s.y, s.s) });
                    }
                }
            }
        }
        // the balls furthest along, not two within 15 cm of each other
        next.sort((a, b) => a.r - b.r);
        lies = [];
        for (const c of next) {
            if (lies.some((l) => Math.hypot(l.x - c.x, l.y - c.y) < 0.15)) continue;
            lies.push(c);
            if (lies.length >= keep) break;
        }
    }
    return null;
}
