// Kurragömma on the client: the games the server sends with every snapshot, and who I am in them.
// The server decides everything (who seeks, when phases end, who is found); this only mirrors it.
import { signal } from 'sigx';
import type { GameInfo } from '@elmhood/protocol';

export const play = signal({
    /** every game on the server (replaced only when something other than the clock changes) */
    games: [] as GameInfo[],
    myId: -1,
    panel: false,
    /** a short message, e.g. why the server said no */
    note: '',
});

/** performance.now() when each game's current phase ends (updated with every snapshot). */
export const endsAt = new Map<number, number>();

let key = '';
export function setGames(games: GameInfo[]) {
    const now = performance.now();
    for (const g of games) endsAt.set(g.id, now + g.left);
    const k = JSON.stringify(games.map((g) => ({ ...g, left: 0 })));
    if (k !== key) { key = k; play.games = games; }
}

export const myGame = (): GameInfo | null => play.games.find((g) => g.players.includes(play.myId) && g.phase !== 'over')
    ?? play.games.find((g) => g.players.includes(play.myId)) ?? null;

/** In a running round (counting or seeking): no flying, no jumping to addresses. */
export function playing() {
    const g = myGame();
    return !!g && (g.phase === 'counting' || g.phase === 'seeking');
}

/** The seeker while counting: can't see and doesn't move. */
export function counting() {
    const g = myGame();
    return !!g && g.phase === 'counting' && g.seeker === play.myId;
}

/** Seconds left in a game's phase. */
export const secondsLeft = (g: GameInfo) => Math.max(0, Math.ceil(((endsAt.get(g.id) ?? 0) - performance.now()) / 1000));

/** Game ids whose host glows (waiting for players). */
export const isWaitingHost = (id: number) => play.games.some((g) => g.phase === 'lobby' && g.host === id);
