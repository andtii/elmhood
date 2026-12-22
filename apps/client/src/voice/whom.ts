// With whom one talks: one rule for the whole of voice (talk.ts asks it, mesh.ts and Voice.tsx go by what it
// says). Pure, tested.
import type { GameInfo } from '@elmhood/protocol';

/** Our group call's members, everyone in the game we are in, or those standing near. */
export type Whom = 'call' | 'game' | 'near';

/** In a call its members, unless we chose the game's voice (`wants`) while in one; else in a game its players;
 *  else those near. `choice`: we are in both. */
export function whomTo(call: boolean, game: boolean, wants: 'call' | 'game'): { to: Whom; choice: boolean } {
    return { to: call && !(game && wants === 'game') ? 'call' : game ? 'game' : 'near', choice: call && game };
}

/** The others in game `g` who are here (one who has dropped out has nobody at the other end). */
export function inGame(g: GameInfo, me: number, out: Set<number> = new Set()): Set<number> {
    out.clear();
    for (const id of g.players) if (id !== me && !(g.away ?? []).includes(id)) out.add(id);
    return out;
}

/** Everybody in a game that isn't over: they talk with the game, so those standing by don't call them. */
export function playersOf(games: readonly GameInfo[], out: Set<number> = new Set()): Set<number> {
    out.clear();
    for (const g of games) if (g.phase !== 'over') for (const id of g.players) out.add(id);
    return out;
}
