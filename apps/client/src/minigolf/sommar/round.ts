// A round of several on the summer course: what the server's card (packages/protocol/src/minigolf.ts) says is to be
// shown and done now. Pure, tested; game.ts carries it out.
import type { MiniCard, MiniPlayer } from '@elmhood/protocol';
import type { Hole } from '../course.ts';
import { floorAt } from '../sim.ts';

/** After a hole one sees the ball in the cup this long (ms), and after the round's last before the card comes up. */
export const SEEN = 1700, ENDED = 2600;
/** Out of the round without having left it (the line broke): so long (ms) the island is kept. */
export const GRACE = 8000;

export type Lie = { x: number; y: number; s: number; lost: boolean };
/** Where `p`'s ball lies on hole `k` (`h`): its tee before the first putt, and where the lane has no floor under it (`lost`). */
export function lieOf(h: Hole, p: MiniPlayer, k: number): Lie {
    const first = (p.strokes[k] ?? 0) <= 0, s = p.s ?? 0;
    if (!first && floorAt(h, p.x, p.y, s)) return { x: p.x, y: p.y, s, lost: false };
    return { x: h.tee[0], y: h.tee[1], s: 0, lost: !first };
}
/** Whose putt it is, on the card. */
export const active = (c: MiniCard): MiniPlayer | null => c.players.find((p) => p.id === c.turn) ?? null;
/** Whether I may putt: my turn, my ball on the lane, and nothing rolling. */
export const mayPutt = (c: MiniCard, me: number): boolean => !c.over && c.turn === me && !c.shot && !active(c)?.done;
/** What changes when somebody new is to putt, or the same one from somewhere else: then the aim is set anew. */
export const lineUp = (c: MiniCard): string => { const p = active(c); return `${c.game}:${c.hole}:${c.turn}:${p?.strokes[c.hole] ?? 0}`; };
