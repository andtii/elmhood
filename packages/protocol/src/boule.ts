// Boule as a game at a board (AGENTS.md sections 36 and 59): the court's rules, the messages and the
// card. The server keeps the court (server/src/boule.velt): a player sends only the throw; the server
// runs it (bouleSim.ts) and judges where the balls lie; every page plays the same throw from the same
// balls.
//
// The rules, kept so a child follows them: each round (a "mène") one side throws the jack (lillen),
// 5..10 m out; the game puts it back inside that if it isn't. That side throws the first boule; then
// the side that lies farthest from the jack (or has no ball on the court) throws, until it lies
// nearest or has no balls left. When all are thrown, the side nearest the jack scores a point for
// every ball of its own nearer than every other side's best. It throws the jack next. First to 13.
// A jack knocked out of the court ends the round without points, and it is played again.
//
// Sides: one against one (3 balls each), one against the computer (3 each), every one for themself
// with 3 or 4 players (2 each), or two teams (4 balls a team: 2 each in 2+2). Alone without the
// computer: practice, rounds of 3 balls with no end.
//
// Plain TypeScript the Velt server compiles too.
import { bouleStart, bouleStep, bouleBall, bouleReach, bouleDist, circleY, JACK_MIN, JACK_MAX, type BouleBall, type BouleCue, type BouleRun } from './bouleSim.ts';
import { hashPair } from './num.ts';

/** Most players at one court. */
export const BOULE_PLAYERS = 4;
/** The score that wins. */
export const BOULE_TO = 13;
/** The computer's seat: never a connection, never anybody's score. */
export const BOULE_BOT = -1;
/** A throw must come within this long (ms), only this long while the thrower is away. */
export const BOULE_THROW_MS = 45000, BOULE_AWAY_MS = 15000;
/** A court nobody throws at for this long (ms) ends; one message per player per this many ms. */
export const BOULE_IDLE_MS = 300000, BOULE_MSG_MS = 400;
/** Cards go to whoever stands this near (m) the court too: it is outdoors, one watches from the side. */
export const BOULE_WATCH = 25;
// Shared with replay so the throw button never opens before the server.
export const BOULE_SETTLE_MS = 300, BOULE_PAUSE_MS = 1850;
export const BOULE_STEP_MS = 1000 / 400;
/** Lobby modes (the `mode` action): every one for themself, or two teams. */
export const BOULE_EACH = 0, BOULE_TEAMS = 1;

/** The court's length and half width inside its boards, from the board's outer size. */
export function bouleLen(outer: number): number {
  const l = outer - 0.12;
  return l < 9 ? 9 : l > 16 ? 16 : l;
}
export function bouleHw(outer: number): number {
  const w = outer / 2 - 0.06;
  return w < 1 ? 1 : w > 2.5 ? 2.5 : w;
}

/** A ball at rest on the card: a boule (kind 0) of `side`, or the jack (kind 1, side -1). */
export type BouleSpot = { kind: number; side: number; x: number; y: number };
/** A seat: who, called what, which side, away; balls this round, and how many of them thrown. */
export type BouleSeat = { id: number; name: string; side: number; away: boolean; balls: number; thrown: number };
/** The throw being played: by whom, for which side, a boule (0) or the jack (1), the cue as it left
 *  the hand, the balls before it, when, how long. */
export type BouleShot = { by: number; side: number; kind: number; cue: BouleCue; from: BouleSpot[]; at: number; steps: number };

/**
 * A court as the server keeps it. `len`, `hw` its size; `sides` how many; `team` two teams;
 * `balls` at rest (the jack among them once thrown); `jackNext` whether the next throw is the jack;
 * `turn` whose throw (an id, BOULE_BOT); `score` every side's; `last` what the last round gave each;
 * `level` the computer's strength (0 none; one seat alone: practice); `note` what the game did ("the
 * jack was put back"), until the next throw.
 */
export type BouleCard = {
  game: number; board: string; len: number; hw: number; seats: BouleSeat[]; sides: number; team: boolean; level: number; balls: BouleSpot[];
  jackNext: boolean; jackSide: number; round: number; turn: number; score: number[]; last: number[]; shot: BouleShot | null; clock: number;
  over: boolean; winner: number; why: string; note: string; v: number;
};

/** `throw`: the direction, power, loft and skruv; `level`: alone, before the first throw. */
export type BouleMsg = { type: 'boule'; action: 'throw' | 'level'; dx: number; dy: number; power: number; loft: number; spin: number; level: number };
export type BouleCardMsg = { type: 'boule'; card: BouleCard };

