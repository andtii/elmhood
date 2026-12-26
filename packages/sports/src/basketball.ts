// Basketball three a side on a whole court with two hoops (docs/design/basket-match.md). Pure and
// seeded: the game server steps it (compiled by Velt) and a page runs its own player, and its own
// shot, ahead with it. x along the court (side 0 attacks +x), y across, h up. Metres, seconds.
//
// The play never stops for long: after a basket, or a ball out, only the other side may take the
// ball, and goes on from where it lies. The computer plays every place nobody sits on.
import { BK_BALL_R, BK_BOARD_Z, BK_RIM_R, BK_RIM_Y, bkIron, type BkRun } from '../../protocol/src/basketSim.ts';
import { r2 } from '../../protocol/src/num.ts';
import { atan2, clamp, cos, hyp, sin, turn, PI } from '../../gamekit/src/num.ts';
import type { GameDef, Happening, Pad, Play } from '../../gamekit/src/types.ts';
import { passTarget } from './team.ts';

/** Players a side, a match and its overtime (s), the time a side has for a shot (s). */
export const TEAM = 3, SECONDS = 180, OVERTIME = 60, SHOT_CLOCK = 18;
/** From the baseline in to the rim's middle; the three point line, and where it runs straight in the corners. */
export const RIM_IN = 1.575, ARC = 6.75, CORNER = 6.6;
export const TIP = 0, PLAYING = 1, DONE = 2;
/** What a player is doing: on the feet, or on the way up to a dunk. */
export const FEET = 0, DUNKING = 1;
/** Happenings. TWO, THREE and SLAM are baskets. */
export const TOSS = 0, SHOT = 1, PASS = 2, TAKE = 3, STEAL = 4, BLOCK = 5, RIM = 6, GLASS = 7, BOUNCE = 8, DRIBBLE = 9,
  TWO = 10, THREE = 11, SLAM = 12, OUT = 13, LATE = 14, END = 15, EXTRA = 16, PERFECT = 17, JUMP = 18, LEAP = 19;
/** The best moment to let go (0..1 of the meter), and where the shot goes by itself. */
export const GREEN = .72, TOP = 1.08;
const RISE = 1 / .85, BODY = .36, G = 9.81, WALK = 5, RUN = 6.7, ACCEL = 27;
const JUMPS = 3.5, SLAM_AT = .4, HEAD = 22, SEAT = 2, EACH = 13;

export type Baller = {
  x: number; y: number; vx: number; vy: number; face: number; h: number; vh: number;
  charge: number; stun: number; stamina: number; act: number; t: number; cool: number;
  /** the computer's mind */
  tx: number; ty: number; think: number; aim: number; run: boolean; cut: number;
};
export type Rock = { x: number; y: number; h: number; vx: number; vy: number; vh: number; owner: number; last: number; by: number; worth: number; beat: number };

/** The dribbled ball's height at `beat` 0..1: from the hand down to the floor and up again, quickest at the floor. */
export function bounced(beat: number): number {
  const k = Math.abs(beat * 2 - 1);
  return BK_BALL_R + .78 * k * (2 - k);
}
/** Which way side `t` attacks. */
export function way(t: number): number { return t == 0 ? 1 : -1; }
/** Half the green zone's width, from `d` metres with `pressed` 0..1 of a defender in the face. */
export function zone(d: number, pressed: number): number {
  return (d < 2.4 ? .26 : clamp(.165 - d * .008, .085, .16)) * (1 - .55 * pressed);
}

export class Basketball implements Play {
  len: number;
  wid: number;
  phase: number = TIP;
  wait: number = 1.4;
  clock: number = SECONDS;
  extra: boolean = false;
  scores: number[] = [0, 0];
  shotClock: number = SHOT_CLOCK;
  /** the only side that may take the ball now (-1: both), and for how long nobody may steal it */
  only: number = -1;
  safe: number = 0;
  p: Baller[] = [];
  ball: Rock = { x: 0, y: 0, h: 1.2, vx: 0, vy: 0, vh: 0, owner: -1, last: -1, by: -1, worth: 0, beat: 0 };
  ctl: number[] = [];
  on: boolean[] = [];
  held: number[] = [];
  seed: number;
  private out: Happening[] = [];

  constructor(len: number, wid: number, seed: number) {
    this.len = len;
    this.wid = wid;
    this.seed = Math.abs(seed) % 2147483647;
    for (let i = 0; i < TEAM * 2; i++) {
      const d = way(this.side(i)), k = i % TEAM;
      this.p.push({
        x: -d * (k == 0 ? .8 : 3.2), y: k == 0 ? 0 : k == 1 ? 3.4 : -3.4, vx: 0, vy: 0, face: d > 0 ? 0 : PI, h: 0, vh: 0,
        charge: -1, stun: 0, stamina: 1, act: FEET, t: 0, cool: 0, tx: 0, ty: 0, think: 0, aim: GREEN, run: false, cut: 0,
      });
    }
    for (let s = 0; s < TEAM * 2; s++) {
      this.ctl.push((s % 2) * TEAM + Math.floor(s / 2));
      this.on.push(false);
      this.held.push(0);
    }
  }

