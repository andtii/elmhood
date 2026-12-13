// Shuffleboard as a game at a board (AGENTS.md sections 36 and 50): the pub table's rules, the
// messages and the card. The server keeps the table (server/src/shuffle.velt): a player sends only
// the throw; the server runs it (shuffleSim.ts), takes off the pucks short of the foul line, and at
// the end of a round scores it; every page plays the same throw from the same pucks.
//
// The rules: two sides (one or two players each, or one against the computer, or one practising),
// four pucks a side a round, thrown in turn. When all eight lie still, only the side with the puck
// farthest down the table scores: each of its pucks beyond the other side's farthest counts for
// the zone it lies wholly in (1 past the foul line, 2 past the 2 line, 3 past the 3 line, 4 hanging
// over the end). The side that scored throws first in the next round. First to 15 wins.
//
// Plain TypeScript the Velt server compiles too.
import { shufStart, shufStep, shufValue, SHUF_HW, SHUF_START, type ShufCue, type ShufPuck, type ShufRun } from './shuffleSim.ts';

/** Most players at one table: two sides of two. */
export const SHUF_PLAYERS = 4;
/** Pucks a side throws in a round. */
export const SHUF_PUCKS = 4;
/** The score that wins. */
export const SHUF_TO = 15;
/** The computer's seat (as pool's): never a connection, never anybody's score. */
export const SHUF_BOT = -1;
/** A throw must come within this long (ms), only this long while the thrower is away. */
export const SHUF_THROW_MS = 45000, SHUF_AWAY_MS = 15000;
/** A table nobody throws at for this long (ms) ends; one message per player per this many ms. */
export const SHUF_IDLE_MS = 300000, SHUF_MSG_MS = 400;
/** Cards go to whoever stands this near (m) the table too. */
export const SHUF_WATCH = 12;
/** Ms of a step as the pages play it. */
export const SHUF_STEP_MS = 1000 / 600;

/** A puck at rest on the card. */
export type ShufSpot = { side: number; x: number; y: number };
/** A seat: who, called what, which side (0 or 1), away. */
export type ShufSeat = { id: number; name: string; side: number; away: boolean };
/** The throw being played: by whom, for which side, the cue, the pucks before it, when, how long. */
export type ShufShot = { by: number; side: number; cue: ShufCue; from: ShufSpot[]; at: number; steps: number };

/**
 * A table as the server keeps it. `len` the bed's length; `pucks` at rest; `thrown` how many each
 * side has thrown this round; `turn` whose throw (an id, SHUF_BOT); `score` both sides'; `last` what
 * the last round gave each side; `level` the computer's strength (0 none; one seat alone: practice).
 */
export type ShufCard = {
  game: number; board: string; len: number; seats: ShufSeat[]; level: number; pucks: ShufSpot[]; thrown: number[]; round: number;
  turn: number; score: number[]; last: number[]; shot: ShufShot | null; clock: number; over: boolean; winner: number; why: string; v: number;
};

/** `throw`: x across the end, the direction, the power; `level`: alone, before the first throw. */
export type ShufMsg = { type: 'shuffle'; action: 'throw' | 'level'; x: number; dx: number; dy: number; power: number; level: number };
export type ShufCardMsg = { type: 'shuffle'; card: ShufCard };

function fin(v: number): boolean {
  return v == v && v > -1e6 && v < 1e6;
}

/** Whether a throw's numbers are sane. */
export function shufThrowOk(m: ShufMsg): boolean {
  if (!fin(m.x) || !fin(m.dx) || !fin(m.dy) || !fin(m.power)) {
    return false;
  }
  return m.dy > 0 && m.dx * m.dx + m.dy * m.dy < 1e4 && m.power >= 0 && m.power <= 1 && m.x >= -SHUF_HW && m.x <= SHUF_HW;
}

/** A round's points: [side 0, side 1]. Only the side with the farthest puck scores, for each of its
 *  pucks beyond the other side's farthest. */
export function shufScore(len: number, pucks: ShufSpot[]): number[] {
  let best = -1, far = -1e9;
  for (const p of pucks) {
    if (shufValue(len, p.y) > 0 && p.y > far) {
      far = p.y;
      best = p.side;
    }
  }
  const out: number[] = [0, 0];
  if (best < 0) {
    return out;
  }
  let theirs = -1e9;
  for (const p of pucks) {
    if (p.side != best && shufValue(len, p.y) > 0 && p.y > theirs) {
      theirs = p.y;
    }
  }
  for (const p of pucks) {
    if (p.side == best && p.y > theirs) {
      out[best] = out[best] + shufValue(len, p.y);
    }
  }
  return out;
}

/** The pucks that stay after a throw: on the table and past the foul line. */
export function shufKeep(len: number, pucks: ShufPuck[]): ShufSpot[] {
  const out: ShufSpot[] = [];
  for (const p of pucks) {
    if (p.on && shufValue(len, p.y) > 0) {
      out.push({ side: p.side, x: p.x, y: p.y });
    }
  }
  return out;
}

