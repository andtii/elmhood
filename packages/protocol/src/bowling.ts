// Bowling as a game at a board (AGENTS.md sections 36 and 59): a lane's rules, the score, the
// messages and the card. The server keeps the lane (server/src/bowling.velt): a player sends only
// the throw; the server runs it (bowlingSim.ts), counts the pins that fell, and moves the game on
// by the rules of ten-pin bowling; every page plays the same throw from the same pins.
//
// The rules: one to four bowlers, each on their own (or two against two: a side's score is its two
// bowlers' together), or one against the computer. Ten frames each; a bowler bowls a whole frame,
// then the next one theirs. A frame is two balls at the ten pins: all ten with the first is a strike
// (10 and the next two balls), with both a spare (10 and the next ball); the tenth frame gives the
// balls a strike or a spare needs (three at most). The highest score wins.
//
// Plain TypeScript the Velt server compiles too.
import { BOWL_HW, BOWL_LB_MAX, BOWL_LB_MIN, BOWL_X_MOST, BOWL_HEAD, bowlAim, pinX, pinY, type BowlCue, type BowlPin } from './bowlingSim.ts';

/** Most bowlers on one lane. */
export const BOWL_PLAYERS = 4;
/** Frames in a game. */
export const BOWL_FRAMES = 10;
/** The computer's seat (as pool's): never a connection, never anybody's score. */
export const BOWL_BOT = -1;
/** A ball must be bowled within this long (ms), only this long while the bowler is away. */
export const BOWL_THROW_MS = 60000, BOWL_AWAY_MS = 20000;
/** A lane nobody bowls on for this long (ms) ends; one message per player per this many ms. */
export const BOWL_IDLE_MS = 300000, BOWL_MSG_MS = 400;
/** Cards go to whoever stands this near (m) the lane's foul line too. */
export const BOWL_WATCH = 14;
/** Ms of a step as the pages play it. */
export const BOWL_STEP_MS = 1000 / 600;

/** A pin standing on the card: its number and where. */
export type BowlSpot = { n: number; x: number; y: number };
/** A seat: who, called what, which side (0 or 1; 2+2 only), away, and every ball they have bowled
 *  (pins down). */
export type BowlSeat = { id: number; name: string; side: number; away: boolean; rolls: number[] };
/** The ball being played: by whom, the cue, the pins before it, when, how long, how many fell. */
export type BowlShot = { by: number; cue: BowlCue; from: BowlSpot[]; at: number; steps: number; down: number };

/**
 * A lane as the server keeps it. `seats` in bowling order; `turn` whose ball (an id, BOWL_BOT, -1
 * when over); `pins` standing now; `level` the computer's strength (0 none); `teams` two against
 * two; `mark` what the last ball was ('strike', 'spare', 'split', 'gutter', '').
 */
export type BowlCard = {
  game: number; board: string; seats: BowlSeat[]; level: number; teams: boolean; turn: number; pins: BowlSpot[];
  shot: BowlShot | null; mark: string; clock: number; over: boolean; winner: number; why: string; v: number;
};

/** `throw`: the cue; `level`: alone, before the first ball (0 alone, 1..4 the computer); `teams`:
 *  four bowlers, before the first ball, two against two (level 1) or each on their own (0). */
export type BowlMsg = {
  type: 'bowling'; action: 'throw' | 'level' | 'teams'; x: number; dx: number; dy: number; power: number; spin: number; weight: number; bumpers: number; level: number;
};
export type BowlCardMsg = { type: 'bowling'; card: BowlCard };

function fin(v: number): boolean {
  return v == v && v > -1e6 && v < 1e6;
}

/** Whether a throw's numbers are sane. */
export function bowlThrowOk(m: BowlMsg): boolean {
  if (!fin(m.x) || !fin(m.dx) || !fin(m.dy) || !fin(m.power) || !fin(m.spin) || !fin(m.weight) || !fin(m.bumpers)) {
    return false;
  }
  return m.dy > 0 && m.dx * m.dx + m.dy * m.dy < 1e4 && m.power >= 0 && m.power <= 1 && m.spin >= -1 && m.spin <= 1 &&
    m.x >= -BOWL_X_MOST && m.x <= BOWL_X_MOST && m.weight >= BOWL_LB_MIN && m.weight <= BOWL_LB_MAX && Math.floor(m.weight) == m.weight &&
    (m.bumpers == 0 || m.bumpers == 1);
}

/** A full rack on the card. */
export function bowlRackSpots(): BowlSpot[] {
  const out: BowlSpot[] = [];
  for (let i = 0; i < 10; i++) {
    out.push({ n: i + 1, x: pinX(i + 1), y: pinY(i + 1) });
  }
  return out;
}

