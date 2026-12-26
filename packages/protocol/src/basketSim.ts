// Basket (AGENTS.md section 59): the ball from the shooter's hands until the shot is decided, and on
// a little after that for the eye. The game server runs it (server/src/basket.velt) and says whether
// it went in; every page runs the same shot to draw it and comes to the same place bit for bit:
// fixed steps, only + - * / and sqrt, always the same order of work.
//
// The hoop's frame: x across the court, y up from the floor, z out from under the rim towards the
// middle of the court; the rim's middle at (0, BK_RIM_Y, 0), the backboard's face at z = -BK_BOARD_Z.
// Metres, seconds. The ball flies under gravity, bounces off the rim (a ring), the backboard and the
// floor, and is in when its middle passes down through the ring. Plain TypeScript Velt compiles too.

/** The rim's height, its radius (inside), and the steel's thickness (radius of the rod). */
export const BK_RIM_Y = 3.05, BK_RIM_R = 0.225, BK_ROD = 0.009;
/** The ball's radius (a size 7 ball). */
export const BK_BALL_R = 0.121;
/** From the rim's middle back to the backboard's face; the board's half width, bottom and top. */
export const BK_BOARD_Z = 0.375, BK_BOARD_HW = 0.9, BK_BOARD_LO = 2.9, BK_BOARD_HI = 3.95;
/** Where the ball leaves the hands: this high, this far in front of the shooter towards the hoop. */
export const BK_HAND_Y = 2.15, BK_HAND_AHEAD = 0.25;
/** One step (s), and the most steps a shot is followed until it is decided (3.6 s). */
export const BK_DT = 1 / 500, BK_MAX_STEPS = 1800;
/** Steps the ball goes on after the shot is decided, for the eye (2.4 s). */
export const BK_AFTER_STEPS = 1200;
/** The slowest and fastest throw (m/s) the power 0..1 gives. */
export const BK_VMIN = 4, BK_VMAX = 11;
/** How far sideways one can aim (a share of the way to the hoop). */
export const BK_AIM_MOST = 0.3;

const G = 9.81;
const E_RIM = 0.55, E_BOARD = 0.62, E_FLOOR = 0.72;
const HIT = BK_BALL_R + BK_ROD;

/** A place to shoot from: where (x, z in the hoop's frame), what a basket from it is worth. */
export type BkSpot = { x: number; z: number; pts: number; name: string };

/** How many places there are: five inside the arc (2 points), five behind it (3 points). */
export const BK_SPOT_COUNT = 10;

/** Place `i` (a function, not a list: the Velt server keeps no module state). */
export function bkSpot(i: number): BkSpot {
  if (i <= 0) {
    return { x: -2.6, z: 0.6, pts: 2, name: 'Vänster, nära' };
  }
  if (i == 1) {
    return { x: -2.9, z: 3.0, pts: 2, name: 'Vänster, snett' };
  }
  if (i == 2) {
    return { x: 0, z: 4.225, pts: 2, name: 'Straffkastlinjen' };
  }
  if (i == 3) {
    return { x: 2.9, z: 3.0, pts: 2, name: 'Höger, snett' };
  }
  if (i == 4) {
    return { x: 2.6, z: 0.6, pts: 2, name: 'Höger, nära' };
  }
  if (i == 5) {
    return { x: -6.6, z: 0.8, pts: 3, name: 'Vänster hörna' };
  }
  if (i == 6) {
    return { x: -4.9, z: 4.9, pts: 3, name: 'Vänster vinge' };
  }
  if (i == 7) {
    return { x: 0, z: 7.0, pts: 3, name: 'Mitt, trea' };
  }
  if (i == 8) {
    return { x: 4.9, z: 4.9, pts: 3, name: 'Höger vinge' };
  }
  return { x: 6.6, z: 0.8, pts: 3, name: 'Höger hörna' };
}

/** A shot: from which place, how far off straight at the hoop (−BK_AIM_MOST..BK_AIM_MOST, + right), the power 0..1. */
export type BkCue = { spot: number; aim: number; power: number };

/** A moment worth a sound: `k` 0 rim, 1 backboard, 2 floor, 3 net (the basket); at step `t`, how hard (m/s). */
export type BkHit = { k: number; t: number; v: number };

/** The ball in the air: where, how fast. */
export type BkBall = { x: number; y: number; z: number; vx: number; vy: number; vz: number };

/** A shot being run: the ball, steps, whether it is decided (`made` 1 in, -1 out, 0 not yet) and
 *  when (`at`), whether it touched the rim or the board on the way, the sounds. */
export type BkRun = { ball: BkBall; steps: number; made: number; at: number; rim: boolean; board: boolean; net: number; hits: BkHit[] };

/** The way to the hoop from a place, as a unit vector, and how far (m) from the hands to the rim's middle. */
export function bkToward(spot: number): number[] {
  const s = bkSpot(spot);
  const l = Math.sqrt(s.x * s.x + s.z * s.z);
  const fx = -s.x / l, fz = -s.z / l;
  return [fx, fz, l - BK_HAND_AHEAD];
}

