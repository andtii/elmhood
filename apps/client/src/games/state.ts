// The games on the client: kurragömma and games at a board (docs/design/games.md), as the server sends
// them with every snapshot, and who I am in them. The server decides everything (who seeks, when
// phases end, who is found, who is in which game); this only mirrors it.
import { signal } from 'sigx';
import type { GameInfo } from '@elmhood/protocol';

export const play = signal({
    /** every game on the server (replaced only when something other than the clock changes) */
    games: [] as GameInfo[],
    myId: -1,
    /** a short message, e.g. why the server said no */
    note: '',
});

/** performance.now() when each game's current phase ends (updated with every snapshot). */
export const endsAt = new Map<number, number>();

let key = '';
export function setGames(games: GameInfo[]) {
    const now = performance.now();
    for (const g of games) {
        endsAt.set(g.id, now + g.left);
        g.ready ??= [];             // a server from before ready marks
    }
    const k = JSON.stringify(games.map((g) => ({ ...g, left: 0 })));
    if (k !== key) { key = k; play.games = games; }
}

export const myGame = (): GameInfo | null => play.games.find((g) => g.players.includes(play.myId) && g.phase !== 'over')
    ?? play.games.find((g) => g.players.includes(play.myId)) ?? null;

/** A game of kurragömma (one not at a board). */
export const isHide = (g: GameInfo) => !g.board;

/** In a running kurragömma round (counting or seeking): hidden from the map and the chats. */
export function playing() {
    const g = myGame();
    return !!g && isHide(g) && (g.phase === 'counting' || g.phase === 'seeking');
}

/** In a game being played, of either kind: no flying, no jumping to addresses, no bicycle. */
export function busy() {
    const g = myGame();
    return playing() || (!!g && !isHide(g) && g.phase === 'playing');
}

/** The seeker while counting: can't see and doesn't move. */
export function counting() {
    const g = myGame();
    return !!g && isHide(g) && g.phase === 'counting' && g.seeker === play.myId;
}

/** Seconds left in a game's phase. */
export const secondsLeft = (g: GameInfo) => Math.max(0, Math.ceil(((endsAt.get(g.id) ?? 0) - performance.now()) / 1000));

/** Game ids whose host glows (waiting for players). */
export const isWaitingHost = (id: number) => play.games.some((g) => isHide(g) && g.phase === 'lobby' && g.host === id);
