// Bangolf's state, shared by the layer (Minigolf.tsx), the HUD and the player (Player.tsx):
// what the prompt offers, the round being played (the server's card: a game at a board, AGENTS.md
// section 40), the shot, and a move the player's body makes (down the stairs and up again).
import { load, save } from '../storage.ts';
import { signal } from 'sigx';
import { MINI_CELLAR, MINI_MOST, MINI_SUMMER, miniPars, miniToPar, type MiniCard, type MiniPlayer } from '@elmhood/protocol';
import { HOLES } from './holes.ts';
import { gameStore } from '../games/gameStore.ts';
import { play } from '../games/state.ts';
import { myTurn } from '../hud/xTurn.ts';

/** Most strokes on a hole: the ball is picked up after it. */
export const MOST = MINI_MOST;

/** `?bangolf=ny`: the summer course (sommar/) may be picked, and the door leads to it, until it is there for everybody. */
export const NEW = typeof location !== 'undefined' && new URLSearchParams(location.search).get('bangolf') === 'ny';
/** The course a round of my own is on, picked in the lobby. */
export const miniPick = signal({ course: NEW ? MINI_SUMMER : MINI_CELLAR });
export const courseOf = (c: { course?: number } | null) => c?.course ?? MINI_CELLAR;
export const courseName = (course: number) => (course === MINI_SUMMER ? 'Sommarbanan' : 'Bangolfen');

/** Each player's colour, by their place in the round: their ball, their row on the card. */
export const BALL_COLOURS = ['#ff5aa5', '#f2c14e', '#3cb4de', '#7ad35b'];

/** The card of the round I am in, and me on it. */
export const myMiniCard = () => {
    const c = miniCard.card;
    const g = c && play.games.find((q) => q.id === c.game);
    return c && g && g.players.includes(play.myId) ? c : null;
};
export const meOnCard = (c: MiniCard): MiniPlayer | null => c.players.find((p) => p.id === play.myId) ?? null;
/** A player's colour in round `c`: by their seat in its game, else their place on the card. */
export function ballColour(c: MiniCard, id: number): string {
    const seat = play.games.find((g) => g.id === c.game)?.players.indexOf(id) ?? -1;
    const i = seat >= 0 ? seat : c.players.findIndex((p) => p.id === id);
    return BALL_COLOURS[Math.max(0, i) % BALL_COLOURS.length]!;
}

export type Prompt = '' | 'down' | 'up' | 'start' | 'quit';

const store = gameStore<MiniCard>()({
    /** what X (or a tap) does here */
    prompt: '' as Prompt,
    /** a round: which hole (0..17), my strokes on each (0: not played yet; -1: before I joined) */
    playing: false,
    hole: 0,
    strokes: [] as number[],
    /** whose turn it is (a name, '' for mine) while a round is played */
    turnName: '',
    /** the ball can be hit: Space strikes instead of jumping */
    ready: false,
    power: 0.5,
    distance: 0,
    previous: 0,
    survey: false,
    best: 0,
    turnStroke: 0,
    /** the ball rolls */
    rolling: false,
    /** the round is over: the card stays up until closed */
    card: false,
    /** the dark of the stairs (0..1) */
    black: 0,
    /** inside the course's room */
    inside: false,
});
/** `miniCard.card`: my round's, as the server last sent it (null: in no round). Minigolf.tsx sets `miniCards.back`. */
export const { state: mini, last: miniCard, cards: miniCards, press: miniPress, send: sendMini, onCard: onMiniCard } = store;
/** Commands consumed by the play view on its next frame. */
export const controls = { aim: 0, strike: false };
export function personalBest(strokes?: number[], course: number = MINI_CELLAR) {
    const holes = miniPars(course).length, recordKey = `elmhood:bangolf:${holes}`, old = Number(load(recordKey)) || 0;
    if (!strokes || strokes.length !== holes || strokes.some(n => n <= 0)) return old;
    const score = played(strokes);
    if (old && old <= score) return old;
    save(recordKey, String(score));
    return score;
}
/** Where the player's body is to go now (the stairs), read once by Player.tsx. */
export const miniMove: { to: { x: number; y: number; z: number; yaw: number } | null } = { to: null };

export const parOf = (i: number) => HOLES[i]!.par;
export const totalPar = (course: number = MINI_CELLAR) => miniPars(course).reduce((s, n) => s + n, 0);
export const played = (strokes: number[] = mini.strokes) => strokes.reduce((s, n) => s + Math.max(0, n), 0);
/** Strokes against par over the holes finished (all of them once the round is over). */
export function overPar(strokes: number[] = mini.strokes, hole = mini.hole, over = false, course: number = MINI_CELLAR) {
    return miniToPar(strokes, over ? strokes.length : hole, course);
}
export const parText = (o: number) => (o === 0 ? '±0' : o > 0 ? `+${o}` : `−${-o}`);

/** What a hole's score is called. */
export function scoreWord(n: number, par: number) {
    if (n === 1) return 'Hole in one!';
    const d = n - par;
    return d <= -2 ? 'Örn!' : d === -1 ? 'Birdie!' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : d === 2 ? 'Dubbelbogey' : `${n} slag`;
}

/** The bangolf prompt is up (the chat's waits for it). */
export const miniPromptShown = () => myTurn('minigolf') || mini.ready;