/** How steep a shot from a place leaves the hands: tan of the angle, 52° from afar, up to 62° close
 *  in (a flat shot from near the hoop meets the front of the rim). */
export function bkTan(spot: number): number {
  const d = bkToward(spot)[2];
  return 1.28 + (d < 6 ? (6 - d) * 0.15 : 0);
}

/** The speed (m/s) that takes the ball's middle through the rim's middle from a place, straight. */
export function bkIdealSpeed(spot: number): number {
  // a hand's breadth past the middle: short of it the ball meets the front of the rim sooner
  const d = bkToward(spot)[2] + 0.05;
  const h = BK_RIM_Y - BK_HAND_Y;
  const t = bkTan(spot);
  const k = d * t - h;
  // cos² of the angle is 1 / (1 + tan²)
  return Math.sqrt((G * d * d * (1 + t * t)) / (2 * (k > 0.05 ? k : 0.05)));
}

/** The power (0..1) of that speed: the middle of the "perfekt" zone. */
export function bkIdealPower(spot: number): number {
  const p = (bkIdealSpeed(spot) - BK_VMIN) / (BK_VMAX - BK_VMIN);
  return p < 0 ? 0 : p > 1 ? 1 : p;
}

/** Half the width of the "perfekt" zone on the power meter from a place: narrower farther off. */
export function bkZone(spot: number): number {
  const z = 0.07 - 0.005 * bkToward(spot)[2];
  return z < 0.03 ? 0.03 : z;
}

/** Half the width of the aim's straight zone. */
export const BK_AIM_ZONE = 0.06;

/** What a shot is once it leaves the hands: within the "perfekt" zone the power is drawn close to
 *  the middle of it, and an aim near straight is made straighter (so a child's good shot goes in). */
export function bkEffective(c: BkCue): BkCue {
  const p0 = c.power < 0 ? 0 : c.power > 1 ? 1 : c.power;
  const a0 = c.aim < -BK_AIM_MOST ? -BK_AIM_MOST : c.aim > BK_AIM_MOST ? BK_AIM_MOST : c.aim;
  const ideal = bkIdealPower(c.spot), z = bkZone(c.spot);
  const dp = p0 - ideal;
  const power = dp > -z && dp < z ? ideal + dp * 0.12 : p0;
  const aim = a0 > -BK_AIM_ZONE && a0 < BK_AIM_ZONE ? a0 * 0.1 : a0;
  return { spot: c.spot, aim, power };
}

/** Whether a power is in the "perfekt" zone from a place. */
export function bkPerfect(spot: number, power: number): boolean {
  const d = power - bkIdealPower(spot);
  return d > -bkZone(spot) && d < bkZone(spot);
}

/** Starts a shot: the ball in the shooter's hands at its place, thrown as `cue` says (taken as it is: give it bkEffective's). */
export function bkStart(cue: BkCue): BkRun {
  const s = bkSpot(cue.spot);
  const t = bkToward(cue.spot);
  const fx = t[0], fz = t[1];
  // sideways: to the right of the way one looks (the shooter faces (fx, fz); right is (-fz, fx))
  let dx = fx - fz * cue.aim, dz = fz + fx * cue.aim;
  const l = Math.sqrt(dx * dx + dz * dz);
  dx = dx / l;
  dz = dz / l;
  const p = cue.power < 0 ? 0 : cue.power > 1 ? 1 : cue.power;
  const v = BK_VMIN + p * (BK_VMAX - BK_VMIN);
  const tn = bkTan(cue.spot), cs = 1 / Math.sqrt(1 + tn * tn);
  const ball: BkBall = { x: s.x + fx * BK_HAND_AHEAD, y: BK_HAND_Y, z: s.z + fz * BK_HAND_AHEAD, vx: dx * v * cs, vy: v * cs * tn, vz: dz * v * cs };
  return { ball, steps: 0, made: 0, at: 0, rim: false, board: false, net: 0, hits: [] };
}

function rim(r: BkRun) {
  const b = r.ball;
  const hl = Math.sqrt(b.x * b.x + b.z * b.z);
  const qx = hl > 1e-9 ? (b.x / hl) * BK_RIM_R : BK_RIM_R, qz = hl > 1e-9 ? (b.z / hl) * BK_RIM_R : 0;
  const ex = b.x - qx, ey = b.y - BK_RIM_Y, ez = b.z - qz;
  const d2 = ex * ex + ey * ey + ez * ez;
  if (d2 >= HIT * HIT) {
    return;
  }
  const d = Math.sqrt(d2);
  const nx = d > 1e-9 ? ex / d : 0, ny = d > 1e-9 ? ey / d : 1, nz = d > 1e-9 ? ez / d : 0;
  b.x = qx + nx * HIT;
  b.y = BK_RIM_Y + ny * HIT;
  b.z = qz + nz * HIT;
  const vn = b.vx * nx + b.vy * ny + b.vz * nz;
  if (vn < 0) {
    const tx = b.vx - vn * nx, ty = b.vy - vn * ny, tz = b.vz - vn * nz;
    b.vx = tx * 0.86 - vn * E_RIM * nx;
    b.vy = ty * 0.86 - vn * E_RIM * ny;
    b.vz = tz * 0.86 - vn * E_RIM * nz;
    if (r.made == 0) {
      r.rim = true;
    }
    if (-vn > 0.25) {
      r.hits.push({ k: 0, t: r.steps, v: -vn });
    }
  }
}

