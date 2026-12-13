// Shuffleboard (table shuffleboard, AGENTS.md section 50): the pucks on the long pub table from a
// throw until they lie still. The game server runs it (server/src/shuffle.velt) and scores from
// where they lie; every page runs the same throw from the same pucks to draw it and comes to the
// same places bit for bit: fixed steps, only + - * / and sqrt, always the same order of work.
//
// The table's frame: x across the bed (-SHUF_HW..SHUF_HW), y along it, the end one throws from at
// -len/2, the far end (the scoring end) at +len/2. Metres, seconds. A puck slides on the sand and
// slows evenly; two pucks bounce off each other; a puck whose middle passes a side falls into the
// gutter, one whose middle passes the far end falls off it. Plain TypeScript Velt compiles too.

/** Half the bed's width (a 20 inch bed). */
export const SHUF_HW = 0.254;
/** A puck's radius (2 5/16 inch pucks). */
export const SHUF_R = 0.0294;
/** One step (s). */
export const SHUF_DT = 1 / 600;
/** A throw is followed at most this many steps (25 s). */
export const SHUF_MAX_STEPS = 15000;
/** How hard the sand slows a puck (m/s²). */
export const SHUF_SLOW = 0.42;
/** Where a puck is released: this far (m) in from the thrower's end. */
export const SHUF_START = 0.12;

const SLOW_STEP = SHUF_SLOW * SHUF_DT;
const E_PUCK = 0.82;
const D2 = 4 * SHUF_R * SHUF_R;

/** The bed's length (m) on a table of outer length `outer`: what the room gives, less the ends. */
export function shufLen(outer: number): number {
  const l = outer - 0.3;
  return l < 2.4 ? 2.4 : l > 6.6 ? 6.6 : l;
}

/** The fastest throw (m/s) on a bed of length `len`: a little past the far end. */
export function shufVMax(len: number): number {
  return Math.sqrt(2 * SHUF_SLOW * len * 1.15);
}

/** A puck: its side (0 or 1), where it is, its speed, and whether it is still on the table. */
export type ShufPuck = { side: number; x: number; y: number; vx: number; vy: number; on: boolean };

/** A throw: where across the end it is released (x), the direction (any length) and the power 0..1. */
export type ShufCue = { x: number; dx: number; dy: number; power: number };

/** A moment worth a sound: `k` 0 puck on puck, 1 into a gutter or off the end; at step `t`, how hard. */
export type ShufHit = { k: number; t: number; v: number };

/** A throw being run: the pucks (the thrown one last), steps, done, the sounds. */
export type ShufRun = { pucks: ShufPuck[]; len: number; steps: number; done: boolean; hits: ShufHit[] };

export function shufPuck(side: number, x: number, y: number): ShufPuck {
  return { side, x, y, vx: 0, vy: 0, on: true };
}

/** Starts a throw by `side` on a bed of length `len`: a new puck at the thrower's end. `pucks`
 *  are moved (pass a copy to keep them). */
export function shufStart(pucks: ShufPuck[], len: number, side: number, cue: ShufCue): ShufRun {
  const l = Math.sqrt(cue.dx * cue.dx + cue.dy * cue.dy);
  const p = cue.power < 0 ? 0 : cue.power > 1 ? 1 : cue.power;
  // how far it slides grows evenly with the power: from 30 % of the bed to a little past its end
  const v = Math.sqrt(2 * SHUF_SLOW * len * 1.15 * (0.3 + 0.7 * p));
  const x = cue.x < -SHUF_HW + SHUF_R ? -SHUF_HW + SHUF_R : cue.x > SHUF_HW - SHUF_R ? SHUF_HW - SHUF_R : cue.x;
  const t = shufPuck(side, x, -len / 2 + SHUF_START);
  // forwards only: a throw goes down the table, at most some 20° off straight
  let dx = l > 0 ? cue.dx / l : 0, dy = l > 0 ? cue.dy / l : 1;
  if (dy < 0.94) {
    const s = dx < 0 ? -1 : 1;
    dx = s * 0.3412;
    dy = 0.94;
  }
  t.vx = dx * v;
  t.vy = dy * v;
  pucks.push(t);
  return { pucks, len, steps: 0, done: false, hits: [] };
}

