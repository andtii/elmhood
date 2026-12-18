// Bowling (OakValley bowling, AGENTS.md section 59): the ball down the lane and the ten pins from a
// throw until everything lies still. The game server runs it (server/src/bowling.velt) and counts
// the pins from where they end; every page runs the same throw from the same pins to draw it and
// comes to the same places bit for bit: fixed steps, only + - * / and sqrt, always the same order.
//
// The lane's frame: x across it (-BOWL_HW..BOWL_HW, right as the bowler sees it positive), y along
// it from the foul line (0) to the pit. Metres, seconds. Seen from above: the ball skids on the oil,
// then hooks by its spin on the dry back end; it falls into a gutter past the lane's edge (or is
// turned back by the bumpers, for children); the pins are discs that the ball and each other knock
// over. A pin hit hard enough is down: it slides on, wider as it tips (its top sweeps the deck),
// bounces off the kickbacks beside the deck and drops into the pit. Plain TypeScript Velt compiles.

/** Half the lane's width (41.5 in). */
export const BOWL_HW = 0.527;
/** A gutter's width; the kickback walls beside the pin deck stand at BOWL_HW + this. */
export const BOWL_GUTTER = 0.235;
/** The head pin's spot: 60 ft from the foul line. */
export const BOWL_HEAD = 18.288;
/** Where the pin deck ends and the pit begins. */
export const BOWL_PIT = 19.25;
/** Where the oil ends (40 ft): the ball begins to hook. */
export const BOWL_OIL = 12.2;
/** The ball's radius (8.5 in). */
export const BOWL_R = 0.1085;
/** A standing pin's radius at its belly; a falling one reaches wider. */
export const PIN_R = 0.0605, PIN_DOWN_R = 0.085;
/** A pin's mass (kg). */
export const PIN_M = 1.55;
/** One step (s); a throw is followed at most this many steps (15 s). */
export const BOWL_DT = 1 / 600, BOWL_MAX_STEPS = 9000;
/** Where across the approach the ball may be let go (m from the middle). */
export const BOWL_X_MOST = 0.45;
/** The slowest and fastest throw (m/s): power 0 and 1. */
export const BOWL_V_MIN = 3.4, BOWL_V_MAX = 9.4;
/** The balls on the rack: lb (6 to 16). */
export const BOWL_LB_MIN = 6, BOWL_LB_MAX = 16;

const HOOK = 0.034;          // the dry back end's bend at full spin (1/m): some 0.6 m over it
const OIL_SLOW = 0.08, DRY_SLOW = 0.3;
const PIN_SLOW = 2.4, STAND_SLOW = 7;
const E_BALL = 0.72, E_PIN = 0.62, E_WALL = 0.5, E_BUMP = 0.55;
const KNOCK_BALL = 0.25, KNOCK_PIN = 0.75;
const ROW = 0.26396, SP = 0.1524;

/** Which row pin `n` (1..10) stands in: the head pin, then rows of 2, 3 and 4 (7 left, 10 right). */
function pinRow(n: number): number {
  return n < 2 ? 0 : n < 4 ? 1 : n < 7 ? 2 : 3;
}

/** Where across the lane pin `n` stands (no table of spots: the server may not read module arrays under a lock). */
export function pinX(n: number): number {
  const row = pinRow(n), first = row == 0 ? 1 : row == 1 ? 2 : row == 2 ? 4 : 7;
  return (2 * (n - first) - row) * SP;
}

/** How far down the lane pin `n` stands. */
export function pinY(n: number): number {
  return BOWL_HEAD + pinRow(n) * ROW;
}

/** A pin: its number (1..10), where, its speed, down (knocked over), on (not yet in the pit),
 *  and the step it went down at with the way it fell (for the drawing). */
export type BowlPin = { n: number; x: number; y: number; vx: number; vy: number; down: boolean; on: boolean; at: number; fx: number; fy: number };

/** The ball: where, its speed, the spin left on it, whether in a gutter, past the pins. */
export type BowlBall = { x: number; y: number; vx: number; vy: number; spin: number; m: number; gutter: boolean; gone: boolean };

/** A throw: where across the approach (x), the direction (forwards), the power 0..1, the spin
 *  -1..1 (negative hooks to the left, as a right-hander's ball; positive to the right), the ball's weight (lb), the bumpers up (1) or down (0). */
export type BowlCue = { x: number; dx: number; dy: number; power: number; spin: number; weight: number; bumpers: number };