/** The card's pins to run a throw at. */
export function bowlPinsFrom(spots: BowlSpot[]): BowlPin[] {
  const out: BowlPin[] = [];
  for (const s of spots) {
    out.push({ n: s.n, x: s.x, y: s.y, vx: 0, vy: 0, down: false, on: true, at: -1, fx: 0, fy: 0 });
  }
  return out;
}

/** The pins standing after a throw, for the card. */
export function bowlLeft(pins: BowlPin[]): BowlSpot[] {
  const out: BowlSpot[] = [];
  for (const p of pins) {
    if (p.on && !p.down) {
      out.push({ n: p.n, x: p.x, y: p.y });
    }
  }
  return out;
}

/** Where a bowler is: the frame (0..9; 10 when done), the ball in it (0..2), and whether the next
 *  ball meets a full rack. */
export type BowlAt = { frame: number; ball: number; fresh: boolean; done: boolean };

/** Where `rolls` leave a bowler. */
export function bowlAt(rolls: number[]): BowlAt {
  let i = 0;
  for (let f = 0; f < BOWL_FRAMES - 1; f++) {
    if (i >= rolls.length) {
      return { frame: f, ball: 0, fresh: true, done: false };
    }
    if (rolls[i] == 10) {
      i = i + 1;
      continue;
    }
    if (i + 1 >= rolls.length) {
      return { frame: f, ball: 1, fresh: false, done: false };
    }
    i = i + 2;
  }
  // the tenth
  const n = rolls.length - i;
  if (n == 0) {
    return { frame: 9, ball: 0, fresh: true, done: false };
  }
  const a = rolls[i];
  if (n == 1) {
    return { frame: 9, ball: 1, fresh: a == 10, done: false };
  }
  const b = rolls[i + 1];
  if (n == 2) {
    if (a == 10 || a + b == 10) {
      return { frame: 9, ball: 2, fresh: (a == 10 && b == 10) || (a < 10 && a + b == 10), done: false };
    }
    return { frame: 10, ball: 0, fresh: true, done: true };
  }
  return { frame: 10, ball: 0, fresh: true, done: true };
}

/** Each frame's running total, -1 while it isn't known yet (a strike or spare waiting for balls). */
export function bowlFrames(rolls: number[]): number[] {
  const out: number[] = [];
  let i = 0;
  let total = 0;
  for (let f = 0; f < BOWL_FRAMES; f++) {
    if (i >= rolls.length) {
      out.push(-1);
      continue;
    }
    const a = rolls[i];
    if (a == 10 && f < BOWL_FRAMES - 1) {
      if (i + 2 < rolls.length) {
        total = total + 10 + rolls[i + 1] + rolls[i + 2];
        out.push(total);
      } else {
        out.push(-1);
      }
      i = i + 1;
      continue;
    }
    if (i + 1 >= rolls.length) {
      out.push(-1);
      i = i + 1;
      continue;
    }
    const b = rolls[i + 1];
    if (f == BOWL_FRAMES - 1) {
      if (a == 10 || a + b == 10) {
        if (i + 2 < rolls.length) {
          total = total + a + b + rolls[i + 2];
          out.push(total);
        } else {
          out.push(-1);
        }
      } else {
        total = total + a + b;
        out.push(total);
      }
      i = i + 3;
      continue;
    }
    if (a + b == 10) {
      if (i + 2 < rolls.length) {
        total = total + 10 + rolls[i + 2];
        out.push(total);
      } else {
        out.push(-1);
      }
    } else {
      total = total + a + b;
      out.push(total);
    }
    i = i + 2;
  }
  return out;
}

/** The score so far: the last known running total, with what is bowled of the frames still open. */
export function bowlTotal(rolls: number[]): number {
  const f = bowlFrames(rolls);
  let known = 0;
  let k = -1;
  for (let i = 0; i < f.length; i++) {
    if (f[i] >= 0) {
      known = f[i];
      k = i;
    }
  }
  // the pins of the balls after the last known frame count as they stand
  let i = 0;
  for (let fr = 0; fr <= k && i < rolls.length; fr++) {
    if (fr < BOWL_FRAMES - 1 && rolls[i] == 10) {
      i = i + 1;
    } else {
      i = i + (fr == BOWL_FRAMES - 1 ? 3 : 2);
    }
  }
  let rest = 0;
  for (let j = i; j < rolls.length; j++) {
    rest = rest + rolls[j];
  }
  return known + rest;
}

/** A count of pins as the sheet writes it: '-' for none. */
function markNum(v: number): string {
  return v == 0 ? '-' : `${v}`;
}

/** Whether pins a and b stand next to each other in the rack (front, back and beside). */
function pinsNear(a: number, b: number): boolean {
  const ax = pinX(a), ay = pinY(a), bx = pinX(b), by = pinY(b);
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy < 0.32 * 0.32 && !(dy == 0 && dx * dx > 0.31 * 0.31);
}

/** What each ball shows on the sheet, frame by frame: 'X', '/', '-' or the pins (21 boxes: two a
 *  frame, three in the tenth; '' not bowled). */