function moving(p: ShufPuck): boolean {
  return p.on && (p.vx != 0 || p.vy != 0);
}

/** Two pucks (`i`, `k` of `pucks`) that touch and close bounce apart: how fast they closed (-1: apart). */
function collide(pucks: ShufPuck[], i: number, k: number): number {
  const a = pucks[i];
  const b = pucks[k];
  const dx = b.x - a.x, dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  if (d2 >= D2 || d2 == 0) {
    return -1;
  }
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing > 0) {
    const j = closing * (1 + E_PUCK) / 2;
    a.vx = a.vx - j * nx;
    a.vy = a.vy - j * ny;
    b.vx = b.vx + j * nx;
    b.vy = b.vy + j * ny;
  }
  const push = (2 * SHUF_R - d) / 2 + 1e-7;
  a.x = a.x - nx * push;
  a.y = a.y - ny * push;
  b.x = b.x + nx * push;
  b.y = b.y + ny * push;
  return closing > 0 ? closing : 0;
}

/** Runs the throw on by up to `n` steps; whether everything lies still. */
export function shufStep(run: ShufRun, n: number): boolean {
  const pucks = run.pucks;
  const end = run.len / 2;
  for (let k = 0; k < n && !run.done; k++) {
    let any = false;
    for (const p of pucks) {
      if (moving(p)) {
        any = true;
        const v = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        if (v <= SLOW_STEP) {
          p.vx = 0;
          p.vy = 0;
        } else {
          p.vx = p.vx - p.vx / v * SLOW_STEP;
          p.vy = p.vy - p.vy / v * SLOW_STEP;
          p.x = p.x + p.vx * SHUF_DT;
          p.y = p.y + p.vy * SHUF_DT;
        }
      }
    }
    if (!any || run.steps >= SHUF_MAX_STEPS) {
      for (const p of pucks) {
        p.vx = 0;
        p.vy = 0;
      }
      run.done = true;
      break;
    }
    for (let i = 0; i < pucks.length; i++) {
      if (!pucks[i].on) {
        continue;
      }
      const am = moving(pucks[i]);
      for (let j = i + 1; j < pucks.length; j++) {
        if (pucks[j].on && (am || moving(pucks[j]))) {
          const v = collide(pucks, i, j);
          if (v > 0.05) {
            run.hits.push({ k: 0, t: run.steps, v });
          }
        }
      }
    }
    for (const p of pucks) {
      if (p.on && (p.x > SHUF_HW || p.x < -SHUF_HW || p.y > end)) {
        run.hits.push({ k: 1, t: run.steps, v: Math.sqrt(p.vx * p.vx + p.vy * p.vy) });
        p.on = false;
        p.vx = 0;
        p.vy = 0;
      }
    }
    run.steps = run.steps + 1;
  }
  return run.done;
}

/** A whole throw at once. */
export function shufThrow(pucks: ShufPuck[], len: number, side: number, cue: ShufCue): ShufRun {
  const run = shufStart(pucks, len, side, cue);
  while (!shufStep(run, 1000)) {
    // on
  }
  return run;
}

/** The scoring lines, as distances (m) from the far end: the 3 line, the 2 line, the foul line. */
export function shufLines(len: number): number[] {
  const foul = 1.83 < len * 0.5 ? 1.83 : len * 0.5;
  return [0.1524, 0.3048, foul];
}

/** What a puck lying at y is worth (0: short of the foul line). A puck must be wholly past a line
 *  to count for it; one hanging over the far end is worth 4. */
export function shufValue(len: number, y: number): number {
  const end = len / 2;
  if (y > end) {
    return 0;
  }
  if (y + SHUF_R > end) {
    return 4;
  }
  const l = shufLines(len);
  const near = y - SHUF_R;
  return near >= end - l[0] ? 3 : near >= end - l[1] ? 2 : near >= end - l[2] ? 1 : 0;
}