/** A moment worth a sound: `k` 0 ball on pin, 1 pin on pin, 2 ball into a gutter, 3 ball into the
 *  pit, 4 pin on the kickback or into the pit, 5 ball off a bumper; at step `t`, how hard. */
export type BowlHit = { k: number; t: number; v: number };

/** A throw being run. */
export type BowlRun = { ball: BowlBall; pins: BowlPin[]; bumpers: boolean; steps: number; done: boolean; hits: BowlHit[] };

/** A full rack. */
export function bowlRack(): BowlPin[] {
  const out: BowlPin[] = [];
  for (let i = 0; i < 10; i++) {
    out.push({ n: i + 1, x: pinX(i + 1), y: pinY(i + 1), vx: 0, vy: 0, down: false, on: true, at: -1, fx: 0, fy: 0 });
  }
  return out;
}

/** Pins standing at these places (n, x, y). */
export function bowlPinsAt(spots: number[][]): BowlPin[] {
  const out: BowlPin[] = [];
  for (const s of spots) {
    out.push({ n: s[0], x: s[1], y: s[2], vx: 0, vy: 0, down: false, on: true, at: -1, fx: 0, fy: 0 });
  }
  return out;
}

function clampN(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** The ball's speed (m/s) for a power. */
export function bowlSpeed(power: number): number {
  return BOWL_V_MIN + (BOWL_V_MAX - BOWL_V_MIN) * clampN(power, 0, 1);
}

/** The direction a throw may take: forwards, at most some 8° off straight. */
export function bowlDir(dx: number, dy: number): number[] {
  const l = Math.sqrt(dx * dx + dy * dy);
  let ux = l > 0 ? dx / l : 0, uy = l > 0 ? dy / l : 1;
  if (uy < 0.99) {
    ux = ux < 0 ? -0.141 : 0.141;
    uy = 0.99;
  }
  return [ux, uy];
}

/** The ball as it leaves the hand. */
export function bowlBall(cue: BowlCue): BowlBall {
  const d = bowlDir(cue.dx, cue.dy);
  const v = bowlSpeed(cue.power);
  const lb = clampN(Math.floor(cue.weight), BOWL_LB_MIN, BOWL_LB_MAX);
  return { x: clampN(cue.x, -BOWL_X_MOST, BOWL_X_MOST), y: 0, vx: d[0] * v, vy: d[1] * v, spin: clampN(cue.spin, -1, 1), m: lb * 0.4536, gutter: false, gone: false };
}

/** Starts a throw at these pins (moved: pass copies to keep them). */
export function bowlStart(pins: BowlPin[], cue: BowlCue): BowlRun {
  return { ball: bowlBall(cue), pins, bumpers: cue.bumpers == 1, steps: 0, done: false, hits: [] };
}

/** One step of the ball alone (no pins): rolling, the hook, the gutter or the bumpers. Whether it
 *  went off a bumper or into a gutter, as BowlHit's k (5, 2), else -1. */
function moveBall(b: BowlBall, bumpers: boolean): number {
  if (b.gone) {
    return -1;
  }
  let what = -1;
  const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  const slow = (b.y < BOWL_OIL ? OIL_SLOW : DRY_SLOW) * BOWL_DT;
  if (v <= slow) {
    b.vx = 0;
    b.vy = 0;
    return -1;
  }
  b.vx = b.vx - b.vx / v * slow;
  b.vy = b.vy - b.vy / v * slow;
  if (!b.gutter && b.y >= BOWL_OIL) {
    // the hook bends the way by the distance rolled, not the time: as much for a slow ball as a fast one
    b.vx = b.vx + b.spin * HOOK * b.vy * b.vy * BOWL_DT;
  }
  b.x = b.x + b.vx * BOWL_DT;
  b.y = b.y + b.vy * BOWL_DT;
  if (!b.gutter) {
    const edge = bumpers ? BOWL_HW - 0.03 : BOWL_HW;
    if (b.x > edge || b.x < -edge) {
      if (bumpers) {
        b.x = b.x > 0 ? edge : -edge;
        b.vx = -b.vx * E_BUMP;
        what = 5;
      } else {
        // into the gutter: on down it, straight, to the pit
        b.gutter = true;
        b.x = b.x > 0 ? BOWL_HW + BOWL_GUTTER / 2 : -BOWL_HW - BOWL_GUTTER / 2;
        b.vx = 0;
        what = 2;
      }
    }
  }
  if (b.y > BOWL_PIT) {
    b.gone = true;
    b.vx = 0;
    b.vy = 0;
  }
  return what;
}

/** Ball (mass m) against a pin: whether they touch and close, and how fast they closed (-1: apart). */
function hitBall(b: BowlBall, p: BowlPin): number {
  const dx = p.x - b.x, dy = p.y - b.y;
  const r = BOWL_R + (p.down ? PIN_DOWN_R : PIN_R);
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r || d2 == 0) {
    return -1;
  }
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d;
  const closing = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny;
  const mb = b.m, mp = PIN_M;
  if (closing > 0) {
    const j = closing * (1 + E_BALL) / (1 / mb + 1 / mp);
    b.vx = b.vx - j / mb * nx;
    b.vy = b.vy - j / mb * ny;
    p.vx = p.vx + j / mp * nx;
    p.vy = p.vy + j / mp * ny;
  }
  // the pin gives way (the ball hardly moves)
  const push = r - d + 1e-7;
  const share = mb / (mb + mp);
  b.x = b.x - nx * push * (1 - share);
  b.y = b.y - ny * push * (1 - share);
  p.x = p.x + nx * push * share;
  p.y = p.y + ny * push * share;
  return closing > 0 ? closing : 0;
}

