// Gates in a court's boards (a board's `court.gates`, court.ts): where the players' benches open
// onto the ice. The boards are drawn with these gaps left open (build.ts); in a match the court is
// closed all round as before (team.ts keeps the puck and the players inside).
import type { Court } from '@elmhood/protocol';

/** The pieces of a straight run of boards from `x0` to `x1` (either order) along the side `side`
 *  (−1: the court's −y side, 1: its +y side) that stand, with the gates on that side cut out. */
export function boardPieces(c: Court, side: number, x0: number, x1: number): [number, number][] {
    const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
    const cuts = (c.gates ?? [])
        .filter((g) => g.side === side)
        .map((g) => [Math.max(lo, g.x - g.w / 2), Math.min(hi, g.x + g.w / 2)] as [number, number])
        .filter(([a, b]) => b > a)
        .sort((p, q) => p[0] - q[0]);
    const out: [number, number][] = [];
    let at = lo;
    for (const [a, b] of cuts) {
        if (a > at) out.push([at, a]);
        at = Math.max(at, b);
    }
    if (hi > at) out.push([at, hi]);
    return out;
}
