// Boule (AGENTS.md section 62): the balls on the gravel court from a throw until they lie still.
// The game server runs it (server/src/boule.velt) and scores from where they lie; every page runs
// the same throw from the same balls to draw it and comes to the same places bit for bit: fixed
// steps, only + - * / and sqrt, always the same order of work.
//
// The court's frame: x across it (-hw..hw), y along it, the end one throws from at -len/2, the far
// end at +len/2; h is how high a ball's underside is over the gravel. Metres, seconds. A ball flies
// in an arc (no air: a boule is heavy), lands with a little hop and loses most of its speed in the
// gravel (more when it comes down steep), then rolls and slows in patches; skruv bends its roll to one
// side. Balls meet as spheres, in three dimensions, so a ball that lands on another knocks it away
// (a carreau) and the light jack flies off when a boule meets it. A low wooden board (kant) runs
// round the court: a rolling ball bounces off it, one flying over it is out. Plain TypeScript Velt
// compiles too.

/** A boule's and the jack's radius (a 75 mm boule, a 30 mm jack). */
export const BOULE_R = 0.0375, JACK_R = 0.015;
/** Their masses (kg). */
export const BOULE_M = 0.7, JACK_M = 0.02;
/** One step (s). */
export const BOULE_DT = 1 / 400;
/** A throw is followed at most this many steps (20 s). */
export const BOULE_MAX_STEPS = 8000;
/** The throwing circle's middle: this far (m) in from the end one throws from. */
export const BOULE_CIRCLE = 1;
/** How high (m) a ball leaves the hand: a player bent at the knees. */
export const BOULE_HAND = 0.55;
/** The board round the court: how high it stands (m). */
export const BOULE_KANT = 0.12;
/** How far (m) the jack must lie from the circle: at least, at most (the court's length allowing). */
export const JACK_MIN = 5, JACK_MAX = 10;

const G = 9.81;
/** How hard the gravel slows a rolling boule, and the lighter jack (m/s²). */
const ROLL_BOULE = 1.7, ROLL_JACK = 2.6;
/** Skruv: how hard it bends the roll sideways at full (m/s²), and how fast that fades (1/s). */
const SPIN_A = 0.9, SPIN_FADE = 0.7;
/** How much of its fall a ball keeps as a hop, and below what falling speed it doesn't hop. */
const HOP = 0.2, HOP_MIN = 1.1;
/** Steel on steel, and steel on the jack. */
const E_STEEL = 0.72, E_JACK = 0.6;
/** What the board gives back of a ball's speed into it. */
const E_KANT = 0.35;

/** A ball: a boule (kind 0) of `side`, or the jack (kind 1, side -1); where it is, how fast it goes,
 *  its skruv (m/s² sideways while it rolls), whether it is still on the court. */
export type BouleBall = { kind: number; side: number; x: number; y: number; h: number; vx: number; vy: number; vh: number; spin: number; on: boolean };

/** A throw: the direction (any length, forwards), the power 0..1 (how far), the loft 0..1 (0 rolls
 *  most of the way, 1 a high lob that lands near where it stops) and the skruv -1..1 (+: bends
 *  towards +x). */
export type BouleCue = { dx: number; dy: number; power: number; loft: number; spin: number };

/** A moment worth a sound: `k` 0 ball on ball (`v` how hard; `j` 1 when the jack was in it), 1 a
 *  landing in the gravel, 2 the board, 3 out of the court; at step `t`. `b` is the ball's index. */
export type BouleHit = { k: number; t: number; v: number; j: number; b: number };

/** A throw being run: the balls (the thrown one last), the court, steps, done, the sounds. */
export type BouleRun = { balls: BouleBall[]; len: number; hw: number; steps: number; done: boolean; hits: BouleHit[] };

export function bouleBall(kind: number, side: number, x: number, y: number): BouleBall {
  return { kind, side, x, y, h: 0, vx: 0, vy: 0, vh: 0, spin: 0, on: true };
}