function fin(v: number): boolean {
  return v == v && v > -1e6 && v < 1e6;
}

/** Whether a throw's numbers are sane. */
export function bouleThrowOk(m: BouleMsg): boolean {
  if (!fin(m.dx) || !fin(m.dy) || !fin(m.power) || !fin(m.loft) || !fin(m.spin)) {
    return false;
  }
  return m.dy > 0 && m.dx * m.dx + m.dy * m.dy < 1e4 && m.power >= 0 && m.power <= 1 && m.loft >= 0 && m.loft <= 1 && m.spin >= -1 && m.spin <= 1;
}

/** Balls a side throws in a round: `players` how many play on each side. Two sides of one: 3 each;
 *  two teams with a pair in one: 4 a team; every one for themself with 3 or 4: 2 each; alone: 3. */
export function bouleAllot(players: number[]): number[] {
  const out: number[] = [];
  let pair = false;
  for (const p of players) {
    if (p > 1) {
      pair = true;
    }
  }
  const each = pair ? 4 : players.length <= 2 ? 3 : 2;
  for (let i = 0; i < players.length; i++) {
    out.push(each);
  }
  return out;
}

/** Where the jack lies, or null before it is thrown. */
export function bouleJack(spots: BouleSpot[]): BouleSpot | null {
  for (const s of spots) {
    if (s.kind == 1) {
      return s;
    }
  }
  return null;
}

/** Side `side`'s nearest ball to the jack (m); 1e9 when it has none, or there is no jack. */
export function bouleBest(spots: BouleSpot[], side: number): number {
  const j = bouleJack(spots);
  let best = 1e9;
  if (j == null) {
    return best;
  }
  for (const s of spots) {
    if (s.kind == 0 && s.side == side) {
      const d = bouleDist(s.x, s.y, j.x, j.y);
      if (d < best) {
        best = d;
      }
    }
  }
  return best;
}

/** The side lying nearest the jack, -1 when nobody has a ball on the court (or two lie exactly as near). */
export function bouleLeader(spots: BouleSpot[], sides: number): number {
  let lead = -1;
  let best = 1e9;
  let tie = false;
  for (let s = 0; s < sides; s++) {
    const d = bouleBest(spots, s);
    if (d < best) {
      best = d;
      lead = s;
      tie = false;
    } else if (d == best && d < 1e9) {
      tie = true;
    }
  }
  return tie ? -1 : lead;
}

/** A round's points, every side's: only the side nearest the jack scores, a point for each of its
 *  balls nearer than every other side's best. */
export function bouleScore(spots: BouleSpot[], sides: number): number[] {
  const out: number[] = [];
  for (let s = 0; s < sides; s++) {
    out.push(0);
  }
  const lead = bouleLeader(spots, sides);
  const j = bouleJack(spots);
  if (lead < 0 || j == null) {
    return out;
  }
  let theirs = 1e9;
  for (let s = 0; s < sides; s++) {
    if (s != lead) {
      const d = bouleBest(spots, s);
      if (d < theirs) {
        theirs = d;
      }
    }
  }
  let n = 0;
  for (const s of spots) {
    if (s.kind == 0 && s.side == lead && bouleDist(s.x, s.y, j.x, j.y) < theirs) {
      n = n + 1;
    }
  }
  out[lead] = n;
  return out;
}

/** Which side throws next: `left` every side's balls still in hand, `thrown` how many boules were
 *  thrown this round, `jackSide` the side that threw the jack (it throws the first boule). The side
 *  lying farthest (no ball on the court is farthest) of those with balls, not the one lying nearest;
 *  that one only when nobody else has balls. -1: all are thrown. */
export function bouleNext(spots: BouleSpot[], left: number[], thrown: number, jackSide: number): number {
  let any = false;
  for (const n of left) {
    if (n > 0) {
      any = true;
    }
  }
  if (!any) {
    return -1;
  }
  if (thrown == 0 && jackSide >= 0 && jackSide < left.length && left[jackSide] > 0) {
    return jackSide;
  }
  const lead = bouleLeader(spots, left.length);
  let pick = -1;
  let far = -1;
  let most = -1;
  for (let k = 0; k < left.length; k++) {
    // from the side after the jack's, so ties go round
    const s = (jackSide + 1 + k + left.length) % left.length;
    if (s != lead && left[s] > 0) {
      const d = bouleBest(spots, s);
      if (d > far || (d == far && left[s] > most)) {
        far = d;
        most = left[s];
        pick = s;
      }
    }
  }
  return pick >= 0 ? pick : lead >= 0 && left[lead] > 0 ? lead : -1;
}

