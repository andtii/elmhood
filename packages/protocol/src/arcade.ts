// The arcade's machines for more than one (AGENTS.md "Arcade"): who sits at which machine, and the
// relay between them. The first one seated runs the game (the host): the others send what they
// hold, the host sends what the screen shows. The server only keeps the seats and passes the
// messages on to those at the same machine; it never runs a game. Written as plain TypeScript the
// Velt server compiles too (like bikes.ts).

/** Most seats at one machine. */
export const ARCADE_SEATS = 4;
/** How near (m) to a machine a player has to stand to sit at it, and how far they may walk off
 *  before their seat is given up. */
export const ARCADE_NEAR = 5;
export const ARCADE_LEAVE = 10;
/** A message's `data` at most (characters): a screen of Spårväxel's tracks packed fits. */
export const ARCADE_DATA_MAX = 6000;
/** Messages a second per player (a burst of this many, then this many a second). */
export const ARCADE_RATE = 40;
/** A machine's id at most (characters). */
export const ARCADE_ID_MAX = 48;

/** `first` counts for this long after the server started (ms): later it knows itself who ran the game, and nobody may sit down before
 *  the host of a running one. */
export const ARCADE_FIRST_MS = 120_000;

/** sit: take a seat at `machine` (with `seats` seats, standing at x, z); stand: leave it; pad: what
 *  a seated player holds (to the host); frame: the host's screen (to the others). `first`: sit down as the
 *  host again (they ran the game when the server started anew, which keeps no seats; ARCADE_FIRST_MS). */
export type ArcadeAction = 'sit' | 'stand' | 'pad' | 'frame';

/** Client -> server. */
export type ArcadeMsg = { type: 'arcade'; action: ArcadeAction; machine?: string; seats?: number; x?: number; z?: number; data?: string; first?: boolean };
/** Server -> client: the seats of the machine you sit at (client ids, 0 free; the first taken is
 *  the host), when they change; or a pad (from `from`, to the host) or a frame (from the host).
 *  An empty `machine` with no seats: you no longer sit anywhere. `away`: those of the seats whose connection
 *  broke, kept for them a while (BRIEF_HOLD_MS). */
export type ArcadeOutMsg = { type: 'arcade'; machine: string; seats: number[]; from?: number; data?: string; away?: number[] };

/** The host of a machine: the first seat taken, 0 when none is. */
export function hostOf(seats: number[]): number {
  for (const s of seats) {
    if (s !== 0) {
      return s;
    }
  }
  return 0;
}