function rad(b: BouleBall): number {
  return b.kind == 1 ? JACK_R : BOULE_R;
}

function mass(b: BouleBall): number {
  return b.kind == 1 ? JACK_M : BOULE_M;
}

/** Where the circle's middle is along the court (y). */
export function circleY(len: number): number {
  return -len / 2 + BOULE_CIRCLE;
}

/** The farthest a throw at full power aims for (m from the circle): a little past the far board. */
export function bouleReach(len: number): number {
  return len - BOULE_CIRCLE + 0.6;
}

/** How far (m from the circle) a throw at power `p` 0..1 should go in all, landing and rolling. */
export function bouleAimed(len: number, p: number): number {
  const q = p < 0 ? 0 : p > 1 ? 1 : p;
  return 1.2 + q * (bouleReach(len) - 1.2);
}

// Model the backspin on a high steel lob as extra grip at impact. Same
// impulse in the range solver and on the court, including the small hop.
function retained(down: number, flat: number, steel: boolean): number {
  const steep = down / (down + flat + 1e-9);
  const bite = steel && steep > 0.55 ? (steep - 0.55) * 0.42 : 0;
  return 0.8 - 0.6 * steep - bite;
}

// A shallow harder strip and softer shoulders, continuous across the rake marks.
function resistance(x: number, y: number): number {
  const across = x + 0.26 * y;
  return 1.035 - 0.09 / (1 + 6 * across * across);
}

/** How far a ball leaving the hand at `u` across and `t * u` up goes in all, by its arc, its hop
 *  and its roll (what `move` does, worked out at once; near enough to aim by). */
function goes(u: number, t: number, roll: number): number {
  const up = t * u;
  const down = Math.sqrt(up * up + 2 * G * BOULE_HAND);
  const carry = (u * (up + down)) / G;
  const keep = retained(down, u, roll == ROLL_BOULE);
  let w = u * keep;
  let hop = 0;
  if (down > HOP_MIN) {
    const vh = down * HOP;
    hop = (w * 2 * vh) / G;
    w = w * retained(vh, w, roll == ROLL_BOULE);
  }
  return carry + hop + (w * w) / (2 * roll);
}

/** The throw's first speed: across (u, along the direction) and up, so that it goes `bouleAimed` in
 *  all. The loft sets the slope: low rolls far, high flies nearly all the way. */
export function bouleLaunch(len: number, kind: number, cue: BouleCue): number[] {
  const l = cue.loft < 0 ? 0 : cue.loft > 1 ? 1 : cue.loft;
  const t = 0.12 + 1.5 * l;
  const want = bouleAimed(len, cue.power);
  const roll = kind == 1 ? ROLL_JACK : ROLL_BOULE;
  let lo = 0, hi = 30;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (goes(mid, t, roll) < want) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const u = (lo + hi) / 2;
  return [u, t * u];
}

/** The direction a throw goes, made a unit vector and kept forwards: at most some 40° off straight. */
export function bouleDir(dx: number, dy: number): number[] {
  const l = Math.sqrt(dx * dx + dy * dy);
  let x = l > 0 ? dx / l : 0, y = l > 0 ? dy / l : 1;
  if (y < 0.766) {
    const s = x < 0 ? -1 : 1;
    x = s * 0.6428;
    y = 0.766;
  }
  return [x, y];
}

/** Starts a throw by `side` of a boule (kind 0) or the jack (kind 1) on a court `len` long and
 *  `hw` half wide: a new ball leaves the hand over the circle. `balls` are moved (pass a copy). */
