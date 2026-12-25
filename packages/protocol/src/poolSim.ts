// Pool (eight-ball, AGENTS.md section 49): the balls on the table, from one shot until all lie
// still. The game server runs it (server/src/pool.velt) and decides the rules from what happened;
// every client runs the same shot from the same balls to draw it, and comes to the same resting
// places bit for bit. So: fixed steps, only + - * / and sqrt (no Math.sin or friends, whose last
// bits differ between engines), always the same order of work.
//
// The table's frame: x across the bed (-POOL_HW..POOL_HW), y along it (-POOL_HL..POOL_HL), the head
// (where one breaks from) at -y, the foot spot at +POOL_HL / 2. Metres, seconds.
//
// The ball: a velocity v and the speed of its contact point with the cloth (the slip s = v + w x R,
// the spin's part along the cloth). While s isn't zero the ball slides: the cloth pulls v and s
// against s (so draw comes back, follow runs on); when s is zero it rolls and slows a little. A
// collision between two balls swaps their speed along the line of centres and leaves their spin,
// so s moves with v (stun, draw and follow come from that alone). Side spin (`w`, the spin about
// the vertical as rim speed) only shows at a cushion. Plain TypeScript the Velt server compiles too.

/** Half the bed's width and length (a 7 ft bar table: 0.99 x 1.98 m, cushion nose to nose). */
export const POOL_HW = 0.495, POOL_HL = 0.99;
/** A ball's radius (57.15 mm balls). */
export const POOL_R = 0.028575;
/** The cushion stops this far (m) from a corner, along each rail (the corner pocket's mouth)... */
export const POOL_CORNER = 0.084;
/** ...and this far each side of the middle of a long rail (the side pocket's). */
export const POOL_SIDE = 0.066;
/** One step of the simulation (s). */
export const POOL_DT = 1 / 800;
/** A shot is followed at most this many steps (25 s); whatever still moves then stops. */
export const POOL_MAX_STEPS = 20000;
/** The fastest the cue sends the cue ball (m/s): a hard break. */
export const POOL_V_MAX = 11;

const G = 9.81;
const MU_SLIDE = 0.2;           // ball on cloth while sliding
const MU_ROLL = 0.011;          // rolling resistance
const SPIN_DECAY = 0.9;         // side spin lost per second
const E_BALL = 0.94;            // restitution ball on ball
const E_RAIL = 0.78;            // ...ball on cushion
const RAIL_GRIP = 0.3;          // how much of the side spin a cushion turns into speed along it
const SLIDE_A = MU_SLIDE * G * POOL_DT;          // what sliding takes off v in one step
const SLIP_A = 3.5 * MU_SLIDE * G * POOL_DT;     // ...and off the slip (7/2 of it)
const ROLL_A = MU_ROLL * G * POOL_DT;            // what rolling takes off v in one step
const D2 = 4 * POOL_R * POOL_R;                  // two balls touch within this squared distance

/** One ball: number 0 is the cue ball, 8 the eight, 1..7 solids, 9..15 stripes. `hole` the pocket it
 *  went into (0..5, -1 on the table). */
export type PoolBall = { n: number; x: number; y: number; vx: number; vy: number; sx: number; sy: number; w: number; hole: number };

/** A shot: the direction (any length), the power 0..1, the cue's tip off the middle: `side` -1..1
 *  (left..right english), `spin` -1..1 (draw..follow). */
export type PoolCue = { dx: number; dy: number; power: number; side: number; spin: number };

/** What a shot did so far: the first ball the cue ball touched (-1: none yet), the balls potted in
 *  order (the cue ball as 0), whether a ball met a cushion after that first touch, steps run. */
export type PoolRun = { balls: PoolBall[]; rails: number[][]; first: number; potted: number[]; rail: boolean; steps: number; done: boolean; hits: PoolHit[] };

/** A moment worth a sound: `k` 0 ball on ball, 1 cushion, 2 pocket; at step `t`, how hard (m/s). */
export type PoolHit = { k: number; t: number; v: number; x: number; y: number };

