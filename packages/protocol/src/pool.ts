// Pool as a game at a board (AGENTS.md sections 36 and 45): eight-ball by the ordinary rules kept
// simple, the messages and the card. The game server keeps the table: a player sends only the
// shot (where they aim, how hard, where the tip meets the ball, and where they put the cue ball
// when it is in hand); the server runs it (poolSim.ts), judges it (poolJudge) and sends the card;
// every page runs the same shot from the same balls to draw it, and lands where the card says.
//
// The rules: the break from behind the head string, the table open after it. The first ball
// potted legally after the break gives its shooter that group (solids 1-7, stripes 9-15). A shot
// must hit one of your own first (the eight once your group is down; on an open table anything but
// the eight), and then pot a ball or send one to a cushion. A foul (that, or the cue ball in a
// pocket, or the shot clock running out) gives the other player the cue ball in hand, anywhere on
// the table. You shoot again while you pot one of your own. The eight last: potted legally it wins
// the frame; potted early, or with a foul, it loses it. The eight on the break is spotted again.
// No called pockets, no three-foul rule, no push out.
//
// Plain TypeScript the Velt server compiles too.
import { poolBall, poolCanPlace, POOL_FOOT_Y, POOL_HEAD_Y, POOL_HL, POOL_R, type PoolBall, type PoolCue } from './poolSim.ts';

/** Most players at one table: two (alone: practice, or against the computer). */
export const POOL_PLAYERS = 2;
/** The computer's seat on the card: not a connection, never on the top list or anybody's score. */
export const POOL_BOT = -1;
/** Strengths of the computer: 1 Nybörjare, 2 Lätt, 3 Medel, 4 Svår (0: no computer). */
export const POOL_LEVELS = 4;
/** A player has this long (ms) for a shot; then it is a foul and the other one has ball in hand. */
export const POOL_SHOT_MS = 60000;
/** ...and only this long while they are away (a reload, a sleeping phone): the other isn't held up. */
export const POOL_AWAY_MS = 15000;
/** A table nobody shoots at for this long (ms) ends (practice too). */
export const POOL_IDLE_MS = 300000;
/** One message that does something per player per this many ms. */
export const POOL_MSG_MS = 400;
/** Cards go to whoever stands this near (m) the table too, to watch. */
export const POOL_WATCH = 12;
/** Ms of a step of the simulation as the pages play it (real time). */
export const POOL_STEP_MS = 1000 / 800;

/** A ball at rest on the card: its number and where it lies in the table's frame. */
export type PoolSpot = { n: number; x: number; y: number };

/** A seat: who, called what, their group (0 the table is open, 1 solids, 2 stripes); `away`: dropped
 *  out, their seat held (SEAT_HOLD_MS, games.ts). The computer's id is POOL_BOT. */
export type PoolSeat = { id: number; name: string; group: number; away: boolean };

/** The shot being played: by whom, the cue as hit, where the cue ball was put first (in hand),
 *  the balls as they lay before it, when the server took it (ms) and how many steps it runs. Every
 *  page plays it from `from` and ends where the card's `balls` say. */
export type PoolShot = { by: number; cue: PoolCue; cx: number; cy: number; placed: boolean; from: PoolSpot[]; at: number; steps: number; potted: number[] };

/**
 * A table as the server keeps it, sent to its players (and those watching near it) whenever it
 * changes. `balls` at rest after the last shot; `turn` whose shot (an id; POOL_BOT the computer);
 * `inHand`: the cue ball may be put anywhere (`kitchen`: behind the head string, the break);
 * `clock`: when the shot clock runs out (server ms, 0 none); `foul` why the last shot was one
 * ('' it wasn't); `over` with `winner` (an id, POOL_BOT, or 0 nobody) and `why`. `level` the
 * computer's strength (0 none); a table with one seat and no computer is practice. `frame` counts
 * the racks. `v` counts the changes.
 */
export type PoolCard = {
  game: number; board: string; seats: PoolSeat[]; level: number; balls: PoolSpot[]; turn: number; inHand: boolean; kitchen: boolean;
  shot: PoolShot | null; clock: number; foul: string; over: boolean; winner: number; why: string; frame: number; v: number;
};

/** The shot: `dx`, `dy` the direction in the table's frame, `power` 0..1, `side` and `spin` -1..1
 *  (PoolCue); `cx`, `cy` where the cue ball is put first when it is in hand. `level`: a player
 *  alone asks for the computer at that strength (1..4) or for practice (0), before the first shot. */
export type PoolMsg = { type: 'pool'; action: 'shot' | 'level'; dx: number; dy: number; power: number; side: number; spin: number; cx: number; cy: number; level: number };

/** The server's card for the players of a table and those watching it. */
export type PoolCardMsg = { type: 'pool'; card: PoolCard };

/** The group a ball belongs to: 1 solids, 2 stripes, 0 the cue ball and the eight. */
export function poolGroup(n: number): number {
  return n >= 1 && n <= 7 ? 1 : n >= 9 && n <= 15 ? 2 : 0;
}

/** What a shot did and what follows: `foul` why it was one ('' fair); `again` the shooter goes on;
 *  `groups` the seats' groups after it; `won` a seat index that won the frame (-1 none); `spot8` the
 *  eight comes back on the foot spot; `cleared` practice: the table is cleared, rack again. */
export type PoolVerdict = { foul: string; again: boolean; groups: number[]; won: number; spot8: boolean; cleared: boolean };