  random(): number {
    this.seed = (this.seed * 48271 + 1) % 2147483647;
    return this.seed / 2147483647;
  }
  side(i: number): number { return i < TEAM ? 0 : 1; }
  hoop(t: number): number { return way(t) * (this.len / 2 - RIM_IN); }
  private say(k: number, who: number) { this.out.push({ k, side: who < 0 ? -1 : this.side(who), who }); }
  /** The seat of the person who steers `i`, or -1. */
  seatAt(i: number): number {
    for (let s = 0; s < this.ctl.length; s++) {
      if (this.on[s] && this.ctl[s] == i) return s;
    }
    return -1;
  }
  /** The only person on side `t`, or -1. */
  private alone(t: number): number {
    let found = -1;
    for (let s = t; s < this.on.length; s += 2) {
      if (!this.on[s]) continue;
      if (found >= 0) return -1;
      found = s;
    }
    return found;
  }
  /** From player `i` to the hoop they attack. */
  far(i: number): number {
    const q = this.p[i];
    return hyp(this.hoop(this.side(i)) - q.x, q.y);
  }
  /** What a basket from where `i` stands is worth. */
  worth(i: number): number {
    return this.far(i) >= ARC || Math.abs(this.p[i].y) >= CORNER ? 3 : 2;
  }
  /** How much of a defender is in `i`'s face: 0 none .. 1 one who jumps right there. */
  pressed(i: number): number {
    const q = this.p[i], enemy = (1 - this.side(i)) * TEAM;
    let most = 0;
    for (let j = enemy; j < enemy + TEAM; j++) {
      const o = this.p[j], d = hyp(o.x - q.x, o.y - q.y);
      if (d < 1.7 && o.stun <= 0) most = Math.max(most, (1.7 - d) / 1.1 * (o.h > .1 ? 1 : .5));
    }
    return Math.min(1, most);
  }

  // --- moving

  private drive(i: number, dx: number, dy: number, top: number, dt: number) {
    const q = this.p[i], mine = this.ball.owner == i;
    if (q.act == DUNKING) return;
    if (q.stun > 0) top *= .25;
    if (mine) top *= .93;
    if (q.charge >= 0) top *= .16;
    const grip = q.h > 0 ? .25 : 1;
    let ex = dx * top - q.vx, ey = dy * top - q.vy;
    const e = hyp(ex, ey), most = ACCEL * grip * dt;
    if (e > most) { ex *= most / e; ey *= most / e; }
    q.vx += ex;
    q.vy += ey;
    const v = hyp(q.vx, q.vy);
    q.stamina = clamp(q.stamina + (top > WALK * 1.05 && v > WALK * .9 ? -.3 : .2) * dt, 0, 1);
    // shooting, one looks at the hoop; else where one runs
    const want = q.charge >= 0 ? atan2(-q.y, this.hoop(this.side(i)) - q.x) : hyp(dx, dy) > .2 ? atan2(dy, dx) : q.face;
    q.face = turn(q.face + clamp(turn(want - q.face), -13 * dt, 13 * dt));
  }

  private move(i: number, dt: number) {
    const q = this.p[i];
    q.stun = Math.max(0, q.stun - dt);
    q.cool = Math.max(0, q.cool - dt);
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    if (q.charge >= 0) {
      q.h = .4 * clamp((q.charge - .28) / .42, 0, 1);
      q.vh = 0;
    } else if (q.h > 0 || q.vh > 0) {
      q.h += q.vh * dt;
      q.vh -= G * dt;
      if (q.h <= 0) {
        q.h = 0;
        q.vh = 0;
        if (q.act == DUNKING) { q.act = FEET; q.vx *= .3; q.vy *= .3; }
      }
    }
    if (q.act == DUNKING) q.t += dt;
    q.x = clamp(q.x, .25 - this.len / 2, this.len / 2 - .25);
    q.y = clamp(q.y, .25 - this.wid / 2, this.wid / 2 - .25);
  }