/** The six pockets' middles: corners then sides (the drop target for drawing; which one a ball took). */
export const POOL_POCKETS: number[][] = [
  [-POOL_HW - 0.02, -POOL_HL - 0.02], [POOL_HW + 0.02, -POOL_HL - 0.02],
  [-POOL_HW - 0.02, POOL_HL + 0.02], [POOL_HW + 0.02, POOL_HL + 0.02],
  [-POOL_HW - 0.035, 0], [POOL_HW + 0.035, 0],
];

/** The cushions as segments [x0, y0, x1, y1]; their ends are the pockets' jaws. (A function, not a
 *  module constant: the server runs this under its lock, where module state can't be used.) */
export function poolRails(): number[][] {
  return [
    [-POOL_HW, -POOL_HL + POOL_CORNER, -POOL_HW, -POOL_SIDE],
    [-POOL_HW, POOL_SIDE, -POOL_HW, POOL_HL - POOL_CORNER],
    [POOL_HW, -POOL_HL + POOL_CORNER, POOL_HW, -POOL_SIDE],
    [POOL_HW, POOL_SIDE, POOL_HW, POOL_HL - POOL_CORNER],
    [-POOL_HW + POOL_CORNER, -POOL_HL, POOL_HW - POOL_CORNER, -POOL_HL],
    [-POOL_HW + POOL_CORNER, POOL_HL, POOL_HW - POOL_CORNER, POOL_HL],
  ];
}

/** Pocket `i`'s middle, [x, y] (as POOL_POCKETS). */
function pocketAt(i: number): number[] {
  const x = i == 4 ? -POOL_HW - 0.035 : i == 5 ? POOL_HW + 0.035 : i % 2 == 0 ? -POOL_HW - 0.02 : POOL_HW + 0.02;
  const y = i >= 4 ? 0 : i < 2 ? -POOL_HL - 0.02 : POOL_HL + 0.02;
  return [x, y];
}

/** A ball at rest at (x, y). */
export function poolBall(n: number, x: number, y: number): PoolBall {
  return { n, x, y, vx: 0, vy: 0, sx: 0, sy: 0, w: 0, hole: -1 };
}

/** A copy of `balls` (to run a shot on without touching the card's). */
export function poolCopy(balls: PoolBall[]): PoolBall[] {
  const out: PoolBall[] = [];
  for (const b of balls) {
    out.push({ n: b.n, x: b.x, y: b.y, vx: b.vx, vy: b.vy, sx: b.sx, sy: b.sy, w: b.w, hole: b.hole });
  }
  return out;
}

/** The head string (y) the cue ball is placed behind on the break, and the foot spot. */
export const POOL_HEAD_Y = -POOL_HL / 2, POOL_FOOT_Y = POOL_HL / 2;

/** A fresh rack: the cue ball on the head string, the fifteen in a triangle with its apex on the
 *  foot spot, the eight in the middle of the third row, a solid and a stripe in the back corners;
 *  the others' order follows `seed` (any integer), so each frame's rack differs but every client's
 *  is the same. */
