// The computer at the pool table (pool.ts): it looks for a pot, tries the best few with the same
// simulation the table runs (poolSim.ts), and shoots the one that went best, with an error in aim
// and power by its strength (none at the strongest, which still only sees the pots it looks for). The search runs in pieces of a given number of simulation steps, so
// the game server spreads it over its ticks (a second or two of "thinking" per shot) and many
// tables at once still fit. Deterministic: the same table and seed give the same shot. Plain
// TypeScript the Velt server compiles too.
import { poolCanPlace, poolCopy, poolStart, poolStep, POOL_HEAD_Y, POOL_HL, POOL_HW, POOL_R, type PoolBall, type PoolCue, type PoolRun } from './poolSim.ts';
import { poolGroup, poolHeadSpot, poolJudge } from './pool.ts';

/** A shot the computer may play: the cue, where it puts the cue ball (in hand), how it went. */
export type PoolPlan = { cue: PoolCue; cx: number; cy: number; placed: boolean; score: number };

/** A search under way. `balls` the table at rest; `groups` [the computer's, the other's]. */
export type PoolSearch = {
  balls: PoolBall[]; groups: number[]; level: number; inHand: boolean; kitchen: boolean; seed: number;
  plans: PoolPlan[]; next: number; run: PoolRun | null; best: number; done: boolean; before: number[];
};

/** Where it aims to send a ball into pocket `p` (0..5, as POOL_POCKETS): a little inside the mouth.
 *  (Functions, not module constants: the server runs this under its lock.) */
function aimAt(p: number): number[] {
  if (p >= 4) {
    return [p == 4 ? -POOL_HW - 0.01 : POOL_HW + 0.01, 0];
  }
  return [p % 2 == 0 ? -POOL_HW + 0.02 : POOL_HW - 0.02, p < 2 ? -POOL_HL + 0.02 : POOL_HL - 0.02];
}

/** By strength 1..4 (Nybörjare, Lätt, Medel, Svår): how many shots it tries, its error in aim
 *  (rad) and in power. A beginner tries two, misses most and hits too hard or too soft. */
function tries(level: number): number {
  return level == 1 ? 2 : level == 2 ? 4 : level == 3 ? 8 : 14;
}
function aimErr(level: number): number {
  return level == 1 ? 0.11 : level == 2 ? 0.045 : level == 3 ? 0.016 : 0;
}
function powerErr(level: number): number {
  return level == 1 ? 0.25 : level == 2 ? 0.1 : level == 3 ? 0.05 : 0;
}
/** The most steps it follows a shot it tries. */
const FOLLOW = 6000;

function hash(a: number, b: number): number {
  let h = (a % 1000003) * 7919 + (b % 1000003) * 104729 + 12345;
  h = h % 2147483647;
  h = (h * 48271) % 2147483647;
  h = (h * 48271) % 2147483647;
  return h;
}

/** Whether nothing but `skip` and `skip2` lies within two radii of the segment (x0,y0)-(x1,y1). */
function clear(balls: PoolBall[], x0: number, y0: number, x1: number, y1: number, skip: number, skip2: number): boolean {
  const ex = x1 - x0, ey = y1 - y0;
  const l2 = ex * ex + ey * ey;
  for (const b of balls) {
    if (b.hole >= 0 || b.n == skip || b.n == skip2) {
      continue;
    }
    let t = l2 > 0 ? ((b.x - x0) * ex + (b.y - y0) * ey) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = b.x - (x0 + ex * t), dy = b.y - (y0 + ey * t);
    if (dx * dx + dy * dy < 4 * POOL_R * POOL_R * 1.02) {
      return false;
    }
  }
  return true;
}

/** Starts looking for a shot. `group` the computer's (0 open), `other` its opponent's (0 practice
 *  has none). `level` 1..4. `seed` any integer (the frame and the shot). */