/** How near and far from the circle (m along the court) the jack may lie on a court `len` long. */
export function jackRange(len: number): number[] {
  const most = len - 1 - 1.2;
  const hi = JACK_MAX < most ? JACK_MAX : most;
  const lo = JACK_MIN < hi - 1 ? JACK_MIN : hi - 1;
  return [lo, hi];
}

/** Where the jack is to lie, from where it came to rest (`on` false: out of the court): inside the
 *  range along the court and 0.4 m from the boards. The third number says what was done: 0 nothing,
 *  1 moved in, 2 put in the middle (it went out). */
export function bouleJackPlace(len: number, hw: number, x: number, y: number, on: boolean): number[] {
  const cy = circleY(len);
  const r = jackRange(len);
  if (!on) {
    return [0, cy + (r[0] + r[1]) / 2, 2];
  }
  const side = hw - 0.4;
  const nx = x < -side ? -side : x > side ? side : x;
  const d = y - cy;
  const ny = d < r[0] ? cy + r[0] : d > r[1] ? cy + r[1] : y;
  return [nx, ny, nx != x || ny != y ? 1 : 0];
}

/** The balls of a card as the simulation takes them. */
export function bouleBalls(spots: BouleSpot[]): BouleBall[] {
  const out: BouleBall[] = [];
  for (const s of spots) {
    out.push(bouleBall(s.kind, s.side, s.x, s.y));
  }
  return out;
}

/** The balls that stay after a throw: those still on the court. */
export function bouleKeep(balls: BouleBall[]): BouleSpot[] {
  const out: BouleSpot[] = [];
  for (const b of balls) {
    if (b.on) {
      out.push({ kind: b.kind, side: b.side, x: b.x, y: b.y });
    }
  }
  return out;
}


/** -1..1 from a seed and a salt, the same everywhere. */
function wiggle(seed: number, salt: number): number {
  return (hashPair(seed, salt) % 2001) / 1000 - 1;
}

/** No hand throws exactly as it means: the direction and the power go a little off, more for a hard
 *  throw (`aim` radians and `pow` of power at most, at full power). The same seed gives the same. */
export function bouleWobble(cue: BouleCue, seed: number, aim: number, pow: number): BouleCue {
  const k = 0.5 + 0.5 * cue.power;
  const a = wiggle(seed, 31) * aim * k;
  let power = cue.power + wiggle(seed, 47) * pow * k;
  power = power < 0 ? 0 : power > 1 ? 1 : power;
  return { dx: cue.dx - a * cue.dy, dy: cue.dy + a * cue.dx, power, loft: cue.loft, spin: cue.spin };
}

/** A player's wobble: about half a degree and one and a half per cent at full power. */
export const BOULE_AIM_ERR = 0.009, BOULE_POW_ERR = 0.015;

/** The power that sends a ball `d` m from the circle in all (bouleSim's aim). */
export function boulePowerFor(len: number, d: number): number {
  const p = (d - 1.2) / (bouleReach(len) - 1.2);
  return p < 0 ? 0 : p > 1 ? 1 : p;
}

// --- the computer ---

/** A throw it may make and how it went. */
export type BoulePlan = { cue: BouleCue; score: number };
/** A search under way (in pieces of a step budget): what it throws (`kind`), for which side. */
export type BouleSearch = {
  spots: BouleSpot[]; len: number; hw: number; side: number; kind: number; sides: number; level: number; seed: number;
  plans: BoulePlan[]; next: number; run: BouleRun | null; done: boolean; best: number;
};

function aimErr(level: number): number {
  return level == 1 ? 0.06 : level == 2 ? 0.035 : level == 3 ? 0.018 : 0.008;
}
function powerErr(level: number): number {
  return level == 1 ? 0.09 : level == 2 ? 0.05 : level == 3 ? 0.025 : 0.01;
}

/** Starts looking for a throw for `side` (level 1..4: Nybörjare, Lätt, Medel, Svår): the jack to
 *  the middle of its range, or boules at the jack, rolled, half lobbed and lobbed at a few lengths,
 *  and from Lätt up a hard shot at another side's ball lying nearest. */
