// The games hub (docs/design/games.md, "The games hub"): which group "Hitta en grupp" joins. Pure,
// shared by the client and its tests; the server decides who may join (server/src/boardgames.velt,
// hideseek.velt) and lists what is open in every snapshot's games.
import type { GameKind } from './games.ts';
import type { GameInfo } from './messages.ts';

/** Quick match ("Hitta en grupp"): the group of `kind` to join, or null. A waiting lobby with a seat,
 *  the fullest first (then the oldest); else a game being played that takes one more (disc golf from
 *  the next hole), the fewest players first, so groups even out. Never one of `mine`. */
export function bestGroup(games: GameInfo[], kind: GameKind, mine: number): GameInfo | null {
    let best: GameInfo | null = null;
    for (const g of games) {
        if (g.kind != kind || g.seats <= 0 || g.phase != 'lobby' || g.players.indexOf(mine) >= 0) continue;
        if (best == null || g.players.length > best.players.length || (g.players.length == best.players.length && g.id < best.id)) best = g;
    }
    if (best != null) return best;
    for (const g of games) {
        if (g.kind != kind || g.seats <= 0 || g.phase == 'lobby' || g.phase == 'over' || g.players.indexOf(mine) >= 0) continue;
        if (best == null || g.players.length < best.players.length || (g.players.length == best.players.length && g.id < best.id)) best = g;
    }
    return best;
}