export function poolBotStart(balls: PoolBall[], group: number, other: number, level: number, inHand: boolean, kitchen: boolean, seed: number): PoolSearch {
  const lv = level < 1 ? 1 : level > 4 ? 4 : level;
  const s: PoolSearch = { balls: poolCopy(balls), groups: [group, other], level: lv, inHand, kitchen, seed, plans: [], next: 0, run: null, best: -1, done: false, before: [] };
  for (const b of s.balls) {
    if (b.hole < 0) {
      s.before.push(b.n);
    }
  }
  let cueX = 0, cueY = POOL_HEAD_Y, cueOn = false;
  for (const b of s.balls) {
    if (b.n == 0 && b.hole < 0) {
      cueX = b.x;
      cueY = b.y;
      cueOn = true;
    }
  }
  if (kitchen && s.before.length == 16) {
    // the break: from just off the middle of the head string, hard at the apex
    const off = ((hash(seed, 7) % 1000) / 1000 - 0.5) * 0.3;
    s.plans.push({ cue: { dx: -off * 0.04, dy: 1, power: 0.8 + 0.2 * lv / 4, side: 0, spin: 0 }, cx: off, cy: POOL_HEAD_Y, placed: inHand, score: 0 });
    s.best = 0;
    s.done = true;
    return s;
  }
  if (!cueOn || inHand) {
    const at = poolHeadSpot(s.balls);
    cueX = at[0];
    cueY = at[1];
  }
  let left = 0;
  for (const n of s.before) {
    if (group > 0 && poolGroup(n) == group) {
      left = left + 1;
    }
  }
  const targets: PoolBall[] = [];
  for (const b of s.balls) {
    if (b.hole >= 0 || b.n == 0) {
      continue;
    }
    const legal = group > 0 && left == 0 ? b.n == 8 : group == 0 ? b.n != 8 || s.before.length == 2 : poolGroup(b.n) == group;
    if (legal) {
      targets.push(b);
    }
  }
  // every pot it can see, best first by how easy it looks
  const found: PoolPlan[] = [];
  for (const t of targets) {
    for (let p = 0; p < 6; p++) {
      const aim = aimAt(p);
      let ux = aim[0] - t.x, uy = aim[1] - t.y;
      const ul = Math.sqrt(ux * ux + uy * uy);
      if (ul < 1e-6) {
        continue;
      }
      ux = ux / ul;
      uy = uy / ul;
      if (p >= 4 && (ux < 0 ? -ux : ux) < 0.5) {
        continue;      // too steep into a side pocket
      }
      const gx = t.x - ux * 2 * POOL_R, gy = t.y - uy * 2 * POOL_R;
      let cx = cueX, cy = cueY;
      if (inHand) {
        cx = gx - ux * 0.25;
        cy = gy - uy * 0.25;
        if (!poolCanPlace(s.balls, cx, cy, kitchen)) {
          continue;
        }
      }
      let dx = gx - cx, dy = gy - cy;
      const dl = Math.sqrt(dx * dx + dy * dy);
      if (dl < 1e-6) {
        continue;
      }
      dx = dx / dl;
      dy = dy / dl;
      const cut = dx * ux + dy * uy;
      if (cut < 0.3) {
        continue;
      }
      if (!clear(s.balls, cx, cy, gx, gy, 0, t.n) || !clear(s.balls, t.x, t.y, aim[0], aim[1], t.n, 0)) {
        continue;
      }
      const reach = dl + ul / (cut * cut);
      let power = 0.22 + 0.16 * reach;
      power = power > 0.8 ? 0.8 : power;
      found.push({ cue: { dx, dy, power, side: 0, spin: 0 }, cx, cy, placed: inHand, score: cut * 2 - (dl + ul) * 0.5 });
    }
  }
  // the easiest few (by a stable sort: ties keep their order)
  const n = tries(lv);
  for (let k = 0; k < n && found.length > 0; k++) {
    let bi = 0;
    for (let i = 1; i < found.length; i++) {
      if (found[i].score > found[bi].score) {
        bi = i;
      }
    }
    const f = found[bi];
    found.splice(bi, 1);
    s.plans.push({ cue: { dx: f.cue.dx, dy: f.cue.dy, power: f.cue.power, side: 0, spin: 0 }, cx: f.cx, cy: f.cy, placed: f.placed, score: 0 });
    if (lv >= 3) {
      // harder, and with a little draw to stay out of the pocket
      s.plans.push({ cue: { dx: f.cue.dx, dy: f.cue.dy, power: f.cue.power + 0.12 > 1 ? 1 : f.cue.power + 0.12, side: 0, spin: -0.4 }, cx: f.cx, cy: f.cy, placed: f.placed, score: 0 });
    }
  }
  // safe shots too: each ball it may hit that it can see, full, softly and firmly (they must reach a
  // cushion); a pot that goes well beats them, one that fouls doesn't
  const safe = lv;
  const near: PoolBall[] = [];
  for (const t of targets) {
    if (clear(s.balls, cueX, cueY, t.x, t.y, 0, t.n)) {
      near.push(t);
    }
  }
  for (let k = 0; k < safe && near.length > 0; k++) {
    let bi = 0, bd = 1e9;
    for (let i = 0; i < near.length; i++) {
      const dx = near[i].x - cueX, dy = near[i].y - cueY;
      if (dx * dx + dy * dy < bd) {
        bd = dx * dx + dy * dy;
        bi = i;
      }
    }
    const t = near[bi];
    near.splice(bi, 1);
    for (let q = 0; q < 2; q++) {
      s.plans.push({ cue: { dx: t.x - cueX, dy: t.y - cueY, power: q == 0 ? 0.3 : 0.45, side: 0, spin: 0 }, cx: cueX, cy: cueY, placed: inHand, score: 0 });
    }
  }
  if (s.plans.length == 0) {
    // nothing in sight: straight up the table, as hard as a break
    s.plans.push({ cue: { dx: 0, dy: cueY < 0 ? 1 : -1, power: 0.6, side: 0, spin: 0 }, cx: cueX, cy: cueY, placed: inHand, score: 0 });
    s.best = 0;
    s.done = true;
  }
  return s;
}

