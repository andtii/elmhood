// The arcade's games: what each one is to the machines (see ../README in AGENTS.md "Arcade").
// A game is a little world on a 240 × 320 screen, stepped at a fixed 60 Hz by whoever runs it
// (the player at a machine, or the machine itself in its attract loop with a demo player), and
// drawn on a 2D canvas. No clock, no Math.random: a game is the same for the same seed and the
// same presses, so the tests can play it.

/** The logical screen, pixels: everything is drawn in these coordinates. */
export const GW = 240, GH = 320;
/** One step. */
export const DT = 1 / 60;

/** What is held: the stick (or arrows), A (Space, the gamepad's A, the big button), B. */
export type Pad = { left: boolean; right: boolean; up: boolean; down: boolean; a: boolean; b: boolean };
export const NO_PAD: Pad = Object.freeze({ left: false, right: false, up: false, down: false, a: false, b: false });

export function pressed(pad: Pad, prev: Pad): Pad {
    return { left: pad.left && !prev.left, right: pad.right && !prev.right, up: pad.up && !prev.up, down: pad.down && !prev.down, a: pad.a && !prev.a, b: pad.b && !prev.b };
}

export interface Game {
    score: number;
    over: boolean;
    /** One step of 1/60 s: `pad` is what is held, `hit` what went down this step. */
    step(pad: Pad, hit: Pad): void;
    /** Draws the screen (the context is scaled to GW × GH); `t` seconds, for blinking. */
    draw(g: CanvasRenderingContext2D, t: number): void;
    /** What a demo player holds now (the attract loop). */
    bot(): Pad;
}

/**
 * A game more than one play at one machine (GameDef.seats > 1). The first one seated (the host)
 * runs it with every seat's pad; the others only draw what the host packs for them.
 */
export interface SeatGame extends Game {
    /** One step with a pad per seat: null, the machine plays that seat. Seat 0 is the host's. */
    stepSeats(pads: (Pad | null)[], hits: (Pad | null)[]): void;
    /** What the others need to draw the screen now (what changed since the last pack, or all of it). */
    pack(): string;
    /** Takes a pack from the host. */
    unpack(s: string): void;
    /** Packs all of it next time (somebody new sat down). */
    packAll(): void;
    /** The seat whose screen this is (its words: "DU VANN!"). */
    view: number;
    /** A seat's own score. */
    scoreOf(seat: number): number;
}

/** What the buttons of a hand controller are called: the stick, A, B and the other view (arcade/words.ts). */
export type PadKeys = { go: string; a: string; b: string; view: string };

export const isSeatGame = (g: Game): g is SeatGame => typeof (g as SeatGame).stepSeats === 'function';

export type GameDef = {
    id: string;
    title: string;
    /** 1P, 2P (vs the machine), 4P (vs three machines) */
    tag: string;
    /** one line on the machine and in the overlay */
    blurb: string;
    /** how to play, Swedish, short */
    howto: string;
    /** the same with a hand controller, given its buttons' names */
    padHow: (k: PadKeys) => string;
    /** the marquee's colour */
    colour: string;
    /** how many can play it together at one machine (1, or left out: alone against the machine) */
    seats?: number;
    make(seed: number): Game;
};
