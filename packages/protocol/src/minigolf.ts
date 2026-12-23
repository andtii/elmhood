// Bangolf (minigolf) as a game at a board (AGENTS.md sections 36 and 40): the course's pars, the
// messages and the score card. The server keeps the turns and the strokes (server/src/minigolf.velt);
// the hitter's client rolls the ball (apps/client/src/minigolf/sim.ts) and reports where it stopped,
// and every other player's client rolls the same putt from the same lie, aim, speed and clock.
//
// One ball on the lane at a time: each player plays the whole hole in turn (the order of the last
// hole's scores; the joining order on hole 1), as on a real bangolf course.
//
// Written as plain TypeScript that the Velt server compiles too (like discgolf.ts).

/** Par of each of the 18 holes, in order (the client's holes.ts must agree: course.test.ts). */
export const MINI_PARS: number[] = [2, 3, 3, 3, 3, 3, 3, 3, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3];
/** Most strokes on a hole: the ball is picked up after it, and the card says this many. */
export const MINI_MOST = 7;
/** The putter's fastest ball (m/s), as sim.ts's V_MAX. */
export const MINI_V_MAX = 6.5;
/** The lane is never wider or longer than this (m) in its hole's frame. */
export const MINI_SIZE = 20;
/** A putt starts this near (m) the player's lie. */
export const MINI_REACH = 0.05;
/** The hitter reports where the ball stopped within this many ms of the putt (sim.ts follows a putt 30 s at most)... */
export const MINI_REST_MS = 40000;
/** ...and a putt's clock (s of the day) is within this many seconds of the server's. */
export const MINI_CLOCK_S = 10;
/** A lie's state is a whole number from 0 to this. */
export const MINI_STATE_MAX = 65535;
/** A round in which nobody has putted for this many ms ends (someone left it standing). */
export const MINI_IDLE_MS = 300000;
/** Most players in one round. */
export const MINI_PLAYERS = 4;

/** A putt: whose, from where on the lane (x, y in the hole's frame), the aim (radians from +y
 *  towards +x), the speed (m/s), the shared clock it was hit at (seconds of the day: where the
 *  moving things were), and when the server took it (ms). `s`: the lie's state (MiniPlayer). */
export type MiniShot = { id: number; x: number; y: number; aim: number; v: number; t: number; at: number; s?: number };

/** One player on the card: strokes per hole so far (0: not putted yet; -1: a hole before they
 *  joined), where their ball lies on this hole, whether they are done with it. `away`: dropped out,
 *  their seat held (SEAT_HOLD_MS, games.ts) and their turn skipped. `s`: which floor of the hole the ball
 *  lies on and what it has set off there (sim.ts's number; 0, or missing: the first floor, nothing). */
export type MiniPlayer = { id: number; name: string; strokes: number[]; x: number; y: number; done: boolean; away?: boolean; s?: number };

/**
 * A round of bangolf as the server keeps it, sent to its players whenever it changes. `hole` the
 * index (0..17); `turn` whose putt it is (-1: nobody's, the round is over); `shot` the putt rolling
 * (null when none); `winners` once it is over. `v` counts the changes.
 */
export type MiniCard = { game: number; board: string; hole: number; turn: number; players: MiniPlayer[]; shot: MiniShot | null; over: boolean; winners: number[]; v: number };

/**
 * hit: the putt (`x`, `y` the lie it is hit from, `aim`, `v`, `t` as in MiniShot); rest: where it
 * stopped (`holed`: in the cup; `water`: in the water, played again from the lie with a stroke added).
 * `s`: the lie's state, as MiniPlayer's. `lost` (a hit): where the ball lies the hole has no floor any more
 * (it was made anew under a round being played), so it is putted from the tee.
 */
export type MiniMsg = { type: 'minigolf'; action: 'hit' | 'rest'; x: number; y: number; aim: number; v: number; t: number; holed: boolean; water: boolean; s?: number; lost?: boolean };

/** The server's card for the players of a round. */
export type MiniCardMsg = { type: 'minigolf'; card: MiniCard };

/** Strokes over (+) or under par on the holes in `strokes` that count (finished, not missed): the
 *  first `upTo` of them. */
export function miniToPar(strokes: number[], upTo: number): number {
  let n = 0;
  for (let k = 0; k < strokes.length && k < upTo && k < MINI_PARS.length; k++) {
    if (strokes[k] > 0) {
      n = n + strokes[k] - MINI_PARS[k];
    }
  }
  return n;
}