  /** Bodies don't pass through each other. `but`: only that one gives way (on its own page). */
  private apart(but: number) {
    for (let i = 0; i < this.p.length; i++) {
      for (let j = i + 1; j < this.p.length; j++) {
        if (but >= 0 && i != but && j != but) continue;
        const a = this.p[i], b = this.p[j], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy);
        if (d >= BODY * 2 || d < 1e-6 || a.act == DUNKING || b.act == DUNKING) continue;
        const push = (BODY * 2 - d) / 2, nx = dx / d, ny = dy / d;
        if (but < 0 || but == i) { a.x -= nx * push; a.y -= ny * push; }
        if (but < 0 || but == j) { b.x += nx * push; b.y += ny * push; }
      }
    }
  }

  // --- the ball

  private carry(dt: number) {
    const b = this.ball, q = this.p[b.owner], c = cos(q.face), s = sin(q.face);
    let ahead = .42, right = .27;
    if (q.act == DUNKING) {
      ahead = .3; right = .1;
      b.h = 1.5 + Math.min(1, q.t / .3) * .65 + q.h * .95;
    } else if (q.charge >= 0) {
      ahead = .24; right = .06;
      b.h = 1.15 + Math.min(1, q.charge / .4) * .95 + q.h;
    } else {
      const old = b.beat;
      b.beat += dt * (1.55 + hyp(q.vx, q.vy) * .17);
      if (old < .5 && b.beat >= .5) this.say(DRIBBLE, b.owner);
      if (b.beat >= 1) b.beat -= 1;
      b.h = bounced(b.beat) + q.h;
    }
    b.x = q.x + c * ahead - s * right;
    b.y = q.y + s * ahead + c * right;
    b.vx = q.vx;
    b.vy = q.vy;
    b.vh = 0;
  }

  private take(i: number) {
    const b = this.ball, t = this.side(i);
    if (b.last < 0 || this.side(b.last) != t || this.only >= 0) this.shotClock = SHOT_CLOCK;
    if (this.only >= 0) this.safe = .7;
    b.owner = i;
    b.last = i;
    b.by = -1;
    b.worth = 0;
    b.beat = 0;
    this.only = -1;
    this.p[i].think = .12 + this.random() * .2;
    this.p[i].charge = -1;
    this.say(TAKE, i);
  }

  private letGo(i: number, ahead: boolean) {
    const b = this.ball, q = this.p[i], t = this.side(i), s = way(t), gx = this.hoop(t);
    const pressed = this.pressed(i), far = this.far(i), half = zone(far, pressed);
    const off = q.charge - GREEN, miss = Math.max(0, Math.abs(off) - half);
    const perfect = miss == 0;
    // early falls short and late goes long; a hand in the face pushes it aside
    let along = perfect ? off / half * .035 : (off < 0 ? -1 : 1) * (.11 + miss * 1.5);
    let aside = 0;
    if (!perfect && !ahead) aside = (this.random() - .5) * (.12 + miss * .7 + pressed * .3);
    along = clamp(along, -.75, .6) + .04;
    b.owner = -1;
    b.last = i;
    b.by = this.seatAt(i);
    b.worth = this.worth(i);
    const dir = atan2(-q.y, gx - q.x), c = cos(dir), n = sin(dir);
    b.x = q.x + c * .24;
    b.y = q.y + n * .24;
    b.h = 2.12 + q.h;
    const dx = gx + c * along - n * aside - b.x, dy = n * along + c * aside - b.y;
    const d = Math.max(.35, hyp(dx, dy)), rise = BK_RIM_Y - b.h;
    const steep = 1.3 + (d < 6 ? (6 - d) * .16 : 0) + (d < 1 ? (1 - d) * 2 : 0);
    // the speed whose arc comes down through the point aimed at
    const level = Math.sqrt(G * d * d / (2 * Math.max(.05, d * steep - rise)));
    b.vx = dx / d * level;
    b.vy = dy / d * level;
    b.vh = level * steep;
    q.charge = -1;
    q.cool = .45;
    this.say(SHOT, i);
    if (perfect) this.say(PERFECT, i);
    // behind the board there is no way straight to the ring
    if (s * (q.x - gx) > BK_BOARD_Z) { b.vx = -s * 1.2; }
  }

  private throwTo(i: number, want: number) {
    const b = this.ball, q = this.p[i];
    const j = passTarget(this.p.map((o) => ({ x: o.x, y: o.y })), i, want);
    if (j < 0) return;
    const o = this.p[j], d = hyp(o.x - q.x, o.y - q.y), v = clamp(8.5 + d * .5, 9, 15), time = d / v;
    const tx = clamp(o.x + o.vx * time * .9, 1 - this.len / 2, this.len / 2 - 1);
    const ty = clamp(o.y + o.vy * time * .9, 1 - this.wid / 2, this.wid / 2 - 1);
    const by = this.seatAt(i), dx = tx - q.x, dy = ty - q.y, l = Math.max(.1, hyp(dx, dy)), t = l / v;
    b.owner = -1;
    b.last = i;
    b.by = by;
    b.worth = 0;
    b.x = q.x + dx / l * .35;
    b.y = q.y + dy / l * .35;
    b.h = 1.35;
    b.vx = dx / l * v;
    b.vy = dy / l * v;
    b.vh = G * t / 2;
    q.charge = -1;
    q.cool = .35;
    o.cool = 0;
    // the receiver comes to meet it
    o.tx = tx;
    o.ty = ty;
    o.think = t;
    if (by >= 0 && this.seatAt(j) < 0) this.ctl[by] = j;
    this.say(PASS, i);
  }

  private fly(dt: number, ahead: boolean) {
    const b = this.ball, near = Math.abs(b.x) > this.len / 2 - RIM_IN - 1.6 && b.h > 2.3;
    const n = near ? 6 : 1, step = dt / n;
    for (let k = 0; k < n; k++) {
      const h0 = b.h;
      b.x += b.vx * step;
      b.y += b.vy * step;
      b.h += (b.vh - G * step / 2) * step;
      b.vh -= G * step;
      if (near) {
        const t = b.x > 0 ? 0 : 1, s = way(t), gx = this.hoop(t);
        const run: BkRun = { ball: { x: b.y, y: b.h, z: s * (gx - b.x), vx: b.vy, vy: b.vh, vz: -s * b.vx }, steps: 0, made: 0, at: 0, rim: false, board: false, net: 0, hits: [] };
        bkIron(run);
        const o = run.ball;
        if (run.rim || run.board) {
          b.y = o.x; b.h = o.y; b.x = gx - s * o.z;
          b.vy = o.vx; b.vh = o.vy; b.vx = -s * o.vz;
          if (run.rim) this.shotClock = Math.max(this.shotClock, 10);
          for (const hit of run.hits) this.say(hit.k == 0 ? RIM : GLASS, -1);
        }
        if (h0 >= BK_RIM_Y && b.h < BK_RIM_Y && b.vh < 0 && o.x * o.x + o.z * o.z < (BK_RIM_R - .015) * (BK_RIM_R - .015)) {
          b.x = gx; b.y = 0;
          b.vx = -s * .35; b.vy = 0; b.vh = Math.max(b.vh * .55, -3.4);
          if (!ahead) this.basket(t);
          return;
        }
      }
    }
    if (b.worth > 0 && b.vh < 0 && b.h < BK_RIM_Y - .5) b.worth = 0;
    if (b.h < BK_BALL_R) {
      b.h = BK_BALL_R;
      const v = -b.vh;
      b.vh = v > .8 ? v * .7 : 0;
      b.vx *= .82;
      b.vy *= .82;
      if (v > 1) this.say(BOUNCE, -1);
      if (b.by >= 0 && !ahead) b.by = -1;
    }
    const outside = Math.abs(b.x) > this.len / 2 || Math.abs(b.y) > this.wid / 2;
    const gone = Math.abs(b.x) > this.len / 2 + 2.2 || Math.abs(b.y) > this.wid / 2 + 2.2;
    if (!ahead && (gone || (outside && b.h <= BK_BALL_R + .001))) this.turnOver(OUT);
  }

  /** The other side's ball, from where it is, just inside the lines. */
  private turnOver(why: number) {
    const b = this.ball, t = b.last < 0 ? 1 : this.side(b.last);
    if (b.owner >= 0) this.p[b.owner].charge = -1;
    b.owner = -1;
    b.by = -1;
    b.worth = 0;
    b.x = clamp(b.x, .4 - this.len / 2, this.len / 2 - .4);
    b.y = clamp(b.y, .4 - this.wid / 2, this.wid / 2 - .4);
    b.h = BK_BALL_R;
    b.vx = 0; b.vy = 0; b.vh = 0;
    this.only = 1 - t;
    this.shotClock = SHOT_CLOCK;
    this.out.push({ k: why, side: 1 - t, who: b.last });
  }

  private basket(t: number) {
    const b = this.ball, own = b.last >= 0 && this.side(b.last) == t, slam = own && this.p[b.last].act == DUNKING;
    const points = own && b.worth > 0 ? b.worth : 2;
    this.scores[t] += points;
    this.only = 1 - t;
    this.shotClock = SHOT_CLOCK;
    b.worth = 0;
    b.by = -1;
    this.out.push({ k: slam ? SLAM : points == 3 ? THREE : TWO, side: t, who: own ? b.last : -1 });
    if (this.extra) this.finish();
  }
  private finish() {
    this.phase = DONE;
    this.out.push({ k: END, side: this.scores[0] > this.scores[1] ? 0 : this.scores[0] < this.scores[1] ? 1 : -1, who: -1 });
  }

  /** Who takes a loose ball, and who swats a shot. */
  private hands() {
    const b = this.ball;
    if (b.owner >= 0) return;
    if (b.worth > 0) {
      if (b.vh < 0 || b.last < 0) return;
      for (let i = 0; i < this.p.length; i++) {
        const q = this.p[i];
        if (this.side(i) == this.side(b.last) || q.h < .12 || q.stun > 0) continue;
        if (hyp(b.x - q.x, b.y - q.y) < .55 && b.h > 1.4 && b.h < 2.4 + q.h) {
          b.worth = 0; b.by = -1;
          b.vx = b.vx * -.35 + q.vx * .4;
          b.vy = b.vy * -.35 + (this.random() - .5) * 4;
          b.vh = 1.5;
          b.last = i;
          q.cool = .25;
          this.say(BLOCK, i);
          return;
        }
      }
      return;
    }
    let best = -1, near = 1e9;
    for (let i = 0; i < this.p.length; i++) {
      const q = this.p[i], mate = b.last >= 0 && this.side(i) == this.side(b.last);
      if (q.cool > 0 || q.stun > 0 || (this.only >= 0 && this.only != this.side(i))) continue;
      if (b.h > 2.05 + q.h || (this.only >= 0 && b.h > 1.3)) continue;
      const d = hyp(b.x - q.x, b.y - q.y), quick = hyp(b.vx, b.vy) > 7;
      // a hard pass goes past an opponent who doesn't stand in its way
      if (d < (quick ? (mate ? .8 : .42) : .68) && d < near) { near = d; best = i; }
    }
    if (best >= 0) this.take(best);
  }

  private reach(i: number) {
    const q = this.p[i], b = this.ball, o = b.owner;
    if (q.cool > 0 || q.stun > 0 || q.h > 0) return;
    q.cool = .65;
    if (o < 0 || this.side(o) == this.side(i) || this.safe > 0) return;
    const c = this.p[o], d = hyp(b.x - q.x, b.y - q.y);
    if (d > 1.05 || c.act == DUNKING) { q.stun = .15; return; }
    // the ball is easier to get at from its own side than round the body
    const shielded = hyp(c.x - q.x, c.y - q.y) < d;
    if (this.random() < (shielded ? .22 : .48)) {
      b.owner = -1; b.last = i; b.by = -1;
      b.vx = q.vx * .5 + (q.x - b.x) * 2; b.vy = q.vy * .5 + (q.y - b.y) * 2; b.vh = 1.6; b.h = .6;
      c.charge = -1; c.cool = .7; c.stun = .25; q.cool = .1;
      this.say(STEAL, i);
    } else q.stun = .4;
  }

  private leap(i: number) {
    const q = this.p[i];
    if (q.h > 0 || q.stun > 0) return;
    q.vh = JUMPS;
    q.h = .001;
    this.say(JUMP, i);
  }

  /** Running at the hoop from close by, the shot is a dunk. */
  private slams(i: number): boolean {
    const q = this.p[i], t = this.side(i), gx = this.hoop(t), d = this.far(i);
    if (d > 3 || d < .8 || q.h > 0 || way(t) * (gx - q.x) < .25) return false;
    if ((q.vx * (gx - q.x) - q.vy * q.y) / d < 3.1) return false;
    q.act = DUNKING;
    q.t = 0;
    q.h = .001;
    q.vh = 4.75;
    q.vx = (gx - way(t) * .42 - q.x) / SLAM_AT;
    q.vy = (0 - q.y) * .92 / SLAM_AT;
    q.face = atan2(-q.y, gx - q.x);
    q.charge = -1;
    this.say(LEAP, i);
    return true;
  }

  private dunk(i: number) {
    const q = this.p[i], b = this.ball, enemy = (1 - this.side(i)) * TEAM;
    if (q.t < SLAM_AT - .06) {
      for (let j = enemy; j < enemy + TEAM; j++) {
        const o = this.p[j];
        if (o.h > .3 && hyp(o.x - q.x, o.y - q.y) < .75) {
          b.owner = -1; b.last = j; b.by = -1;
          b.vx = -way(this.side(i)) * 3; b.vy = (this.random() - .5) * 5; b.vh = 1;
          this.say(BLOCK, j);
          return;
        }
      }
    }
    if (q.t < SLAM_AT) return;
    q.vx = 0;
    q.vy = 0;
    b.owner = -1;
    b.worth = 2;
    b.by = -1;
    b.x = this.hoop(this.side(i));
    b.y = 0;
    b.h = BK_RIM_Y + .1;
    b.vx = 0; b.vy = 0; b.vh = -5;
    q.cool = .8;
  }

  // --- who decides

  private person(s: number, pad: Pad, dt: number, ahead: boolean) {
    const t = s % 2, b = this.ball;
    if (b.owner >= 0 && this.side(b.owner) == t && this.alone(t) == s) this.ctl[s] = b.owner;
    let i = this.ctl[s];
    const a = pad.b % 2 == 1, second = Math.floor(pad.b / 2) % 2 == 1, sprint = pad.b >= 4;
    const was = this.held[s], pressA = a && was % 2 == 0, pressB = second && was < 2;
    this.held[s] = (a ? 1 : 0) + (second ? 2 : 0);
    const l = Math.max(1, hyp(pad.mx, pad.my));
    let q = this.p[i];
    if (pressB && b.owner != i && this.on[s]) {
      // near the ball: a hand at it; far from it: over to the one who is near
      const d = hyp(b.x - q.x, b.y - q.y);
      if (d < 1.6) {
        if (!ahead) this.reach(i);
      } else {
        const j = this.nearest(t, b.x, b.y, i);
        if (hyp(b.x - this.p[j].x, b.y - this.p[j].y) < d) { this.ctl[s] = j; i = j; q = this.p[i]; }
      }
    }
    this.drive(i, pad.mx / l, pad.my / l, sprint && q.stamina > .04 ? RUN : WALK, dt);
    if (b.owner != i) {
      q.charge = -1;
      if (pressA) this.leap(i);
      return;
    }
    if (q.act == DUNKING) return;
    if (pressB) { this.throwTo(i, hyp(pad.mx, pad.my) > .3 ? atan2(pad.my, pad.mx) : q.face); return; }
    if (pressA && q.charge < 0) {
      if (this.slams(i)) return;
      q.charge = 0;
    }
    this.wind(i, a, dt, ahead);
  }

  private wind(i: number, hold: boolean, dt: number, ahead: boolean) {
    const q = this.p[i];
    if (q.charge < 0) return;
    if (hold) q.charge += dt * RISE;
    if (!hold || q.charge >= TOP) this.letGo(i, ahead);
  }

  /** The player of side `t` nearest a point whom nobody steers (`but` when there is none). */
  private nearest(t: number, x: number, y: number, but: number): number {
    let best = but, near = 1e9;
    for (let i = t * TEAM; i < (t + 1) * TEAM; i++) {
      if (this.seatAt(i) >= 0) continue;
      const d = hyp(this.p[i].x - x, this.p[i].y - y);
      if (d < near) { near = d; best = i; }
    }
    return best;
  }

  /** How hard the computer plays: against a person alone it eases off when it leads. */
  private effort(t: number): number {
    if (this.alone(1 - t) < 0 || this.alone(t) >= 0) return 1;
    return clamp(.95 - (this.scores[t] - this.scores[1 - t]) * .012, .84, 1);
  }

  private bot(i: number, dt: number) {
    const q = this.p[i], b = this.ball;
    q.think -= dt;
    if (q.think <= 0) {
      q.think = .14 + this.random() * .16;
      this.mind(i);
    }
    if (q.act == DUNKING) return;
    const dx = q.tx - q.x, dy = q.ty - q.y, d = hyp(dx, dy), top = (q.run ? 5.9 : 4.5) * this.effort(this.side(i));
    const ease = d < .12 ? 0 : Math.min(1, d / .55) / d;
    this.drive(i, dx * ease, dy * ease, top, dt);
    if (d < .5 && b.owner != i && q.stun <= 0) q.face = turn(q.face + clamp(turn(atan2(b.y - q.y, b.x - q.x) - q.face), -9 * dt, 9 * dt));
    if (b.owner == i) this.wind(i, q.charge < q.aim, dt, false);
    else q.charge = -1;
  }

  private mind(i: number) {
    const q = this.p[i], b = this.ball, t = this.side(i), s = way(t), gx = this.hoop(t), first = t * TEAM;
    q.run = false;
    if (b.owner == i) { this.attack(i); return; }
    const theirs = b.owner >= 0 && this.side(b.owner) != t;
    if (b.owner < 0) {
      const own = b.last >= 0 && this.side(b.last) == t;
      if (b.worth > 0 || this.only != 1 - t) {
        // a shot in the air: in under the hoop for the rebound; a loose ball: the nearest goes
        const up = b.worth > 0, bx = up ? (b.vx > 0 ? 1 : -1) * (this.len / 2 - RIM_IN - 1) : b.x + b.vx * .25, by = up ? b.y * .3 : b.y + b.vy * .25;
        const go = this.nearest(t, bx, by, i);
        if (go == i || (up && !own)) {
          q.tx = bx + (up ? (i % TEAM - 1) * .4 : 0);
          q.ty = by + (up ? (i % TEAM - 1) * 1.1 : 0);
          q.run = true;
          if (b.h > 1.9 && b.h < 3 && b.vh < 0 && b.worth == 0 && this.only < 0 && hyp(b.x - q.x, b.y - q.y) < .9 && this.random() < .6) this.leap(i);
          return;
        }
      }
      if (this.only == 1 - t) { this.guard(i); return; }
    }
    if (theirs) { this.guard(i); return; }
    // ours: spread out round the arc, and now and then a cut to the hoop
    const c = b.owner >= 0 ? this.p[b.owner] : q, across = c.y >= 0 ? 1 : -1;
    const k = b.owner >= 0 && i > b.owner ? i - first - 1 : Math.min(1, i - first);
    q.cut -= .22;
    if (q.cut < -3 - this.random() * 3) q.cut = 1.1;
    if (q.cut > 0 && s * (gx - c.x) < 10) { q.tx = gx - s * .9; q.ty = q.y * .25; q.run = true; return; }
    q.tx = k == 0 ? gx - s * 5.3 : gx - s * .6;
    q.ty = k == 0 ? -across * 4.7 : (Math.abs(c.y) > 4 ? -across : across) * 6.5;
    q.run = hyp(q.tx - q.x, q.ty - q.y) > 2.5;
  }

  private attack(i: number) {
    const q = this.p[i], t = this.side(i), s = way(t), gx = this.hoop(t), d = this.far(i), enemy = (1 - t) * TEAM;
    if (q.charge >= 0 || q.act == DUNKING) return;
    let open = 1e9, near = this.p[enemy], inLane = false;
    for (let j = enemy; j < enemy + TEAM; j++) {
      const o = this.p[j], gap = hyp(o.x - q.x, o.y - q.y);
      if (gap < open) { open = gap; near = o; }
      const along = ((o.x - q.x) * (gx - q.x) - (o.y - q.y) * q.y) / Math.max(.3, d);
      if (along > 0 && along < d && gap * gap - along * along < .7) inLane = true;
    }
    const late = this.shotClock < 3.5 || this.clock < 1.6;
    if (!inLane && d < 3 && this.slams(i)) return;
    const looks = d < 2.6 ? .55 : d < 7.6 && open > 1.35 ? (d > 5 && d < ARC ? .13 : .3) : .015;
    if ((late && d < 11) || (s * (gx - q.x) > -.2 && this.random() < looks)) {
      const spread = (.12 + d * .017 + this.pressed(i) * .08) * (2 - this.effort(t));
      q.charge = 0;
      q.aim = GREEN + (this.random() + this.random() - 1) * spread * 1.35;
      return;
    }
    if ((open < 1.15 && this.random() < .3) || this.random() < .05) {
      // to whoever has room, rather ahead than back
      let best = -1, room = 1.5;
      for (let j = t * TEAM; j < (t + 1) * TEAM; j++) {
        if (j == i) continue;
        const o = this.p[j];
        let free = 1e9;
        for (let e = enemy; e < enemy + TEAM; e++) free = Math.min(free, hyp(this.p[e].x - o.x, this.p[e].y - o.y));
        const v = free + (d - this.far(j)) * .12;
        if (v > room) { room = v; best = j; }
      }
      if (best >= 0) { this.throwTo(i, atan2(this.p[best].y - q.y, this.p[best].x - q.x)); return; }
    }
    // at the hoop, round whoever stands in the way
    const round = inLane && open < 2.4 ? (q.y >= near.y ? 1 : -1) * 2.1 : 0;
    q.tx = gx - s * .5;
    q.ty = clamp(round != 0 ? q.y + round : 0, 1 - this.wid / 2, this.wid / 2 - 1);
    if (round != 0) q.tx = q.x + s * 1.7;
    q.run = !inLane || d > 9;
  }

  private guard(i: number) {
    const q = this.p[i], b = this.ball, t = this.side(i), own = this.hoop(1 - t), first = t * TEAM, enemy = (1 - t) * TEAM;
    // each has a man; when the one with the ball has got away from his, the nearest helps
    let mark = enemy + i - first;
    if (b.owner >= 0) {
      const c = this.p[b.owner], his = this.p[first + b.owner - enemy];
      if (hyp(his.x - c.x, his.y - c.y) > 2.6 && this.nearest(t, c.x, c.y, i) == i) mark = b.owner;
    }
    const o = this.p[mark], dx = own - o.x, dy = -o.y, d = Math.max(.1, hyp(dx, dy)), ball = mark == b.owner;
    const gap = ball ? Math.min(d * .5, 1.05 + (d > 9 ? 2 : 0)) : Math.min(d * .45, 1.9);
    q.tx = o.x + o.vx * .16 + dx / d * gap;
    q.ty = o.y + o.vy * .16 + dy / d * gap;
    q.run = hyp(q.tx - q.x, q.ty - q.y) > 1.3;
    if (!ball || this.safe > 0) return;
    const by = hyp(o.x - q.x, o.y - q.y);
    if (((o.charge > .3 && by < 1.4) || (o.act == DUNKING && by < 1.6)) && this.random() < .34 * this.effort(t)) this.leap(i);
    else if (by < 1.15 && o.charge < 0 && this.random() < .07) this.reach(i);
  }

  // --- the match

  step(pads: (Pad | null)[], dt: number): Happening[] {
    this.out = [];
    if (this.phase == DONE) return this.out;
    for (let s = 0; s < this.on.length; s++) this.on[s] = pads[s] != null;
    // two never steer the same one: whoever came last takes a free one
    for (let s = 0; s < this.on.length; s++) {
      if (this.on[s] && this.seatAt(this.ctl[s]) != s) this.ctl[s] = this.nearest(s % 2, this.ball.x, this.ball.y, this.ctl[s]);
    }
    if (this.phase == TIP) {
      this.wait -= dt;
      if (this.wait > 0) return this.out;
      this.phase = PLAYING;
      const b = this.ball;
      b.h = 1.9; b.vh = 4.6;
      b.vx = (this.random() - .5) * 1.3; b.vy = (this.random() - .5) * 1.3;
      this.say(TOSS, -1);
    }
    this.safe = Math.max(0, this.safe - dt);
    for (let s = 0; s < pads.length; s++) {
      const pad = pads[s];
      if (pad != null) this.person(s, pad, dt, false);
    }
    for (let i = 0; i < this.p.length; i++) {
      if (this.seatAt(i) < 0) this.bot(i, dt);
      this.move(i, dt);
    }
    this.apart(-1);
    const b = this.ball;
    if (b.owner >= 0) {
      this.carry(dt);
      if (this.p[b.owner].act == DUNKING) this.dunk(b.owner);
    } else this.fly(dt, false);
    this.hands();
    if (this.over()) return this.out;
    // the clocks; a shot in the air when the time is up still counts
    if (this.only < 0 && b.owner >= 0) {
      this.shotClock -= dt;
      if (this.shotClock <= 0 && this.p[b.owner].act != DUNKING) this.turnOver(LATE);
    }
    this.clock = Math.max(0, this.clock - dt);
    if (this.clock <= 0 && b.worth == 0 && (b.owner < 0 || this.p[b.owner].act != DUNKING)) {
      if (this.scores[0] == this.scores[1] && !this.extra) {
        this.extra = true;
        this.clock = OVERTIME;
        this.say(EXTRA, -1);
      } else this.finish();
    }
    return this.out;
  }

  lead(seat: number, pad: Pad, dt: number) {
    if (this.phase != PLAYING || !this.on[seat]) return;
    this.person(seat, pad, dt, true);
    const i = this.ctl[seat], b = this.ball;
    this.move(i, dt);
    this.apart(i);
    if (b.owner == i) this.carry(dt);
    else if (b.owner < 0 && b.by == seat) this.fly(dt, true);
    this.out = [];
  }

  score(): number[] { return [this.scores[0], this.scores[1]]; }
  over(): boolean { return this.phase == DONE; }

  pack(): number[] {
    const b = this.ball;
    const n: number[] = [this.phase, r2(this.wait), r2(this.clock), this.extra ? 1 : 0, this.scores[0], this.scores[1], r2(this.shotClock),
      this.only, r2(this.safe), r2(b.x), r2(b.y), r2(b.h), r2(b.vx), r2(b.vy), r2(b.vh), b.owner, b.last, b.by, b.worth, r2(b.beat), this.seed, this.len];
    for (let s = 0; s < this.ctl.length; s++) {
      n.push(this.ctl[s]);
      n.push((this.on[s] ? 1 : 0) + this.held[s] * 2);
    }
    for (const q of this.p) {
      n.push(r2(q.x)); n.push(r2(q.y)); n.push(r2(q.vx)); n.push(r2(q.vy)); n.push(r2(q.face)); n.push(r2(q.h)); n.push(r2(q.vh));
      n.push(q.charge < 0 ? -1 : r2(q.charge)); n.push(r2(q.stun)); n.push(r2(q.stamina)); n.push(q.act); n.push(r2(q.t)); n.push(r2(q.cool));
    }
    return n;
  }

  unpack(n: number[]): boolean {
    const men = this.p.length;
    if (n.length != HEAD + men * SEAT + men * EACH) return false;
    for (const v of n) {
      if (!(v >= -1e10 && v <= 1e10)) return false;
    }
    const whole = (v: number, lo: number, hi: number): boolean => Math.floor(v) == v && v >= lo && v < hi;
    if (!(whole(n[0], 0, 3) && whole(n[7], -1, 2) && whole(n[15], -1, men) && whole(n[16], -1, men) && whole(n[17], -1, men) && whole(n[18], 0, 4))) return false;
    let o = HEAD;
    for (let s = 0; s < men; s++) {
      if (!(whole(n[o], 0, men) && whole(n[o + 1], 0, 8))) return false;
      o += SEAT;
    }
    this.phase = n[0]; this.wait = n[1]; this.clock = n[2]; this.extra = n[3] == 1; this.scores = [n[4], n[5]];
    this.shotClock = n[6]; this.only = n[7]; this.safe = n[8]; this.seed = n[20];
    const b = this.ball;
    b.x = n[9]; b.y = n[10]; b.h = n[11]; b.vx = n[12]; b.vy = n[13]; b.vh = n[14];
    b.owner = n[15]; b.last = n[16]; b.by = n[17]; b.worth = n[18]; b.beat = n[19];
    o = HEAD;
    for (let s = 0; s < men; s++) {
      this.ctl[s] = n[o];
      this.on[s] = n[o + 1] % 2 == 1;
      this.held[s] = Math.floor(n[o + 1] / 2);
      o += SEAT;
    }
    for (const q of this.p) {
      q.x = n[o]; q.y = n[o + 1]; q.vx = n[o + 2]; q.vy = n[o + 3]; q.face = n[o + 4]; q.h = n[o + 5]; q.vh = n[o + 6];
      q.charge = n[o + 7]; q.stun = n[o + 8]; q.stamina = n[o + 9]; q.act = n[o + 10]; q.t = n[o + 11]; q.cool = n[o + 12];
      o += EACH;
    }
    return true;
  }
}

/** A match for the engine; its numbers are the court's length and width. */
export const BASKETBALL: GameDef = {
  kind: 'basketmatch', seats: TEAM * 2, sides: 2, hz: 60, frames: 30, longest: 900000,
  make: (opts: number[], seed: number) => new Basketball(opts[0], opts[1], seed),
};