/** Two pins (`i`, `k` of `pins`) against each other (as hitBall). */
function hitPins(pins: BowlPin[], i: number, k: number): number {
  const a = pins[i];
  const c = pins[k];
  const dx = c.x - a.x, dy = c.y - a.y;
  const r = (a.down ? PIN_DOWN_R : PIN_R) + (c.down ? PIN_DOWN_R : PIN_R);
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r || d2 == 0) {
    return -1;
  }
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d;
  const closing = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
  if (closing > 0) {
    const j = closing * (1 + E_PIN) / 2;
    a.vx = a.vx - j * nx;
    a.vy = a.vy - j * ny;
    c.vx = c.vx + j * nx;
    c.vy = c.vy + j * ny;
  }
  const push = (r - d) / 2 + 1e-7;
  a.x = a.x - nx * push;
  a.y = a.y - ny * push;
  c.x = c.x + nx * push;
  c.y = c.y + ny * push;
  return closing > 0 ? closing : 0;
}

function knock(p: BowlPin, step: number) {
  if (p.down) {
    return;
  }
  p.down = true;
  p.at = step;
  const v = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
  p.fx = v > 0 ? p.vx / v : 0;
  p.fy = v > 0 ? p.vy / v : 1;
}

function pinMoving(p: BowlPin): boolean {
  return p.on && (p.vx != 0 || p.vy != 0);
}

/** Runs the throw on by up to `n` steps; whether everything lies still. */
export function bowlStep(run: BowlRun, n: number): boolean {
  const b = run.ball, pins = run.pins;
  const wall = BOWL_HW + BOWL_GUTTER;
  for (let k = 0; k < n && !run.done; k++) {
    const wasGone = b.gone;
    const bw = moveBall(b, run.bumpers);
    if (bw >= 0) {
      run.hits.push({ k: bw, t: run.steps, v: Math.sqrt(b.vx * b.vx + b.vy * b.vy) });
    }
    if (b.gone && !wasGone) {
      run.hits.push({ k: 3, t: run.steps, v: 1 });
    }
    let any = !b.gone && (b.vx != 0 || b.vy != 0);
    for (const p of pins) {
      if (pinMoving(p)) {
        any = true;
        const v = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        const slow = (p.down ? PIN_SLOW : STAND_SLOW) * BOWL_DT;
        if (v <= slow) {
          p.vx = 0;
          p.vy = 0;
        } else {
          p.vx = p.vx - p.vx / v * slow;
          p.vy = p.vy - p.vy / v * slow;
          p.x = p.x + p.vx * BOWL_DT;
          p.y = p.y + p.vy * BOWL_DT;
        }
      }
    }
    if (!any || run.steps >= BOWL_MAX_STEPS) {
      b.vx = 0;
      b.vy = 0;
      for (const p of pins) {
        p.vx = 0;
        p.vy = 0;
      }
      run.done = true;
      break;
    }
    // the ball meets pins only on the lane (not from the gutter) and near the deck
    if (!b.gone && !b.gutter && b.y > BOWL_HEAD - 0.4) {
      for (const p of pins) {
        if (p.on) {
          const v = hitBall(b, p);
          if (v >= 0) {
            if (v > KNOCK_BALL) {
              knock(p, run.steps);
            }
            if (v > 0.05) {
              run.hits.push({ k: 0, t: run.steps, v });
            }
          }
        }
      }
    }
    for (let i = 0; i < pins.length; i++) {
      if (!pins[i].on) {
        continue;
      }
      const am = pinMoving(pins[i]);
      for (let j = i + 1; j < pins.length; j++) {
        if (pins[j].on && (am || pinMoving(pins[j]))) {
          const v = hitPins(pins, i, j);
          if (v > KNOCK_PIN) {
            knock(pins[i], run.steps);
            knock(pins[j], run.steps);
          }
          if (v > 0.1) {
            run.hits.push({ k: 1, t: run.steps, v });
          }
        }
      }
    }
    for (const p of pins) {
      if (!p.on) {
        continue;
      }
      // off the lane's edge a pin falls; beside the deck the kickbacks throw it back
      if (!p.down && (p.x > BOWL_HW || p.x < -BOWL_HW)) {
        knock(p, run.steps);
      }
      if (p.x > wall || p.x < -wall) {
        p.x = p.x > 0 ? wall : -wall;
        p.vx = -p.vx * E_WALL;
        run.hits.push({ k: 4, t: run.steps, v: Math.sqrt(p.vx * p.vx + p.vy * p.vy) });
      }
      if (p.y > BOWL_PIT || p.y < BOWL_HEAD - 3) {
        knock(p, run.steps);
        p.on = false;
        p.vx = 0;
        p.vy = 0;
        run.hits.push({ k: 4, t: run.steps, v: 0.5 });
      }
    }
    run.steps = run.steps + 1;
  }
  return run.done;
}