export function bouleStart(balls: BouleBall[], len: number, hw: number, kind: number, side: number, cue: BouleCue): BouleRun {
  const d = bouleDir(cue.dx, cue.dy);
  const v = bouleLaunch(len, kind, cue);
  const b = bouleBall(kind, kind == 1 ? -1 : side, 0, circleY(len));
  b.h = BOULE_HAND;
  b.vx = d[0] * v[0];
  b.vy = d[1] * v[0];
  b.vh = v[1];
  const s = cue.spin < -1 ? -1 : cue.spin > 1 ? 1 : cue.spin;
  b.spin = s * SPIN_A;
  balls.push(b);
  return { balls, len, hw, steps: 0, done: false, hits: [] };
}

function moving(b: BouleBall): boolean {
  return b.on && (b.vx != 0 || b.vy != 0 || b.vh != 0 || b.h > 0);
}

/** One ball on by a step: flying, landing, or rolling in the gravel. */
function move(run: BouleRun, i: number) {
  const b = run.balls[i];
  if (b.h > 0 || b.vh > 0) {
    b.vh = b.vh - G * BOULE_DT;
    b.x = b.x + b.vx * BOULE_DT;
    b.y = b.y + b.vy * BOULE_DT;
    b.h = b.h + b.vh * BOULE_DT;
    if (b.h <= 0) {
      // down in the gravel: it keeps less of its speed the steeper it comes down
      const down = -b.vh;
      const flat = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      const keep = retained(down, flat, b.kind == 0);
      b.vx = b.vx * keep;
      b.vy = b.vy * keep;
      b.h = 0;
      b.vh = down > HOP_MIN ? down * HOP : 0;
      run.hits.push({ k: 1, t: run.steps, v: down, j: b.kind, b: i });
    }
    return;
  }
  const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  const slow = (b.kind == 1 ? ROLL_JACK : ROLL_BOULE) * resistance(b.x, b.y) * BOULE_DT;
  if (v <= slow) {
    b.vx = 0;
    b.vy = 0;
    b.spin = 0;
    return;
  }
  let vx = b.vx - (b.vx / v) * slow;
  let vy = b.vy - (b.vy / v) * slow;
  if (b.spin != 0) {
    // skruv: a push to the side of the way it rolls (+: to its right)
    const k = b.spin * BOULE_DT;
    vx = vx + (vy / v) * k;
    vy = vy - (b.vx / v) * k;
    b.spin = b.spin - b.spin * SPIN_FADE * BOULE_DT;
    // it never speeds up from the skruv
    const w = Math.sqrt(vx * vx + vy * vy);
    if (w > v - slow && w > 0) {
      vx = (vx / w) * (v - slow);
      vy = (vy / w) * (v - slow);
    }
  }
  b.vx = vx;
  b.vy = vy;
  b.x = b.x + vx * BOULE_DT;
  b.y = b.y + vy * BOULE_DT;
}

/** Two balls (`i`, `k`) that touch and close bounce apart, in three dimensions. */
function collide(run: BouleRun, i: number, k: number) {
  const a = run.balls[i];
  const b = run.balls[k];
  const ra = rad(a), rb = rad(b);
  const dx = b.x - a.x, dy = b.y - a.y, dh = b.h + rb - (a.h + ra);
  const d2 = dx * dx + dy * dy + dh * dh;
  const r = ra + rb;
  if (d2 >= r * r || d2 == 0) {
    return;
  }
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d, nh = dh / d;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny + (a.vh - b.vh) * nh;
  const ia = 1 / mass(a), ib = 1 / mass(b);
  if (closing > 0) {
    const e = a.kind == 1 || b.kind == 1 ? E_JACK : E_STEEL;
    const j = (closing * (1 + e)) / (ia + ib);
    a.vx = a.vx - j * ia * nx;
    a.vy = a.vy - j * ia * ny;
    a.vh = a.vh - j * ia * nh;
    b.vx = b.vx + j * ib * nx;
    b.vy = b.vy + j * ib * ny;
    b.vh = b.vh + j * ib * nh;
    if (closing > 0.08) {
      run.hits.push({ k: 0, t: run.steps, v: closing, j: a.kind == 1 || b.kind == 1 ? 1 : 0, b: k });
    }
  }
  // apart again, the lighter one moved the more; the gravel holds up whatever is pushed down
  const push = r - d + 1e-7;
  const sa = ia / (ia + ib), sb = ib / (ia + ib);
  a.x = a.x - nx * push * sa;
  a.y = a.y - ny * push * sa;
  a.h = a.h - nh * push * sa;
  b.x = b.x + nx * push * sb;
  b.y = b.y + ny * push * sb;
  b.h = b.h + nh * push * sb;
  ground(a);
  ground(b);
}