export function poolRack(seed: number): PoolBall[] {
  const rest: number[] = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
  // shuffle by an integer hash (exact in doubles)
  let h = (Math.floor(Math.abs(seed)) % 2147483646) + 1;
  for (let i = rest.length - 1; i > 0; i--) {
    h = (h * 48271) % 2147483647;
    const j = h % (i + 1);
    const t = rest[i];
    rest[i] = rest[j];
    rest[j] = t;
  }
  // the back row's corners: one solid, one stripe
  const order: number[] = [];
  for (let i = 0; i < 15; i++) {
    order.push(0);
  }
  order[4] = 8;                  // row 3, middle (rows 1, 2, 3, 4, 5: indices 0 | 1 2 | 3 4 5 | 6 7 8 9 | 10..14)
  const solidFirst = h % 2 == 0;
  let solid = -1, stripe = -1;
  for (let i = 0; i < rest.length; i++) {
    if (solid < 0 && rest[i] < 8) {
      solid = i;
    }
    if (stripe < 0 && rest[i] > 8) {
      stripe = i;
    }
  }
  order[10] = solidFirst ? rest[solid] : rest[stripe];
  order[14] = solidFirst ? rest[stripe] : rest[solid];
  const others: number[] = [];
  for (let i = 0; i < rest.length; i++) {
    if (i != solid && i != stripe) {
      others.push(rest[i]);
    }
  }
  let k = 0;
  for (let i = 0; i < 15; i++) {
    if (order[i] == 0) {
      order[i] = others[k];
      k = k + 1;
    }
  }
  const out: PoolBall[] = [poolBall(0, 0, POOL_HEAD_Y)];
  const gap = 2 * POOL_R + 0.0002;
  const rowDy = gap * 0.8660254037844386;   // sqrt(3) / 2
  let i = 0;
  for (let row = 0; row < 5; row++) {
    for (let c = 0; c <= row; c++) {
      out.push(poolBall(order[i], (c - row / 2) * gap, POOL_FOOT_Y + row * rowDy));
      i = i + 1;
    }
  }
  return out;
}

/** Whether a ball centred at (x, y) lies on the bed clear of the cushions. */
export function poolOnBed(x: number, y: number): boolean {
  return x == x && y == y && x >= -POOL_HW + POOL_R && x <= POOL_HW - POOL_R && y >= -POOL_HL + POOL_R && y <= POOL_HL - POOL_R;
}

/** Whether the cue ball may be put at (x, y): on the bed, behind the head string on a break
 *  (`kitchen`), touching no ball on the table. */
export function poolCanPlace(balls: PoolBall[], x: number, y: number, kitchen: boolean): boolean {
  if (!poolOnBed(x, y) || (kitchen && y > POOL_HEAD_Y)) {
    return false;
  }
  for (const b of balls) {
    if (b.n != 0 && b.hole < 0) {
      const dx = b.x - x, dy = b.y - y;
      if (dx * dx + dy * dy < D2 * 1.0001) {
        return false;
      }
    }
  }
  return true;
}

/** Starts a shot on `balls` (they are moved: pass a copy to keep them). */
export function poolStart(balls: PoolBall[], cue: PoolCue): PoolRun {
  const len = Math.sqrt(cue.dx * cue.dx + cue.dy * cue.dy);
  const p = cue.power < 0 ? 0 : cue.power > 1 ? 1 : cue.power;
  const side = cue.side < -1 ? -1 : cue.side > 1 ? 1 : cue.side;
  const spin = cue.spin < -1 ? -1 : cue.spin > 1 ? 1 : cue.spin;
  for (const b of balls) {
    if (b.n == 0 && b.hole < 0 && len > 0) {
      // power is felt as speed squared: a little power is a soft touch
      const v = POOL_V_MAX * (0.04 + 0.96 * p * p);
      b.vx = cue.dx / len * v;
      b.vy = cue.dy / len * v;
      // full follow (spin 1) leaves it rolling at once; draw slips backwards at twice its speed
      b.sx = b.vx * (1 - spin);
      b.sy = b.vy * (1 - spin);
      b.w = side * v * 0.5;
    }
  }
  return { balls, rails: poolRails(), first: -1, potted: [], rail: false, steps: 0, done: false, hits: [] };
}

function moving(b: PoolBall): boolean {
  return b.hole < 0 && (b.vx != 0 || b.vy != 0 || b.sx != 0 || b.sy != 0);
}

