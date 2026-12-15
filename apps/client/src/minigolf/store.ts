// Bangolf's state, shared by the layer (Minigolf.tsx), the HUD and the player (Player.tsx):
// what the prompt offers, the round being played (the server's card: a game at a board, AGENTS.md
// section 40), the meter, and a move the player's body makes (down the stairs and up again).
import { signal } from 'sigx';
import { MINI_MOST, type ClientMessage, type MiniCard, type MiniPlayer } from '@elmhood/protocol';
import { HOLES } from './holes.ts';
import { Cards } from '../games/cards.ts';
import { play } from '../games/state.ts';

/** Most strokes on a hole: the ball is picked up after it. */
export const MOST = MINI_MOST;

/** Each player's colour, by their place in the round: their ball, their row on the card. */
export const BALL_COLOURS = ['#ff5aa5', '#f2c14e', '#3cb4de', '#7ad35b'];

/** My round's card, as the server last sent it (null: in no round). */
export const miniCard = signal({ card: null as MiniCard | null });
/** Where putts go (net.ts sets `send`), and when the last one went: an error just after is ours. */
export const miniWire = { send: (_m: ClientMessage) => {}, lastSent: 0 };
export function sendMini(m: ClientMessage) { miniWire.lastSent = performance.now(); miniWire.send(m); }
/** Which card is kept (games/cards.ts); Minigolf.tsx sets its `back`. */
export const miniCards = new Cards<MiniCard>(() => miniCard.card, (c) => { miniCard.card = c; });
export function onMiniCard(c: MiniCard) { miniCards.on(c); }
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

export const mini = signal({
    /** what X (or a tap) does here */
    prompt: '' as Prompt,
    /** a round: which hole (0..17), my strokes on each (0: not played yet; -1: before I joined) */
    playing: false,
    hole: 0,
    strokes: [] as number[],
    /** whose turn it is (a name, '' for mine) while a round is played */
    turnName: '',
    /** the ball can be hit: Space holds the meter instead of jumping */
    ready: false,
    /** the meter is running (the player stands still) */
    charging: false,
    /** 0..1, the meter's power */
    power: 0,
    /** the ball rolls */
    rolling: false,
    /** a line under the bar: "I hål!", "Plask! +1" … and when it goes */
    note: '',
    noteUntil: 0,
    /** the round is over: the card stays up until closed */
    card: false,
    /** the dark of the stairs (0..1) */
    black: 0,
    /** inside the course's room */
    inside: false,
});

/** X, the gamepad's RB or a tap on the prompt. */
export const miniPress = { pressed: false };
/** The touch screen's hit button, held. */
export const miniHold = { down: false };
/** Where the player's body is to go now (the stairs), read once by Player.tsx. */
export const miniMove: { to: { x: number; y: number; z: number; yaw: number } | null } = { to: null };

export const parOf = (i: number) => HOLES[i]!.par;
export const totalPar = () => HOLES.reduce((s, h) => s + h.par, 0);
export const played = (strokes: number[] = mini.strokes) => strokes.reduce((s, n) => s + Math.max(0, n), 0);
/** Strokes against par over the holes finished (all of them once the round is over). */
export function overPar(strokes: number[] = mini.strokes, hole = mini.hole, over = false) {
    let o = 0;
    strokes.forEach((n, i) => { if (n > 0 && (over || i !== hole)) o += n - parOf(i); });
    return o;
}
export const parText = (o: number) => (o === 0 ? '±0' : o > 0 ? `+${o}` : `−${-o}`);

/** What a hole's score is called. */
export function scoreWord(n: number, par: number) {
    if (n === 1) return 'Hole in one!';
    const d = n - par;
    return d <= -2 ? 'Örn!' : d === -1 ? 'Birdie!' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : d === 2 ? 'Dubbelbogey' : `${n} slag`;
}

/** The bangolf prompt is up (the chat's waits for it). */
export const miniPromptShown = () => !!mini.prompt || mini.ready || mini.charging;