function board(r: BkRun) {
  const b = r.ball;
  const face = -BK_BOARD_Z + BK_BALL_R;
  if (b.z < face && b.z > -BK_BOARD_Z - 0.06 && b.vz < 0 && b.x > -BK_BOARD_HW - 0.05 && b.x < BK_BOARD_HW + 0.05 && b.y > BK_BOARD_LO && b.y < BK_BOARD_HI) {
    b.z = face;
    const v = -b.vz;
    b.vz = v * E_BOARD;
    b.vx = b.vx * 0.9;
    b.vy = b.vy * 0.9;
    if (r.made == 0) {
      r.board = true;
    }
    if (v > 0.25) {
      r.hits.push({ k: 1, t: r.steps, v });
    }
  }
}

function floor(r: BkRun) {
  const b = r.ball;
  if (b.y < BK_BALL_R) {
    b.y = BK_BALL_R;
    if (b.vy < 0) {
      const v = -b.vy;
      b.vy = v * E_FLOOR;
      b.vx = b.vx * 0.86;
      b.vz = b.vz * 0.86;
      if (v > 0.5) {
        r.hits.push({ k: 2, t: r.steps, v });
      }
      if (v < 0.5) {
        b.vy = 0;
      }
    }
    // rolling: slows
    b.vx = b.vx * 0.997;
    b.vz = b.vz * 0.997;
  }
}

/** The hoop alone, for a ball somebody else moves (the live match, packages/sports/src/basketball.ts):
 *  it comes off the steel and the glass, and `hits` says so. */
export function bkIron(r: BkRun) {
  rim(r);
  board(r);
}

/** Moves the shot on by up to `n` steps; past the decision only while `after` (the page's eye). */
export function bkStep(r: BkRun, n: number, after: boolean) {
  for (let i = 0; i < n; i++) {
    if (r.made != 0 && (!after || r.steps >= r.at + BK_AFTER_STEPS)) {
      return;
    }
    const b = r.ball;
    const y0 = b.y;
    b.vy = b.vy - G * BK_DT;
    if (r.net > 0) {
      // through the net: it holds the ball back and draws it to the middle
      b.vx = b.vx * 0.985 - b.x * 0.6 * BK_DT * 60;
      b.vz = b.vz * 0.985 - b.z * 0.6 * BK_DT * 60;
      b.vy = b.vy * 0.993;
      r.net = r.net - 1;
    }
    b.x = b.x + b.vx * BK_DT;
    b.y = b.y + b.vy * BK_DT;
    b.z = b.z + b.vz * BK_DT;
    rim(r);
    board(r);
    floor(r);
    r.steps = r.steps + 1;
    if (r.made == 0) {
      if (y0 >= BK_RIM_Y && b.y < BK_RIM_Y && b.vy < 0 && b.x * b.x + b.z * b.z < (BK_RIM_R - 0.02) * (BK_RIM_R - 0.02)) {
        r.made = 1;
        r.at = r.steps;
        r.net = 140;
        r.hits.push({ k: 3, t: r.steps, v: -b.vy });
      } else if ((b.vy < 0 && b.y < BK_RIM_Y - 0.45) || r.steps >= BK_MAX_STEPS) {
        r.made = -1;
        r.at = r.steps;
      }
    }
  }
}

/** A whole shot until it is decided (the server's and the tests'). */
export function bkShoot(cue: BkCue): BkRun {
  const r = bkStart(bkEffective(cue));
  bkStep(r, BK_MAX_STEPS + 1, false);
  return r;
}

/** Points along the way a shot would fly (x, y, z, every `every` steps) for the first `share` of its
 *  climb and fall to the rim's height: the arc the page draws before the shot. */
export function bkArc(cue: BkCue, share: number, every: number): number[] {
  const r = bkStart(bkEffective(cue));
  const out: number[] = [];
  const b = r.ball;
  // how long until it is back at the rim's height, flying freely
  const a = 0.5 * G, bb = -b.vy, c = BK_RIM_Y - b.y;
  const disc = bb * bb - 4 * a * c;
  const tEnd = disc > 0 ? (-bb + Math.sqrt(disc)) / (2 * a) : 1;
  const steps = (tEnd / BK_DT) * share;
  let k = 0;
  while (k <= steps && k < BK_MAX_STEPS) {
    if (k % every == 0) {
      out.push(b.x);
      out.push(b.y);
      out.push(b.z);
    }
    b.vy = b.vy - G * BK_DT;
    b.x = b.x + b.vx * BK_DT;
    b.y = b.y + b.vy * BK_DT;
    b.z = b.z + b.vz * BK_DT;
    k = k + 1;
  }
  return out;
}