/** Tries the next shots by up to `budget` steps of the simulation in all; how many it used. */
export function poolBotStep(s: PoolSearch, budget: number): number {
  let used = 0;
  while (!s.done && used < budget) {
    if (s.run == null) {
      if (s.next >= s.plans.length) {
        s.done = true;
        break;
      }
      const p = s.plans[s.next];
      const balls = poolCopy(s.balls);
      let cueOn = false;
      for (const b of balls) {
        if (b.n == 0 && b.hole < 0) {
          cueOn = true;
          if (p.placed) {
            b.x = p.cx;
            b.y = p.cy;
          }
        }
      }
      if (!cueOn) {
        balls.push({ n: 0, x: p.cx, y: p.cy, vx: 0, vy: 0, sx: 0, sy: 0, w: 0, hole: -1 });
      }
      s.run = poolStart(balls, p.cue);
    }
    const run = s.run;
    if (run == null) {
      break;
    }
    const n = budget - used < 400 ? budget - used : 400;
    const before = run.steps;
    poolStep(run, n);
    used = used + (run.steps - before) + 1;
    if (run.done || run.steps >= FOLLOW) {
      const v = poolJudge(s.groups, 0, s.before, run.first, run.potted, run.rail, false);
      let score = 0;
      if (v.won == 0) {
        score = 1000;
      } else if (v.won == 1) {
        score = -1000;
      } else if (v.foul != '') {
        score = -100;
      } else if (v.again) {
        score = 20 + 5 * run.potted.length;
      }
      s.plans[s.next].score = score + (hash(s.seed, s.next) % 100) / 1000;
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

/** The shot it plays once the search is done: the best one, with its error in aim and power. */
export function poolBotShot(s: PoolSearch): PoolPlan {
  const p = s.plans[s.best < 0 ? 0 : s.best];
  const ea = ((hash(s.seed, 101) % 2001) / 1000 - 1) * aimErr(s.level);
  const ep = ((hash(s.seed, 202) % 2001) / 1000 - 1) * powerErr(s.level);
  // turned by the small angle ea: d + ea * (the perpendicular)
  const dx = p.cue.dx - ea * p.cue.dy, dy = p.cue.dy + ea * p.cue.dx;
  let power = p.cue.power + ep;
  power = power < 0.05 ? 0.05 : power > 1 ? 1 : power;
  return { cue: { dx, dy, power, side: p.cue.side, spin: p.cue.spin }, cx: p.cx, cy: p.cy, placed: p.placed, score: p.score };
}