export function bouleBotStart(spots: BouleSpot[], len: number, hw: number, side: number, kind: number, sides: number, level: number, seed: number): BouleSearch {
  const lv = level < 1 ? 1 : level > 4 ? 4 : level;
  const s: BouleSearch = { spots, len, hw, side, kind, sides, level: lv, seed, plans: [], next: 0, run: null, done: false, best: -1 };
  const cy = circleY(len);
  if (kind == 1) {
    const r = jackRange(len);
    const mid = (r[0] + r[1]) / 2;
    const ds: number[] = [mid - 1, mid, mid + 1];
    for (const d of ds) {
      s.plans.push({ cue: { dx: wiggle(seed, d * 10) * 0.05, dy: 1, power: boulePowerFor(len, d), loft: 0.35, spin: 0 }, score: 0 });
    }
    return s;
  }
  const j = bouleJack(spots);
  if (j == null) {
    s.plans.push({ cue: { dx: 0, dy: 1, power: 0.5, loft: 0.5, spin: 0 }, score: 0 });
    return s;
  }
  const dx = j.x, dy = j.y - cy;
  const d = Math.sqrt(dx * dx + dy * dy);
  const lofts: number[] = lv == 1 ? [0.5] : lv == 2 ? [0.2, 0.6] : [0.1, 0.5, 0.9];
  const offs: number[] = lv <= 2 ? [-0.3, 0, 0.3] : [-0.4, -0.15, 0.05, 0.25];
  for (const l of lofts) {
    for (const o of offs) {
      s.plans.push({ cue: { dx, dy, power: boulePowerFor(len, d + o), loft: l, spin: 0 }, score: 0 });
    }
  }
  if (lv >= 2) {
    // a shot: hard and low at the nearest ball of another side, when it lies close to the jack
    let near = 1e9, tx = 0, ty = 0;
    for (const b of spots) {
      if (b.kind == 0 && b.side != side) {
        const e = bouleDist(b.x, b.y, j.x, j.y);
        if (e < near) {
          near = e;
          tx = b.x;
          ty = b.y;
        }
      }
    }
    if (near < 0.7 && near < bouleBest(spots, side)) {
      const ex = tx, ey = ty - cy;
      const e = Math.sqrt(ex * ex + ey * ey);
      s.plans.push({ cue: { dx: ex, dy: ey, power: boulePowerFor(len, e + 2), loft: 0.12, spin: 0 }, score: 0 });
      s.plans.push({ cue: { dx: ex, dy: ey, power: boulePowerFor(len, e + 1), loft: 0.95, spin: 0 }, score: 0 });
    }
  }
  return s;
}

/** How good the court is for `side` when the balls lie as `spots` (the jack's own throw: how near
 *  the middle of its range it lies). */
function judge(s: BouleSearch, spots: BouleSpot[]): number {
  const j = bouleJack(spots);
  if (s.kind == 1) {
    if (j == null) {
      return -100;
    }
    const r = jackRange(s.len);
    const mid = circleY(s.len) + (r[0] + r[1]) / 2;
    return -bouleDist(j.x, j.y, 0, mid);
  }
  if (j == null) {
    return -10;
  }
  const pts = bouleScore(spots, s.sides);
  let theirs = 0;
  for (let k = 0; k < pts.length; k++) {
    if (k != s.side && pts[k] > theirs) {
      theirs = pts[k];
    }
  }
  const mine = bouleBest(spots, s.side);
  return pts[s.side] - theirs - (mine < 5 ? mine : 5) * 0.4;
}

/** Tries the next throws by up to `budget` steps; how many it used. */
export function bouleBotStep(s: BouleSearch, budget: number): number {
  let used = 0;
  while (!s.done && used < budget) {
    if (s.run == null) {
      if (s.next >= s.plans.length) {
        s.done = true;
        break;
      }
      const balls = bouleBalls(s.spots);
      s.run = bouleStart(balls, s.len, s.hw, s.kind, s.side, s.plans[s.next].cue);
    }
    const run = s.run;
    if (run == null) {
      break;
    }
    const before = run.steps;
    bouleStep(run, budget - used < 400 ? budget - used : 400);
    used = used + (run.steps - before) + 1;
    if (run.done) {
      s.plans[s.next].score = judge(s, bouleKeep(run.balls)) + (hashPair(s.seed, s.next) % 100) / 2000;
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
export function bouleBotThrow(s: BouleSearch): BouleCue {
  const p = s.plans[s.best < 0 ? 0 : s.best].cue;
  return bouleWobble(p, s.seed, aimErr(s.level), powerErr(s.level));
}

/** The power a throw needs to go to the jack, for the page's first guess (`bouleAimed`'s inverse). */
export function boulePowerTo(len: number, spots: BouleSpot[]): number {
  const j = bouleJack(spots);
  if (j == null) {
    const r = jackRange(len);
    return boulePowerFor(len, (r[0] + r[1]) / 2);
  }
  return boulePowerFor(len, bouleDist(j.x, j.y, 0, circleY(len)));
}