/** One ball's step on the cloth: friction, then moving. */
function roll(b: PoolBall) {
  const s2 = b.sx * b.sx + b.sy * b.sy;
  if (s2 > 0) {
    const s = Math.sqrt(s2);
    if (s <= SLIP_A) {
      // it grips: the slip goes, by the same law as below, and it rolls from here
      const k = s / 3.5;
      b.vx = b.vx - b.sx / s * k;
      b.vy = b.vy - b.sy / s * k;
      b.sx = 0;
      b.sy = 0;
    } else {
      b.vx = b.vx - b.sx / s * SLIDE_A;
      b.vy = b.vy - b.sy / s * SLIDE_A;
      b.sx = b.sx - b.sx / s * SLIP_A;
      b.sy = b.sy - b.sy / s * SLIP_A;
    }
  } else {
    const v2 = b.vx * b.vx + b.vy * b.vy;
    if (v2 > 0) {
      const v = Math.sqrt(v2);
      if (v <= ROLL_A) {
        b.vx = 0;
        b.vy = 0;
        b.w = 0;
      } else {
        b.vx = b.vx - b.vx / v * ROLL_A;
        b.vy = b.vy - b.vy / v * ROLL_A;
      }
    }
  }
  if (b.w != 0) {
    b.w = b.w * (1 - SPIN_DECAY * POOL_DT);
    if (b.w < 0.002 && b.w > -0.002) {
      b.w = 0;
    }
  }
  b.x = b.x + b.vx * POOL_DT;
  b.y = b.y + b.vy * POOL_DT;
}

/** Two balls (`i` and `k` of `balls`) that touch and close on each other bounce apart: how fast they closed (-1: they
 *  don't touch, 0: they touched without closing). */
function collide(balls: PoolBall[], i: number, k: number): number {
  const a = balls[i];
  const b = balls[k];
  const dx = b.x - a.x, dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  if (d2 >= D2 || d2 == 0) {
    return -1;
  }
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing > 0) {
    const j = closing * (1 + E_BALL) / 2;
    a.vx = a.vx - j * nx;
    a.vy = a.vy - j * ny;
    b.vx = b.vx + j * nx;
    b.vy = b.vy + j * ny;
    // the spin stays, so the slip moves with the speed
    a.sx = a.sx - j * nx;
    a.sy = a.sy - j * ny;
    b.sx = b.sx + j * nx;
    b.sy = b.sy + j * ny;
  }
  // apart, half each
  const push = (2 * POOL_R - d) / 2 + 1e-7;
  a.x = a.x - nx * push;
  a.y = a.y - ny * push;
  b.x = b.x + nx * push;
  b.y = b.y + ny * push;
  return closing > 0 ? closing : 0;
}

/** A ball that touches a cushion (or a jaw) and runs into it bounces off: how hard it ran into
 *  it (-1: it didn't). */
function cushion(rails: number[][], b: PoolBall): number {
  let hit = -1;
  for (const r of rails) {
    const ex = r[2] - r[0], ey = r[3] - r[1];
    let t = ((b.x - r[0]) * ex + (b.y - r[1]) * ey) / (ex * ex + ey * ey);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = r[0] + ex * t, py = r[1] + ey * t;
    const dx = b.x - px, dy = b.y - py;
    const d2 = dx * dx + dy * dy;
    if (d2 >= POOL_R * POOL_R || d2 == 0) {
      continue;
    }
    const d = Math.sqrt(d2);
    const nx = dx / d, ny = dy / d;           // out of the cushion, towards the ball
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      const ox = b.vx, oy = b.vy;
      // the speed into it comes back less; side spin pushes along it (left or right of the way in)
      b.vx = b.vx - (1 + E_RAIL) * vn * nx;
      b.vy = b.vy - (1 + E_RAIL) * vn * ny;
      b.vx = b.vx + -ny * b.w * RAIL_GRIP;
      b.vy = b.vy + nx * b.w * RAIL_GRIP;
      b.w = b.w * (1 - RAIL_GRIP);
      b.sx = b.sx + b.vx - ox;
      b.sy = b.sy + b.vy - oy;
      hit = hit > -vn ? hit : -vn;
    }
    b.x = px + nx * (POOL_R + 1e-7);
    b.y = py + ny * (POOL_R + 1e-7);
  }
  return hit;
}

