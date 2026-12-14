// What a realtime game fills in to be played on the game engine (docs/design/game-engine.md): its
// rules and its state, nothing about who is here, the network, dropping out or restarts. Plain
// TypeScript that the Velt server compiles too: the server runs the match with the same code the
// page runs its own player ahead with. Trigonometry comes from num.ts.

/** What a seat holds: the stick (-1..1, length at most 1) and the buttons held, as bits. */
export type Pad = { mx: number; my: number; b: number };
export const NO_PAD: Pad = { mx: 0, my: 0, b: 0 };

/** Something that happened in a step, for sounds and big words: what (the game's own numbers), on
 *  which side and who (-1: nobody). */
export type Happening = { k: number; side: number; who: number };

/** One match: its state is its own. */
export interface Play {
  /** One step of `dt` seconds, a pad per seat: null, nobody is there and the game's own computer
   *  plays. A seat that comes back, or is taken by somebody new, changes nothing for the others. */
  step(pads: (Pad | null)[], dt: number): Happening[];
  /** All that is needed to draw the match and to go on with it, as finite numbers: the frame on the
   *  wire, the save over a restart and where prediction starts from. */
  pack(): number[];
  /** Goes on from a pack. False when it isn't one (then nothing has changed). */
  unpack(n: number[]): boolean;
  /** Moves only what `seat` steers, by the same rules: what the page shows before the server's
   *  answer is here. A game where that doesn't matter does nothing. */
  lead(seat: number, pad: Pad, dt: number): void;
  /** Each side's score. */
  score(): number[];
  over(): boolean;
}

export type GameDef = {
  kind: string;
  /** Places for people: seat i plays on side i % sides. */
  seats: number; sides: number;
  /** Steps and frames a second. */
  hz: number; frames: number;
  /** A match ends after this long (ms) whatever happens, pauses included. */
  longest: number;
  /** A new match; `opts`: the game's own numbers (a court's size), `seed` its chance. */
  make: (opts: number[], seed: number) => Play;
};