/**
 * Judges a shot by seat `seat` (of `groups.length`, 1 in practice): `before` the numbers on the
 * table before it, `first` the ball the cue ball met first (-1 none), `potted` in order, `rail` a
 * ball met a cushion after that, `isBreak` the rack's first shot.
 */
export function poolJudge(groups: number[], seat: number, before: number[], first: number, potted: number[], rail: boolean, isBreak: boolean): PoolVerdict {
  const g: number[] = [];
  for (const x of groups) {
    g.push(x);
  }
  const mine = g[seat];
  let left = 0;      // my group's balls on the table before the shot
  let others = 0;    // any object ball but the eight
  for (const n of before) {
    if (mine > 0 && poolGroup(n) == mine) {
      left = left + 1;
    }
    if (poolGroup(n) > 0) {
      others = others + 1;
    }
  }
  const onEight = mine > 0 ? left == 0 : others == 0;
  let scratch = false, eight = false;
  for (const n of potted) {
    scratch = scratch || n == 0;
    eight = eight || n == 8;
  }
  let foul = '';
  if (scratch) {
    foul = 'Vit boll i hål';
  } else if (first < 0) {
    foul = 'Ingen boll träffad';
  } else if (!isBreak && (onEight ? first != 8 : mine == 0 ? first == 8 : poolGroup(first) != mine)) {
    foul = onEight ? 'Svarta skulle träffas först' : mine == 0 ? 'Svarta får inte träffas först' : 'Fel boll träffad först';
  } else if (!isBreak && potted.length == 0 && !rail) {
    foul = 'Ingen boll till vallen';
  }
  const practice = g.length == 1;
  const other = practice ? 0 : 1 - seat;
  // the eight
  if (eight && !isBreak) {
    if (practice) {
      return { foul, again: true, groups: g, won: -1, spot8: others > 0 || foul != '', cleared: others == 0 && foul == '' };
    }
    return { foul, again: false, groups: g, won: onEight && foul == '' ? seat : other, spot8: false, cleared: false };
  }
  // groups: the first ball potted fairly after the break decides them
  if (!practice && !isBreak && mine == 0 && foul == '') {
    for (const n of potted) {
      if (g[seat] == 0 && poolGroup(n) > 0) {
        g[seat] = poolGroup(n);
        g[other] = 3 - poolGroup(n);
      }
    }
  }
  let mineDown = false;
  for (const n of potted) {
    mineDown = mineDown || (poolGroup(n) > 0 && (g[seat] == 0 || practice || poolGroup(n) == g[seat]));
  }
  return { foul, again: practice || (foul == '' && mineDown), groups: g, won: -1, spot8: eight, cleared: false };
}

/** Where a ball goes back on the table: on (0, y), or the nearest free spot up the long string
 *  from it towards the foot rail (then back the other way). */
export function poolSpotAt(balls: PoolBall[], y: number): number[] {
  for (let k = 0; k < 80; k++) {
    for (let s = 0; s < 2; s++) {
      const yy = s == 0 ? y + k * 0.004 : y - k * 0.004;
      if (yy < POOL_HL - POOL_R && yy > -POOL_HL + POOL_R && poolCanPlace(balls, 0, yy, false)) {
        let cueThere = false;
        for (const b of balls) {
          if (b.n == 0 && b.hole < 0) {
            const dx = b.x, dy = b.y - yy;
            cueThere = dx * dx + dy * dy < 4 * POOL_R * POOL_R;
          }
        }
        if (!cueThere) {
          return [0, yy];
        }
      }
    }
  }
  return [0.3, y];
}

/** The balls of the card as the simulation's, at rest. */
export function poolBalls(spots: PoolSpot[]): PoolBall[] {
  const out: PoolBall[] = [];
  for (const s of spots) {
    out.push(poolBall(s.n, s.x, s.y));
  }
  return out;
}

/** The balls still on the table, as the card's spots. */
export function poolSpots(balls: PoolBall[]): PoolSpot[] {
  const out: PoolSpot[] = [];
  for (const b of balls) {
    if (b.hole < 0) {
      out.push({ n: b.n, x: b.x, y: b.y });
    }
  }
  return out;
}

/** The eight back on the foot spot (on the break, in practice). */
export function poolRespotEight(balls: PoolBall[]): PoolBall[] {
  const out: PoolBall[] = [];
  for (const b of balls) {
    if (b.n != 8 || b.hole < 0) {
      out.push(b);
    }
  }
  const at = poolSpotAt(out, POOL_FOOT_Y);
  out.push(poolBall(8, at[0], at[1]));
  return out;
}

/** Where the cue ball is put when it is in hand and the player says nothing better: the head spot,
 *  or the nearest free place. */
export function poolHeadSpot(balls: PoolBall[]): number[] {
  return poolSpotAt(balls, POOL_HEAD_Y);
}

/** Whether a shot message's numbers are sane: finite, in range, a direction. */
function fin(v: number): boolean {
  return v == v && v > -1e6 && v < 1e6;
}

export function poolShotOk(m: PoolMsg): boolean {
  if (!fin(m.dx) || !fin(m.dy) || !fin(m.power) || !fin(m.side) || !fin(m.spin) || !fin(m.cx) || !fin(m.cy)) {
    return false;
  }
  const d2 = m.dx * m.dx + m.dy * m.dy;
  return d2 > 1e-8 && d2 < 1e4 && m.power >= 0 && m.power <= 1 && m.side >= -1 && m.side <= 1 && m.spin >= -1 && m.spin <= 1;
}