/** A ball whose middle passed a cushion's line went through a pocket's mouth: it is in. Which
 *  pocket (-1: none). */
function pocket(b: PoolBall): number {
  const over = POOL_R * 0.4;
  if (b.x > -POOL_HW - over && b.x < POOL_HW + over && b.y > -POOL_HL - over && b.y < POOL_HL + over) {
    return -1;
  }
  let best = 0, bd = 1e9;
  for (let i = 0; i < 6; i++) {
    const at = pocketAt(i);
    const dx = at[0] - b.x, dy = at[1] - b.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bd) {
      bd = d2;
      best = i;
    }
  }
  b.hole = best;
  b.vx = 0;
  b.vy = 0;
  b.sx = 0;
  b.sy = 0;
  b.w = 0;
  return best;
}

/** A ball at rest past a pocket's mouth, the line from jaw to jaw, hangs over the hole and falls in:
 *  which pocket (-1: none). It can stop there, between the cushions' ends, where no cushion turns it
 *  back and its middle hasn't passed the cushion's line far enough for `pocket`. */
function overMouth(b: PoolBall): number {
  const ax = b.x < 0 ? -b.x : b.x, ay = b.y < 0 ? -b.y : b.y;
  let at = -1;
  if (ax + ay > POOL_HW + POOL_HL - POOL_CORNER) {
    at = b.y < 0 ? (b.x < 0 ? 0 : 1) : (b.x < 0 ? 2 : 3);
  } else if (ax > POOL_HW && ay < POOL_SIDE) {
    at = b.x < 0 ? 4 : 5;
  }
  if (at >= 0) {
    b.hole = at;
    b.vx = 0;
    b.vy = 0;
    b.sx = 0;
    b.sy = 0;
    b.w = 0;
  }
  return at;
}

/** Runs the shot on by up to `n` steps; whether everything has come to rest (`run.done`). */
export function poolStep(run: PoolRun, n: number): boolean {
  const balls = run.balls;
  const rails = run.rails;
  for (let k = 0; k < n && !run.done; k++) {
    let any = false;
    for (const b of balls) {
      if (moving(b)) {
        any = true;
        roll(b);
      }
    }
    if (!any || run.steps >= POOL_MAX_STEPS) {
      for (const b of balls) {
        b.vx = 0;
        b.vy = 0;
        b.sx = 0;
        b.sy = 0;
        b.w = 0;
        if (b.hole < 0 && overMouth(b) >= 0) {
          run.hits.push({ k: 2, t: run.steps, v: 0, x: b.x, y: b.y });
          run.potted.push(b.n);
        }
      }
      run.done = true;
      break;
    }
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.hole >= 0) {
        continue;
      }
      const am = moving(a);
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.hole < 0 && (am || moving(b))) {
          const v = collide(balls, i, j);
          if (v >= 0 && run.first < 0 && (a.n == 0 || b.n == 0)) {
            run.first = a.n == 0 ? b.n : a.n;
          }
          if (v > 0.05) {
            run.hits.push({ k: 0, t: run.steps, v, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
          }
        }
      }
    }
    for (const b of balls) {
      if (b.hole < 0 && moving(b)) {
        const v = cushion(rails, b);
        if (v >= 0 && run.first >= 0) {
          run.rail = true;
        }
        if (v > 0.05) {
          run.hits.push({ k: 1, t: run.steps, v, x: b.x, y: b.y });
        }
        const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (pocket(b) >= 0) {
          run.hits.push({ k: 2, t: run.steps, v: sp, x: b.x, y: b.y });
          run.potted.push(b.n);
        }
      }
    }
    run.steps = run.steps + 1;
  }
  return run.done;
}

/** A whole shot at once (tests, the client's replay when it catches up): the run at rest. */
export function poolShoot(balls: PoolBall[], cue: PoolCue): PoolRun {
  const run = poolStart(balls, cue);
  while (!poolStep(run, 1000)) {
    // on
  }
  return run;
}