export function shufPucks(spots: ShufSpot[]): ShufPuck[] {
  const out: ShufPuck[] = [];
  for (const s of spots) {
    out.push({ side: s.side, x: s.x, y: s.y, vx: 0, vy: 0, on: true });
  }
  return out;
}

// --- the computer ---

/** A throw it may make and how it went. */
export type ShufPlan = { cue: ShufCue; score: number };
/** A search under way (in pieces of a step budget, as pool's). */
export type ShufSearch = { pucks: ShufSpot[]; len: number; side: number; level: number; seed: number; plans: ShufPlan[]; next: number; run: ShufRun | null; done: boolean; best: number };

function hash(a: number, b: number): number {
  let h = (a % 1000003) * 7919 + (b % 1000003) * 104729 + 12345;
  h = h % 2147483647;
  h = (h * 48271) % 2147483647;
  h = (h * 48271) % 2147483647;
  return h;
}

function aimErr(level: number): number {
  return level == 1 ? 0.06 : level == 2 ? 0.03 : level == 3 ? 0.012 : 0.004;
}
function powerErr(level: number): number {
  return level == 1 ? 0.12 : level == 2 ? 0.06 : level == 3 ? 0.025 : 0.008;
}

/** The power that slides a puck to stop `e` metres short of the far end (shuffleSim's law). */
export function shufPowerFor(len: number, e: number): number {
  const p = ((len - SHUF_START - e) / (len * 1.15) - 0.3) / 0.7;
  return p < 0 ? 0 : p > 1 ? 1 : p;
}

/** Starts looking for a throw for `side` (level 1..4: Nybörjare, Lätt, Medel, Svår). It tries
 *  powers along a few lines (straight, and at the other side's farthest puck to knock it off). */
export function shufBotStart(pucks: ShufSpot[], len: number, side: number, level: number, seed: number): ShufSearch {
  const lv = level < 1 ? 1 : level > 4 ? 4 : level;
  const s: ShufSearch = { pucks, len, side, level: lv, seed, plans: [], next: 0, run: null, done: false, best: -1 };
  const xs: number[] = [0, -0.12, 0.12];
  let far = -1e9, fx = 0;
  for (const p of pucks) {
    if (p.side != side && p.y > far) {
      far = p.y;
      fx = p.x;
    }
  }
  const n = lv == 1 ? 3 : lv == 2 ? 5 : lv == 3 ? 7 : 9;
  for (let i = 0; i < n; i++) {
    const e = 0.03 + (0.5 * i) / (n - 1);
    s.plans.push({ cue: { x: xs[i % 3], dx: 0, dy: 1, power: shufPowerFor(len, e) }, score: 0 });
  }
  if (far > -1e9 && lv >= 2) {
    // at their farthest, harder: knock it off
    const sx = fx > 0.2 ? 0.2 : fx < -0.2 ? -0.2 : fx;
    for (let i = 0; i < 3; i++) {
      s.plans.push({ cue: { x: sx, dx: (fx - sx) / (far + len / 2), dy: 1, power: shufPowerFor(len, len / 2 - far - 0.4 - 0.2 * i) }, score: 0 });
    }
  }
  return s;
}

/** Tries the next throws by up to `budget` steps; how many it used. */
export function shufBotStep(s: ShufSearch, budget: number): number {
  let used = 0;
  while (!s.done && used < budget) {
    if (s.run == null) {
      if (s.next >= s.plans.length) {
        s.done = true;
        break;
      }
      s.run = shufStart(shufPucks(s.pucks), s.len, s.side, s.plans[s.next].cue);
    }
    const run = s.run;
    if (run == null) {
      break;
    }
    const before = run.steps;
    shufStep(run, budget - used < 400 ? budget - used : 400);
    used = used + (run.steps - before) + 1;
    if (run.done) {
      const pts = shufScore(s.len, shufKeep(s.len, run.pucks));
      s.plans[s.next].score = pts[s.side] - pts[1 - s.side] + (hash(s.seed, s.next) % 100) / 1000;
      s.next = s.next + 1;
      s.run = null;
    }
  }
  if (s.done && s.best < 0) {
    let bi = 0;
    for (let i = 1; i < s.plans.length; i++) {
      if (s.plans[i].score > s.plans[bi].score) {
        bi = i;
      }
    }
    s.best = bi;
  }
  return used;
}

/** The throw it makes: the best one, with its error in aim and power. */
export function shufBotThrow(s: ShufSearch): ShufCue {
  const p = s.plans[s.best < 0 ? 0 : s.best].cue;
  const ea = ((hash(s.seed, 11) % 2001) / 1000 - 1) * aimErr(s.level);
  const ep = ((hash(s.seed, 22) % 2001) / 1000 - 1) * powerErr(s.level);
  let power = p.power + ep;
  power = power < 0.05 ? 0.05 : power > 1 ? 1 : power;
  return { x: p.x, dx: p.dx + ea, dy: 1, power };
}
