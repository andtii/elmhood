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

/** Coming back to a game after a reload or a lost connection (the server held the seat:
 *  SEAT_HOLD_MS): `onWelcome` arms it, and the first snapshot after says whether we were put back
 *  in a game; `backUntil` (performance.now) shows "Tillbaka i …" until then. */
export const back = signal({ until: 0, game: -1, jumped: false });
let welcomed = false;
export function onWelcome() { welcomed = true; }

/** Whether `id` dropped out of `g` and has their seat held. */
export const isAway = (g: GameInfo, id: number) => (g.away ?? []).includes(id);

/** performance.now() when each game's current phase ends (updated with every snapshot). */
export const endsAt = new Map<number, number>();

let key = '';
export function setGames(games: GameInfo[]) {
    const now = performance.now();
    for (const g of games) {
        endsAt.set(g.id, now + g.left);
        g.ready ??= [];             // a server from before ready marks
        g.away ??= [];              // a server from before held seats
    }
    const k = JSON.stringify(games.map((g) => ({ ...g, left: 0 })));
    if (k !== key) { key = k; play.games = games; }
    if (welcomed && play.myId >= 0) {
        welcomed = false;
        const g = games.find((q) => q.players.includes(play.myId) && q.phase !== 'over');
        if (g) { back.game = g.id; back.until = now + 5000; back.jumped = false; }
    }
}

/** "Tillbaka i rundan · hål 3": shown a few seconds after a resume, else ''. */
export function backText(): string {
    const g = myGame();
    if (!g || g.id !== back.game || performance.now() > back.until) return '';
    if (isHide(g)) return 'Du är tillbaka i kurragömman';
    if (g.phase === 'lobby') return 'Du är tillbaka i lobbyn';
    // the table games count frames and rounds, not holes
    if (g.kind === 'pool') return g.hole >= 0 ? `Du är tillbaka vid bordet · frame ${g.hole + 1}` : 'Du är tillbaka vid bordet';
    if (g.kind === 'basket') return g.hole > 0 ? `Du är tillbaka vid korgen · skott ${g.hole + 1}` : 'Du är tillbaka vid korgen';
    if (g.kind === 'bowling') return g.hole >= 0 ? `Du är tillbaka vid banan · ruta ${g.hole + 1}` : 'Du är tillbaka vid banan';
    if (g.kind === 'boule') return g.hole >= 0 ? `Du är tillbaka vid banan · omgång ${g.hole + 1}` : 'Du är tillbaka vid banan';
    if (g.kind === 'shuffleboard') return g.hole >= 0 ? `Du är tillbaka vid bordet · omgång ${g.hole + 1}` : 'Du är tillbaka vid bordet';
    return g.hole >= 0 ? `Du är tillbaka i rundan · hål ${g.hole + 1}` : 'Du är tillbaka i rundan';
}

/** The game this player has left, or whose result they have closed: gone for them, also before the
 *  server's next word about it (a finished game stays a minute for those who still look at it). */
export const putAway = signal({ games: [] as number[] });
export const isPutAway = (id: number): boolean => putAway.games.includes(id);
export function setAside(id: number) { if (!isPutAway(id)) putAway.games = [...putAway.games.slice(-9), id]; }
/** Joined again after leaving (a table of four goes on meanwhile). */
export function takeBack(id: number) { if (isPutAway(id)) putAway.games = putAway.games.filter((g) => g !== id); }

export const myGame = (): GameInfo | null => play.games.find((g) => g.players.includes(play.myId) && g.phase !== 'over' && !isPutAway(g.id))
    ?? play.games.find((g) => g.players.includes(play.myId) && !isPutAway(g.id)) ?? null;

/** Whether I still play in game `id` (a table's card alone can be old: I left, or was too far away
 *  to be sent the last one). */
export const iPlayIn = (id: number): boolean => !isPutAway(id) && play.games.some((g) => g.id === id && g.phase !== 'over' && g.players.includes(play.myId));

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