export function bowlMarks(rolls: number[]): string[] {
  const out: string[] = [];
  let i = 0;
  for (let f = 0; f < BOWL_FRAMES - 1; f++) {
    if (i >= rolls.length) {
      out.push('');
      out.push('');
      continue;
    }
    if (rolls[i] == 10) {
      out.push('');
      out.push('X');
      i = i + 1;
      continue;
    }
    out.push(markNum(rolls[i]));
    out.push(i + 1 < rolls.length ? (rolls[i] + rolls[i + 1] == 10 ? '/' : markNum(rolls[i + 1])) : '');
    i = i + 2;
  }
  // the tenth: a strike or a spare in any box
  const t: string[] = ['', '', ''];
  let prev = -1;
  for (let k = 0; k < 3 && i + k < rolls.length; k++) {
    const v = rolls[i + k];
    if (prev >= 0 && prev < 10 && prev + v == 10) {
      t[k] = '/';
      prev = -1;
    } else {
      t[k] = v == 10 ? 'X' : markNum(v);
      prev = v == 10 ? -1 : prev >= 0 ? -1 : v;
    }
  }
  out.push(t[0]);
  out.push(t[1]);
  out.push(t[2]);
  return out;
}

/** Whether the pins left standing after a first ball are a split: the head pin down and two or more
 *  groups with a gap between them (pins that don't touch, row by row). */
export function bowlSplit(standing: number[]): boolean {
  if (standing.length < 2) {
    return false;
  }
  for (const n of standing) {
    if (n == 1) {
      return false;
    }
  }
  const seen: boolean[] = [];
  for (let i = 0; i < standing.length; i++) {
    seen.push(i == 0);
  }
  let grew = true;
  while (grew) {
    grew = false;
    for (let i = 0; i < standing.length; i++) {
      if (!seen[i]) {
        for (let j = 0; j < standing.length; j++) {
          if (seen[j] && pinsNear(standing[i], standing[j])) {
            seen[i] = true;
            grew = true;
          }
        }
      }
    }
  }
  for (const s of seen) {
    if (!s) {
      return true;
    }
  }
  return false;
}

/** The side that won by these totals (-1: a draw), and how. */
export function bowlWinner(totals: number[]): number {
  let best = -1;
  let top = -1;
  let tie = false;
  for (let i = 0; i < totals.length; i++) {
    if (totals[i] > top) {
      top = totals[i];
      best = i;
      tie = false;
    } else if (totals[i] == top) {
      tie = true;
    }
  }
  return tie ? -1 : best;
}

// --- the computer ---

function hash(a: number, b: number): number {
  let h = (a % 1000003) * 7919 + (b % 1000003) * 104729 + 12345;
  h = h % 2147483647;
  h = (h * 48271) % 2147483647;
  h = (h * 48271) % 2147483647;
  return h;
}

/** A number in -1..1 from a seed and a salt. */
function chance(seed: number, k: number): number {
  return (hash(seed, k) % 2001) / 1000 - 1;
}

/** How far off (m at the pins) and how uneven in power the computer is at each strength. */
function missBy(level: number): number {
  return level == 1 ? 0.2 : level == 2 ? 0.12 : level == 3 ? 0.065 : 0.03;
}

/** The computer's ball at `pins` (level 1..4: Nybörjare, Lätt, Medel, Svår): a right-hander's
 *  hook into the pocket at a full rack, else at the middle of what stands; then its miss. */
export function bowlBotCue(pins: BowlSpot[], level: number, seed: number): BowlCue {
  const lv = level < 1 ? 1 : level > 4 ? 4 : level;
  let tx = 0.065;
  let ty = BOWL_HEAD - 0.12;
  if (pins.length > 0 && pins.length < 10) {
    let sx = 0;
    let front = 1e9;
    for (const p of pins) {
      sx = sx + p.x;
      if (p.y < front) {
        front = p.y;
      }
    }
    tx = sx / pins.length;
    ty = front - 0.12;
  }
  const spin = lv == 1 ? 0 : lv == 2 ? -0.3 : -0.55;
  const power = lv == 1 ? 0.45 : lv == 2 ? 0.6 : 0.72;
  const cue: BowlCue = { x: spin < 0 ? 0.25 : 0, dx: 0, dy: 1, power, spin, weight: lv == 1 ? 10 : lv == 2 ? 12 : 14, bumpers: 0 };
  const miss = chance(seed, 7) * missBy(lv);
  const want = tx + miss;
  const lim = BOWL_HW - 0.05;
  cue.dx = bowlAim(cue, want > lim ? lim : want < -lim ? -lim : want, ty);
  cue.power = power + chance(seed, 13) * missBy(lv) * 0.5;
  cue.power = cue.power < 0.1 ? 0.1 : cue.power > 1 ? 1 : cue.power;
  return cue;
}