/** A whole throw at once. */
export function bowlThrow(pins: BowlPin[], cue: BowlCue): BowlRun {
  const run = bowlStart(pins, cue);
  while (!bowlStep(run, 1000)) {
    // on
  }
  return run;
}

/** The pins still standing after a throw (n, x, y): those that are neither down nor gone. */
export function bowlStanding(pins: BowlPin[]): number[][] {
  const out: number[][] = [];
  for (const p of pins) {
    if (p.on && !p.down) {
      out.push([p.n, p.x, p.y]);
    }
  }
  return out;
}

/** The ball's way alone (no pins), every `every` steps a point [x, y], until it passes `toY` or
 *  falls into a gutter: the aim's curve on the page, and the computer's aim. */
export function bowlPath(cue: BowlCue, toY: number, every: number): number[][] {
  const b = bowlBall(cue);
  const out: number[][] = [[b.x, b.y]];
  const bumpers = cue.bumpers == 1;
  let s = 1;
  let last = 0;
  for (; s < BOWL_MAX_STEPS && b.y < toY && !b.gone; s++) {
    moveBall(b, bumpers);
    if (b.vx == 0 && b.vy == 0) {
      break;
    }
    if (s % every == 0 || b.gutter) {
      out.push([b.x, b.y]);
      last = s;
    }
    if (b.gutter) {
      break;
    }
  }
  if (last != s && !b.gutter) {
    out.push([b.x, b.y]);
  }
  return out;
}

/** Where across the lane the ball is when it reaches `toY` (or where it left the lane). */
export function bowlXAt(cue: BowlCue, toY: number): number {
  const p = bowlPath(cue, toY, 1000000);
  return p[p.length - 1][0];
}

/** How far from `tx` at `ty` a throw in direction dx ends up. */
function aimMiss(cue: BowlCue, dx: number, tx: number, ty: number): number {
  return bowlXAt({ x: cue.x, dx, dy: 1, power: cue.power, spin: cue.spin, weight: cue.weight, bumpers: 0 }, ty) - tx;
}

/** The direction (dx, with dy 1) that brings a throw from cue.x to `tx` at `ty`, with its power
 *  and spin: a few rounds of the secant method on the ball's way. */
export function bowlAim(cue: BowlCue, tx: number, ty: number): number {
  let a = (tx - cue.x) / ty, fa = aimMiss(cue, a, tx, ty);
  let c = a + 0.01, fc = aimMiss(cue, c, tx, ty);
  for (let i = 0; i < 6; i++) {
    if (fc == fa) {
      break;
    }
    const n = c - fc * (c - a) / (fc - fa);
    a = c;
    fa = fc;
    c = clampN(n, -0.14, 0.14);
    fc = aimMiss(cue, c, tx, ty);
    if (fc < 0.002 && fc > -0.002) {
      break;
    }
  }
  return c;
}