/** Nothing sinks into the gravel. */
function ground(q: BouleBall) {
  if (q.h <= 0) {
    q.h = 0;
    if (q.vh < 0) {
      q.vh = 0;
    }
  }
}

/** The board: a low ball bounces off it, a high one going over it is out of the court. */
function kant(run: BouleRun, i: number) {
  const b = run.balls[i];
  const r = rad(b);
  const ex = run.hw - r, ey = run.len / 2 - r;
  const over = b.h > BOULE_KANT;
  let hit = 0;
  if (b.x > ex || b.x < -ex) {
    if (over) {
      if (b.x > run.hw + r || b.x < -run.hw - r) {
        b.on = false;
      }
    } else {
      hit = b.vx < 0 ? -b.vx : b.vx;
      b.x = b.x > 0 ? ex : -ex;
      b.vx = -b.vx * E_KANT;
      b.spin = 0;
    }
  }
  if (b.on && (b.y > ey || b.y < -ey)) {
    if (over) {
      if (b.y > run.len / 2 + r || b.y < -run.len / 2 - r) {
        b.on = false;
      }
    } else {
      const v = b.vy < 0 ? -b.vy : b.vy;
      hit = v > hit ? v : hit;
      b.y = b.y > 0 ? ey : -ey;
      b.vy = -b.vy * E_KANT;
      b.spin = 0;
    }
  }
  if (!b.on) {
    run.hits.push({ k: 3, t: run.steps, v: 0, j: b.kind, b: i });
    b.vx = 0;
    b.vy = 0;
    b.vh = 0;
    b.h = 0;
    b.spin = 0;
  } else if (hit > 0.15) {
    run.hits.push({ k: 2, t: run.steps, v: hit, j: b.kind, b: i });
  }
}

/** Runs the throw on by up to `n` steps; whether everything lies still. */
export function bouleStep(run: BouleRun, n: number): boolean {
  const balls = run.balls;
  for (let s = 0; s < n && !run.done; s++) {
    let any = false;
    for (let i = 0; i < balls.length; i++) {
      if (moving(balls[i])) {
        any = true;
        move(run, i);
      }
    }
    if (!any || run.steps >= BOULE_MAX_STEPS) {
      for (const b of balls) {
        b.vx = 0;
        b.vy = 0;
        b.vh = 0;
        b.h = 0;
        b.spin = 0;
      }
      run.done = true;
      break;
    }
    for (let i = 0; i < balls.length; i++) {
      if (!balls[i].on) {
        continue;
      }
      const am = moving(balls[i]);
      for (let j = i + 1; j < balls.length; j++) {
        if (balls[j].on && (am || moving(balls[j]))) {
          collide(run, i, j);
        }
      }
    }
    for (let i = 0; i < balls.length; i++) {
      if (balls[i].on && moving(balls[i])) {
        kant(run, i);
      }
    }
    run.steps = run.steps + 1;
  }
  return run.done;
}

/** A whole throw at once. */
export function bouleThrow(balls: BouleBall[], len: number, hw: number, kind: number, side: number, cue: BouleCue): BouleRun {
  const run = bouleStart(balls, len, hw, kind, side, cue);
  while (!bouleStep(run, 1000)) {
    // on
  }
  return run;
}

/** How far apart two points on the court are (m). */
export function bouleDist(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx, dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}
