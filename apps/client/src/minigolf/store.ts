// Bangolf's state, shared by the layer (Minigolf.tsx), the HUD and the player (Player.tsx):
// what the prompt offers, the round being played, the meter, and a move the player's body makes
// (down the stairs and up again).
import { signal } from 'sigx';
import { HOLES } from './holes.ts';

/** Most strokes on a hole: the ball is picked up after it. */
export const MOST = 7;

export type Prompt = '' | 'down' | 'up' | 'start' | 'quit';

export const mini = signal({
    /** what X (or a tap) does here */
    prompt: '' as Prompt,
    /** a round: which hole (0..17), the strokes on each (0: not played yet) */
    playing: false,
    hole: 0,
    strokes: [] as number[],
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
export const played = () => mini.strokes.reduce((s, n) => s + n, 0);
/** Strokes against par over the holes finished. */
export function overPar() {
    let o = 0;
    mini.strokes.forEach((n, i) => { if (n > 0 && i !== mini.hole) o += n - parOf(i); });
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
