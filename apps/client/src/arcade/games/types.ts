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

export type GameDef = {
    id: string;
    title: string;
    /** 1P, 2P (vs the machine), 4P (vs three machines) */
    tag: string;
    /** one line on the machine and in the overlay */
    blurb: string;
    /** how to play, Swedish, short */
    howto: string;
    /** the marquee's colour */
    colour: string;
    make(seed: number): Game;
};
