// Pingis (table tennis) at an outdoor table (AGENTS.md section 56): singel, dubbel and rundpingis,
// people against each other or the computer. Pure and tested (pingis.test.ts): no three.js, no
// clock of its own. The game server steps it (compiled by Velt, through pingisPlay.ts) and each page
// runs its own player's hand ahead with it.
//
// Made for children of about 8 and up, with depth for the rest: the racket hits the ball by itself
// when it comes within reach, so all one has to do is be there. Where it goes is the swing: moving
// the hand sideways while it hits sends the ball that way, and how far up the screen one points
// says long or short. A plain shot always goes over and in. Two buttons give spin: Skruv (topspin,
// hard and dipping; with the ball high a smash) and Skär (backspin, slow and low), each of which
// can go wrong, and a plain return of a heavily spun ball pops up for the other to smash.
//
// The table's frame: x along its length (end 0 at x < 0, end 1 at x > 0), y across it, h up from
// the ground; metres. Only + - * / and sqrt decide where things are, so the server and the pages
// agree to the last bit.

import { clamp } from '../../gamekit/src/num.ts';
import type { Pad } from '../../gamekit/src/types.ts';

/** The table (ITTF sizes): half its length and width, its top's height, the net over it, the ball. */
export const HALF_L = 1.37, HALF_W = 0.7625, TOP = 0.76, NET = 0.1525, BALL_R = 0.02;
/** Where the one whose turn it is stands, from the middle along the table (m). */
export const SPOT_X = 1.78;
/** How far from the table's long sides the runners in rundpingis run (m from the middle). */
export const RUN_Y = 1.3;
/** A hand reaches this far sideways from the body (m), and the racket meets a ball from this far
 *  in front of the end line. Generous: a child's hand and the network's lag both need it. */
export const REACH = 0.78, MEET_X = HALF_L - 0.2;
/** How far sideways a player may go from the table's middle line (m). */
export const SIDE_MOST = 1.3;
/** A person's hand follows the stick or the mouse at most this fast (m/s); the computer's. */
export const HAND_SPEED = 4.6, BOT_SPEED = 3.1;
/** Running round the table in rundpingis (m/s): jogging, and with the sprint held. */
export const RUN = 3.3, SPRINT_RUN = 5.2;

/** The buttons a pad holds. */
export const SKRUV = 1, SKAR = 2, SERVE = 4, SPRINT_B = 8;

/** The games: one against one, two against two (partners hit every other ball), rundpingis. */
export const SINGEL = 0, DUBBEL = 1, RUND = 2;
/** Seats (people or the computer) in each. Seat s starts at end s % 2. */
export function pingisSeats(mode: number): number {
  return mode == DUBBEL ? 4 : mode == RUND ? 6 : 2;
}
/** A game of singel or dubbel goes to this many points, two clear, at most CAP. */
export const POINTS = 11, CAP = 15;
/** Rundpingis: each one's lives, and the final between the last two goes to this many. */
export const LIVES = 2, FINAL_TO = 3;

/** What happens, for the sounds and the big words (Happening.k). */
export const EV_HIT = 0, EV_SKRUV = 1, EV_SKAR = 2, EV_SMASH = 3, EV_TABLE = 4, EV_NET = 5, EV_FLOOR = 6,
  EV_POINT = 7, EV_SERVE = 8, EV_LIFE = 9, EV_OUT = 10, EV_FINAL = 11, EV_OVER = 12, EV_LET = 13, EV_EDGE = 14;

/** Phases. */
export const P_SERVE = 0, P_RALLY = 1, P_POINT = 2, P_OVER = 3;
/** A player's state: at the table, running to the other end, standing in the queue there, out. */
export const S_PLAY = 0, S_RUN = 1, S_QUEUE = 2, S_OUT = 3;

/** Why a point was lost (`why`): the ball didn't come back, went into the net, out, bounced twice,
 *  was served wrong, or the one whose turn it was wasn't there. */
export const W_NONE = 0, W_MISS = 1, W_NET = 2, W_LONG = 3, W_TWICE = 4, W_SERVE = 5, W_LATE = 6, W_OWN = 7;

export type PPlayer = {
  x: number; y: number;
  /** how fast the hand moves sideways now (m/s): the swing that aims */
  vy: number;
  end: number;           // which end of the table one plays at (or runs to)
  st: number;            // S_PLAY, S_RUN, S_QUEUE, S_OUT
  run: number;           // how far along the way round the table (m)
  q: number;             // rundpingis: one's place in the queue at that end (lower: sooner)
  lives: number;
  /** the computer: how long before it starts towards the ball, where it goes */
  react: number; aim: number;
  /** whether a person played this seat in the last step */
  human: boolean;
  /** the racket's swing after a hit (1 just hit, down to 0) */
  swing: number;
};

export type PBall = { x: number; y: number; h: number; vx: number; vy: number; vh: number; sp: number };

export type PMatch = {
  mode: number;
  phase: number;
  wait: number;
  score: number[];       // by side (singel, dubbel); the final's by its two in rundpingis
  p: PPlayer[];
  ball: PBall;
  held: boolean;         // the server holds the ball (phase serve)
  server: number;        // who serves
  serves: number;        // serves in a row by this side (two each)
  turn: number;          // who is to hit the ball next (-1: nobody)
  last: number;          // who hit it last
  /** the serve's part: 1 it must bounce on the server's half first, 2 then on the other; 0 a rally */
  part: number;
  bounced: number;       // bounces on the receiving half since the last hit
  netTouch: boolean;     // the serve touched the net (a let when it lands right)
  rally: number;         // hits in this rally
  shot: number;          // the last shot's kind (EV_HIT, EV_SKRUV, EV_SKAR, EV_SMASH)
  order: number[];       // dubbel: who hits in turn (server, receiver, their partners)
  lost: number;          // who lost the last point (-1)
  why: number;           // and why (W_*)
  finalists: number[];   // rundpingis: the two in the final (empty before)
  winner: number;        // a side (singel, dubbel), a player (rundpingis); -1 while playing
  qn: number;            // the next queue number
  serveAt: number;       // rundpingis: the end whose front player serves next
  seed: number;
  events: { k: number; side: number; who: number }[];
};

function rnd(m: PMatch): number {
  // mulberry32
  let t = (m.seed = (m.seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/** -1..1, more often near 0. */
function wobble(m: PMatch): number {
  return (rnd(m) + rnd(m) - 1);
}

/** Which way end `e` faces along the table: end 0 plays towards +x. */
export function facing(e: number): number {
  return e == 0 ? 1 : -1;
}
/** The side a seat plays for in singel and dubbel. */
export function sideOfSeat(s: number): number {
  return s % 2;
}

export function newPingis(mode: number, seed: number): PMatch {
  const n = pingisSeats(mode);
  const p: PPlayer[] = [];
  for (let i = 0; i < n; i++) {
    const end = i % 2;
    p.push({ x: -facing(end) * SPOT_X, y: 0, vy: 0, end, st: S_PLAY, run: 0, q: i, lives: LIVES, react: 0, aim: 0, human: false, swing: 0 });
  }
  if (mode == DUBBEL) {
    // partners side by side
    p[0].y = -0.45; p[2].y = 0.45; p[1].y = 0.45; p[3].y = -0.45;
  }
  const m: PMatch = {
    mode, phase: P_SERVE, wait: 2.2, score: [0, 0], p, ball: { x: 0, y: 0, h: TOP + 0.3, vx: 0, vy: 0, vh: 0, sp: 0 },
    held: true, server: 0, serves: 0, turn: -1, last: -1, part: 0, bounced: 0, netTouch: false, rally: 0, shot: EV_HIT,
    order: [], lost: -1, why: W_NONE, finalists: [], winner: -1, qn: n, serveAt: 0, seed: (seed | 0) || 1, events: [],
  };
  if (mode == RUND) {
    queueUp(m);
  }
  setServe(m);
  return m;
}

// --- who plays where ---------------------------------------------------------------------------

/** Rundpingis: the one at the front of end `e`'s queue (running there or standing), or -1. */
export function frontOf(m: PMatch, e: number): number {
  let best = -1;
  for (let i = 0; i < m.p.length; i++) {
    const q = m.p[i];
    if (q.st != S_OUT && q.end == e && (best < 0 || q.q < m.p[best].q)) {
      best = i;
    }
  }
  return best;
}

/** Rundpingis: one's place in the queue at their end (0: the front). */
export function rankOf(m: PMatch, i: number): number {
  let r = 0;
  for (let j = 0; j < m.p.length; j++) {
    const q = m.p[j];
    if (j != i && q.st != S_OUT && q.end == m.p[i].end && q.q < m.p[i].q) {
      r += 1;
    }
  }
  return r;
}

/** How many are still in rundpingis. */
export function alive(m: PMatch): number {
  let n = 0;
  for (const q of m.p) {
    if (q.st != S_OUT) {
      n += 1;
    }
  }
  return n;
}

/** Rundpingis: those standing still at an end go to their places, the front one to the table. */
function queueUp(m: PMatch) {
  for (let i = 0; i < m.p.length; i++) {
    const q = m.p[i];
    if (q.st == S_OUT || q.st == S_RUN) {
      continue;
    }
    q.st = rankOf(m, i) == 0 ? S_PLAY : S_QUEUE;
  }
}

/** Where player `i` stands when not running: at the table, in the queue, or beside it when out. */
export function homeOf(m: PMatch, i: number): { x: number; y: number } {
  const q = m.p[i], f = facing(q.end);
  if (q.st == S_OUT) {
    // along the side, out of the way, watching
    return { x: (i % 3 - 1) * 0.9, y: (i % 2 == 0 ? 1 : -1) * (RUN_Y + 1.2) };
  }
  if (m.mode != RUND || q.st == S_PLAY) {
    return { x: -f * SPOT_X, y: q.y };
  }
  const r = rankOf(m, i);
  // the queue: behind the end, a little to the side the runners come from
  return { x: -f * (SPOT_X + 0.35 + 0.55 * r), y: -f * 0.95 };
}

/** The way round the table from end `from` to the other end, counter-clockwise from above: end 0
 *  runs along the +y side, end 1 along the -y side. Its corners. */
function runPath(from: number, y0: number): number[] {
  const f = facing(from), s = from == 0 ? 1 : -1;
  return [-f * SPOT_X, y0, -f * SPOT_X, s * RUN_Y, f * SPOT_X, s * RUN_Y, f * (SPOT_X + 0.35), -f * 0.95];
}
function pathLen(c: number[]): number {
  let l = 0;
  for (let k = 2; k < c.length; k += 2) {
    l += Math.sqrt((c[k] - c[k - 2]) * (c[k] - c[k - 2]) + (c[k + 1] - c[k - 1]) * (c[k + 1] - c[k - 1]));
  }
  return l;
}
/** The point `d` m along a path. */
function along(c: number[], d: number): { x: number; y: number } {
  let left = d;
  for (let k = 2; k < c.length; k += 2) {
    const dx = c[k] - c[k - 2], dy = c[k + 1] - c[k - 1];
    const l = Math.sqrt(dx * dx + dy * dy);
    if (left <= l || k == c.length - 2) {
      const t = l > 0 ? clamp(left / l, 0, 1) : 1;
      return { x: c[k - 2] + dx * t, y: c[k - 1] + dy * t };
    }
    left -= l;
  }
  return { x: c[c.length - 2], y: c[c.length - 1] };
}

/** Rundpingis: where a runner is now, and how far they have left (m). */
export function runnerAt(m: PMatch, i: number): { x: number; y: number; left: number } {
  const q = m.p[i];
  const c = runPath(1 - q.end, 0);
  const a = along(c, q.run);
  return { x: a.x, y: a.y, left: Math.max(0, pathLen(c) - q.run) };
}

/** Dubbel: one's partner. */
function partner(i: number): number {
  return i < 2 ? i + 2 : i - 2;
}

/** Who serves next and to whom, after `pointTo` (a side, -1 at the start). */
function setServe(m: PMatch) {
  m.phase = P_SERVE;
  m.held = true;
  m.turn = -1;
  m.part = 0;
  m.bounced = 0;
  m.netTouch = false;
  m.rally = 0;
  if (m.mode == RUND && m.finalists.length == 0) {
    let s = frontOf(m, m.serveAt);
    if (s < 0) {
      s = frontOf(m, 1 - m.serveAt);
    }
    m.server = Math.max(0, s);
    return;
  }
  if (m.mode == RUND) {
    // the final: two serves each, by who is in it
    const total = m.score[0] + m.score[1];
    const k = Math.floor(total / 2) % 2;
    m.server = m.finalists[k];
    return;
  }
  const total = m.score[0] + m.score[1];
  // two serves each, every one at deuce (10–10 and on)
  const each = m.score[0] >= POINTS - 1 && m.score[1] >= POINTS - 1 ? 1 : 2;
  const turnNo = Math.floor(total / each);
  const side = turnNo % 2;
  if (m.mode == SINGEL) {
    m.server = side;
    return;
  }
  // dubbel: the side's two take turns to serve, each to the other side's two in turn
  const round = Math.floor(turnNo / 2);
  const srv = side + (round % 2 == 0 ? 0 : 2);
  const rcv = (1 - side) + (Math.floor(round / 2) % 2 == 0 ? 0 : 2);
  m.server = srv;
  m.order = [srv, rcv, partner(srv), partner(rcv)];
}

/** Who hits after `i`. */
function nextAfter(m: PMatch, i: number): number {
  if (m.mode == SINGEL) {
    return 1 - i;
  }
  if (m.mode == DUBBEL) {
    const k = m.order.indexOf(i);
    return m.order[(k + 1) % 4];
  }
  if (m.finalists.length == 2) {
    return m.finalists[0] == i ? m.finalists[1] : m.finalists[0];
  }
  // rundpingis: whoever is first in the queue at the end the ball goes to
  return frontOf(m, 1 - endOfHit(m, i));
}

/** The end `i` hit from (in rundpingis they are already on their way to the other one). */
function endOfHit(m: PMatch, i: number): number {
  return m.ball.vx > 0 ? 0 : m.ball.vx < 0 ? 1 : m.p[i].end;
}

// --- the ball ----------------------------------------------------------------------------------

/** Air: drag on a 40 mm ball, and how hard spin bends it (topspin down, backspin up). */
const DRAG = 0.13, MAGNUS = 0.55, G = 9.81;

/** The ball's flight for `dt`, nothing in its way. */
function fly(b: PBall, dt: number) {
  const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vh * b.vh);
  const vxy = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  b.vx -= DRAG * v * b.vx * dt;
  b.vy -= DRAG * v * b.vy * dt;
  b.vh -= (G + DRAG * v * b.vh + MAGNUS * b.sp * vxy) * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.h += b.vh * dt;
  b.sp -= b.sp * 0.12 * dt;
}

/** Where a ball sent from here first comes down to the table's height, flying through the air (the
 *  net and the table not in its way): x, y and how high it was over the net. */
function landing(b0: PBall): { x: number; y: number; net: number } {
  const b: PBall = { x: b0.x, y: b0.y, h: b0.h, vx: b0.vx, vy: b0.vy, vh: b0.vh, sp: b0.sp };
  let net = 99;
  const dt = 1 / 240;
  for (let i = 0; i < 960; i++) {
    const x0 = b.x;
    fly(b, dt);
    if ((x0 < 0) != (b.x < 0)) {
      net = b.h - BALL_R - (TOP + NET);
    }
    if (b.vh < 0 && b.h - BALL_R <= TOP) {
      return { x: b.x, y: b.y, net };
    }
  }
  return { x: b.x, y: b.y, net };
}

/** The ball sent towards (tx, ty) at `speed` m/s along the ground with spin `sp`: its upward speed
 *  found so that it comes down there, flatter if it can, higher if the net is in the way. A smash
 *  (`down`) may go down. Where it really lands is the flight's. */
export function aim(b: PBall, tx: number, ty: number, speed: number, sp: number, down: boolean): PBall {
  let v = speed;
  let best: PBall = { x: b.x, y: b.y, h: b.h, vx: 0, vy: 0, vh: 0, sp };
  for (let tries = 0; tries < 8; tries++) {
    const dx = tx - b.x, dy = ty - b.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const vx = v * dx / d, vy = v * dy / d;
    let lo = down ? -6 : -1.5, hi = 7;
    let shot: PBall = { x: b.x, y: b.y, h: b.h, vx, vy, vh: lo, sp };
    // 16 halvings resolve the launch velocity to 0.0002 m/s, well below a millimetre over the flight.
    for (let k = 0; k < 16; k++) {
      const mid = (lo + hi) / 2;
      shot = { x: b.x, y: b.y, h: b.h, vx, vy, vh: mid, sp };
      const l = landing(shot);
      // farther along the way to the target with more lift
      const reach = (l.x - b.x) * dx / d + (l.y - b.y) * dy / d;
      if (reach < d) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    best = shot;
    if (landing(shot).net > 0.03) {
      return shot;
    }
    v *= 0.88;
  }
  return best;
}

// --- a step ------------------------------------------------------------------------------------

/** One step of `dt` s; `pads[i]` null where the computer plays seat i. */
export function stepPingis(m: PMatch, pads: (Pad | null)[], dt: number) {
  m.events = [];
  if (m.phase == P_OVER) {
    return;
  }
  for (let i = 0; i < m.p.length; i++) {
    const pad = i < pads.length ? pads[i] : null;
    m.p[i].human = pad != null;
    m.p[i].swing = Math.max(0, m.p[i].swing - dt * 3);
  }
  movePlayers(m, pads, dt);
  if (m.phase == P_POINT) {
    m.wait -= dt;
    if (m.wait <= 0) {
      setServe(m);
      m.wait = 1.15;
    }
    return;
  }
  if (m.phase == P_SERVE) {
    serving(m, pads, dt);
    return;
  }
  // the rally, in four parts a step so that nothing is passed through
  const n = 4;
  for (let k = 0; k < n && m.phase == P_RALLY; k++) {
    ballStep(m, pads, dt / n);
  }
}

/** A person's hand, as `lead` moves it: towards where the stick or the mouse says, at HAND_SPEED. */
export function leadPingis(m: PMatch, seat: number, pad: Pad, dt: number) {
  if (seat < 0 || seat >= m.p.length) {
    return;
  }
  const q = m.p[seat];
  if (q.st != S_PLAY) {
    return;
  }
  // the stick's right is the player's right: +y at end 0, -y at end 1
  const want = clamp(pad.mx, -1, 1) * SIDE_MOST * facing(q.end);
  const d = want - q.y;
  const most = HAND_SPEED * dt;
  const moved = clamp(d, -most, most);
  q.y += moved;
  q.vy += ((dt > 0 ? moved / dt : 0) - q.vy) * clamp(dt * 14, 0, 1);
  q.x = -facing(q.end) * SPOT_X;
}

function movePlayers(m: PMatch, pads: (Pad | null)[], dt: number) {
  for (let i = 0; i < m.p.length; i++) {
    const q = m.p[i];
    const pad = i < pads.length ? pads[i] : null;
    if (q.st == S_RUN) {
      const sprint = pad == null ? true : (pad.b & SPRINT_B) != 0;
      q.run += (sprint ? SPRINT_RUN : RUN) * (pad == null ? 0.85 : 1) * dt;
      const a = runnerAt(m, i);
      q.x = a.x;
      q.y = a.y;
      q.vy = 0;
      if (a.left <= 0) {
        q.st = S_QUEUE;
        queueUp(m);
        if (q.st == S_PLAY) {
          q.y = 0;
        }
      }
      continue;
    }
    if (q.st == S_QUEUE || q.st == S_OUT) {
      const h = homeOf(m, i);
      q.x += clamp(h.x - q.x, -2.5 * dt, 2.5 * dt);
      q.y += clamp(h.y - q.y, -2.5 * dt, 2.5 * dt);
      q.vy = 0;
      continue;
    }
    // at the table: the hand
    const fx = -facing(q.end) * SPOT_X;
    q.x += clamp(fx - q.x, -3 * dt, 3 * dt);
    if (pad != null) {
      leadPingis(m, i, pad, dt);
      continue;
    }
    bot(m, i, dt);
  }
}

/** The computer's hand: to where it will meet the ball, after a moment; else back to the middle
 *  (in dubbel out of its partner's way). */
function bot(m: PMatch, i: number, dt: number) {
  const q = m.p[i];
  let want = q.aim;
  if (m.turn == i && m.phase == P_RALLY) {
    if (q.react > 0) {
      q.react -= dt;
      want = q.y;
    }
  } else if (m.mode == DUBBEL && m.turn == partner(i) && m.phase == P_RALLY) {
    want = -clamp(m.ball.y, -0.6, 0.6) * 1.4;
    want = Math.abs(want) < 0.6 ? (want < 0 ? -0.6 : 0.6) : want;
  } else if (m.phase == P_SERVE && m.server == i) {
    want = 0.25 * facing(q.end);
  } else {
    want = m.mode == DUBBEL ? (i < 2 ? -0.45 : 0.45) * facing(q.end) : 0;
  }
  const d = want - q.y;
  const most = BOT_SPEED * dt;
  const moved = clamp(d, -most, most);
  q.y += moved;
  q.vy += ((dt > 0 ? moved / dt : 0) - q.vy) * clamp(dt * 10, 0, 1);
}

/** Where the ball will be when it comes to `i`'s racket: flown on (bouncing once on the table) to
 *  where it meets the end. */
function meetY(m: PMatch, i: number): number {
  const b: PBall = { x: m.ball.x, y: m.ball.y, h: m.ball.h, vx: m.ball.vx, vy: m.ball.vy, vh: m.ball.vh, sp: m.ball.sp };
  const f = facing(m.p[i].end);
  const dt = 1 / 120;
  let bounced = m.bounced;
  for (let k = 0; k < 300; k++) {
    fly(b, dt);
    if (b.vh < 0 && b.h - BALL_R <= TOP && Math.abs(b.x) <= HALF_L && Math.abs(b.y) <= HALF_W) {
      b.h = TOP + BALL_R;
      b.vh = -b.vh * 0.86;
      if (b.x * f < 0) {
        bounced += 1;
      }
    }
    if (bounced > 0 && (-b.x * f >= MEET_X || (b.vh < 0 && b.h < TOP + 0.1))) {
      return b.y;
    }
    if (b.h < 0) {
      break;
    }
  }
  return b.y;
}

function serving(m: PMatch, pads: (Pad | null)[], dt: number) {
  if (m.server < 0 || m.server >= m.p.length) {
    return;
  }
  const s = m.p[m.server];
  const f = facing(s.end);
  // the ball tossed up from the server's free hand, beside the racket
  m.ball = { x: -f * (HALF_L + 0.18), y: clamp(s.y - f * 0.22, -HALF_W, HALF_W), h: TOP + 0.3, vx: 0, vy: 0, vh: 0, sp: 0 };
  m.wait -= dt;
  const pad = m.server < pads.length ? pads[m.server] : null;
  const pressed = pad != null && (pad.b & (SERVE | SKRUV | SKAR)) != 0;
  const ready = s.st == S_PLAY && (m.wait <= 0 || (pressed && m.wait < 1.0));
  if (!ready) {
    return;
  }
  // the serve: from the hand, once on our half, then on theirs
  const kind = pad != null && (pad.b & SKRUV) != 0 ? EV_SKRUV : pad != null && (pad.b & SKAR) != 0 ? EV_SKAR : EV_HIT;
  const speed = kind == EV_SKRUV ? 5.2 : kind == EV_SKAR ? 3.4 : 4.1;
  const sp = kind == EV_SKRUV ? 0.8 : kind == EV_SKAR ? -0.9 : 0.15;
  let ty = clamp(s.y * 0.6 + s.vy * 0.12, -0.45, 0.45);
  if (pad == null) {
    ty = wobble(m) * 0.35;
  }
  m.ball = serveShot(m.ball, f, ty, speed, sp);
  m.held = false;
  m.phase = P_RALLY;
  m.part = 1;
  m.last = m.server;
  m.turn = nextAfter(m, m.server);
  m.shot = kind;
  m.rally = 0;
  s.swing = 1;
  m.events.push({ k: EV_SERVE, side: s.end, who: m.server });
  startTowards(m);
}

/** A serve from `b` by the end facing `f` towards `ty` across: down onto our own half, then over
 *  the net onto theirs. The first of a few ways that does, tried in the flight itself. */
function serveShot(b: PBall, f: number, ty: number, speed: number, sp: number): PBall {
  const firsts = [0.7, 0.6, 0.8, 0.5, 0.9];
  const scales = [1, 0.9, 1.12, 0.8, 1.25];
  let fallback = b;
  for (const k of scales) {
    for (const a of firsts) {
      const fx = -f * HALF_L * a;
      const fy = clamp(b.y + (ty - b.y) * 0.35, -HALF_W + 0.15, HALF_W - 0.15);
      const shot = aim(b, fx, fy, speed * k, sp, true);
      fallback = shot;
      if (serveLands(shot, f)) {
        return shot;
      }
    }
  }
  return fallback;
}

/** Whether a served ball comes down on its own half, clears the net and comes down on the other. */
export function serveLands(b0: PBall, f: number): boolean {
  const b: PBall = { x: b0.x, y: b0.y, h: b0.h, vx: b0.vx, vy: b0.vy, vh: b0.vh, sp: b0.sp };
  let bounces = 0;
  const dt = 1 / 240;
  for (let i = 0; i < 960; i++) {
    const x0 = b.x;
    fly(b, dt);
    if ((x0 < 0) != (b.x < 0) && b.h - BALL_R < TOP + NET + 0.02) {
      return false;
    }
    if (b.vh < 0 && b.h - BALL_R <= TOP) {
      if (Math.abs(b.x) > HALF_L - 0.05 || Math.abs(b.y) > HALF_W - 0.05) {
        return false;
      }
      const own = b.x * f < 0;
      if (bounces == 0 && !own) {
        return false;
      }
      if (bounces == 1) {
        return !own && b.x * f > 0.25;
      }
      bounces += 1;
      b.h = TOP + BALL_R;
      b.vh = -b.vh * 0.86;
      b.vx *= 0.94 + 0.07 * b.sp;
      b.vy *= 0.94;
      b.sp *= 0.55;
    }
  }
  return false;
}

/** After a hit: the one whose turn it is now gets ready (the computer after a moment). */
function startTowards(m: PMatch) {
  const t = m.turn;
  if (t < 0) {
    return;
  }
  const q = m.p[t];
  if (!q.human) {
    const quick = m.shot == EV_SMASH ? 0.08 : m.shot == EV_SKRUV ? 0.14 : 0.2;
    q.react = quick + rnd(m) * 0.15;
    q.aim = clamp(meetY(m, t) + wobble(m) * 0.12, -SIDE_MOST, SIDE_MOST);
  }
}

function ballStep(m: PMatch, pads: (Pad | null)[], dt: number) {
  const b = m.ball;
  const x0 = b.x;
  fly(b, dt);
  // the net
  if ((x0 < 0) != (b.x < 0) && Math.abs(b.y) <= HALF_W + 0.15 && b.h - BALL_R < TOP + NET && b.h > TOP - 0.05) {
    m.events.push({ k: EV_NET, side: -1, who: m.last });
    if (m.part == 1 || m.part == 2) {
      m.netTouch = true;
    }
    if (b.h > TOP + NET - 0.015) {
      // over the cord: it goes on, slower, up a little, and wherever it likes
      b.vx *= 0.45;
      b.vh = Math.abs(b.vh) * 0.4 + 0.7;
      b.vy += wobble(m) * 0.6;
    } else {
      b.x = x0 < 0 ? -BALL_R : BALL_R;
      b.vx = -b.vx * 0.12;
      b.vy *= 0.3;
    }
  }
  // the table
  if (b.vh < 0 && b.h - BALL_R <= TOP && b.h > TOP - 0.06 && Math.abs(b.x) <= HALF_L + BALL_R && Math.abs(b.y) <= HALF_W + BALL_R) {
    const edge = Math.abs(b.x) > HALF_L - 0.01 || Math.abs(b.y) > HALF_W - 0.01;
    b.h = TOP + BALL_R;
    b.vh = -b.vh * 0.86;
    b.vx *= 0.94 + 0.07 * b.sp;
    b.vy *= 0.94;
    b.sp *= 0.55;
    if (edge) {
      b.vh *= 0.5;
    }
    m.events.push({ k: edge ? EV_EDGE : EV_TABLE, side: b.x < 0 ? 0 : 1, who: -1 });
    tableBounce(m, b.x < 0 ? 0 : 1);
    if (m.phase != P_RALLY) {
      return;
    }
  }
  // the ground, or gone far
  if (b.h - BALL_R <= 0 || Math.abs(b.x) > 7 || Math.abs(b.y) > 6) {
    if (b.h - BALL_R <= 0) {
      m.events.push({ k: EV_FLOOR, side: b.x < 0 ? 0 : 1, who: -1 });
    }
    floorFault(m);
    return;
  }
  tryHit(m, pads);
}

/** The ball came down on the table at end `e`'s half. */
function tableBounce(m: PMatch, e: number) {
  const hitEnd = m.last >= 0 ? hitFrom(m) : -1;
  if (m.part == 1) {
    // a serve: first on the server's own half
    if (e != hitEnd) {
      fault(m, m.last, W_SERVE);
      return;
    }
    m.part = 2;
    return;
  }
  if (m.part == 2) {
    if (e == hitEnd) {
      fault(m, m.last, W_SERVE);
      return;
    }
    if (m.netTouch) {
      // a let: the serve again
      m.events.push({ k: EV_LET, side: -1, who: m.last });
      m.phase = P_POINT;
      m.wait = 1.1;
      m.lost = -1;
      m.why = W_NONE;
      return;
    }
    m.part = 0;
    m.bounced = 1;
    return;
  }
  if (e == hitEnd) {
    // on the hitter's own half after the net turned it back, or never across
    fault(m, m.last, m.bounced > 0 ? W_TWICE : W_NET);
    return;
  }
  m.bounced += 1;
  if (m.bounced >= 2) {
    fault(m, m.turn, m.turn >= 0 && m.p[m.turn].st == S_RUN ? W_LATE : W_TWICE);
  }
}

/** The end the last hit came from. */
function hitFrom(m: PMatch): number {
  const q = m.p[m.last];
  if (m.mode == RUND && q.st == S_RUN) {
    return 1 - q.end;
  }
  return q.end;
}

function floorFault(m: PMatch) {
  if (m.part == 1 || m.part == 2) {
    fault(m, m.last, W_SERVE);
    return;
  }
  if (m.bounced == 0) {
    // never came down on the other half: long, wide, or the net's
    fault(m, m.last, Math.abs(m.ball.x) < 0.5 ? W_NET : W_LONG);
    return;
  }
  const t = m.turn;
  fault(m, t, t >= 0 && m.p[t].st == S_RUN ? W_LATE : W_MISS);
}

/** Whether `i` can reach the ball now. */
function inReach(m: PMatch, i: number): boolean {
  const q = m.p[i], b = m.ball, f = facing(q.end);
  if (q.st != S_PLAY || m.part != 0 || m.bounced < 1) {
    return false;
  }
  // coming towards us, at the end line or dropping below the racket's reach
  if (b.vx * f > 0) {
    return false;
  }
  const atEnd = -b.x * f >= MEET_X;
  const dropping = b.vh < 0 && b.h < TOP + 0.12 && -b.x * f > HALF_L * 0.5;
  if (!atEnd && !dropping) {
    return false;
  }
  return Math.abs(b.y - q.y) <= REACH && b.h > TOP - 0.3 && b.h < TOP + 1.1 && -b.x * f < SPOT_X + 0.5;
}

function tryHit(m: PMatch, pads: (Pad | null)[]) {
  const i = m.turn;
  if (i < 0 || !inReach(m, i)) {
    return;
  }
  const pad = i < pads.length ? pads[i] : null;
  if (pad == null && botMisses(m)) {
    // it lets this one go: it doesn't come back
    m.turn = -2 - i;
    m.p[i].react = 99;
    return;
  }
  hit(m, i, pad);
}

/** The computer is kind: now and then it misses, more in a long rally and against hard shots. */
function botMisses(m: PMatch): boolean {
  const vsPerson = m.last >= 0 && m.p[m.last].human;
  let p = vsPerson ? 0.05 : 0.09;
  p += Math.max(0, m.rally - 6) * (vsPerson ? 0.025 : 0.015);
  if (m.shot == EV_SKRUV) {
    p += 0.18;
  } else if (m.shot == EV_SMASH) {
    p += 0.42;
  } else if (m.shot == EV_SKAR) {
    p += 0.06;
  }
  // Pull the computer wide before changing direction. A stretched block is less reliable.
  const stretch = Math.abs(m.ball.y - m.p[m.turn].y);
  return rnd(m) < Math.min(0.75, p + Math.max(0, stretch - 0.28) * 0.45);
}

/** `i` hits the ball back. */
function hit(m: PMatch, i: number, pad: Pad | null) {
  const q = m.p[i], b = m.ball, f = facing(q.end);
  const spIn = b.sp;
  const high = b.h > TOP + 0.32;
  let kind = EV_HIT;
  let tx = 0, ty = 0, wide = 0;
  const next = nextAfterHit(m, i);
  if (pad != null) {
    const skruv = (pad.b & SKRUV) != 0, skar = (pad.b & SKAR) != 0;
    kind = skruv ? (high ? EV_SMASH : EV_SKRUV) : skar ? EV_SKAR : EV_HIT;
    // the swing aims: the hand's way across, and where on the racket the ball meets it
    ty = clamp(q.vy * 0.2 + (b.y - q.y) * 0.45, -HALF_W + 0.12, HALF_W - 0.12);
    // Two passive blocks used to converge to the centre forever. In a fast
    // exchange between people a square block carries down the line. Moving
    // the hand still steers it, and centring on the new line covers it.
    if (next >= 0 && m.p[next].human && kind == EV_HIT && m.rally >= 6 && Math.abs(q.vy) < 0.1 && Math.abs(q.y) < 0.1) {
      ty = (b.y < 0 ? -1 : 1) * (HALF_W - 0.08);
    }
    // up the screen is long, down is short
    const depth = clamp(0.78 - pad.my * 0.4, 0.32, 1.2);
    tx = f * depth;
  } else {
    // the computer: to a person, a few steps from them; to the computer, anywhere fair
    const n = next >= 0 ? m.p[next] : null;
    if (n != null && n.human) {
      // a few steps from them, more as the rally goes on, towards the side with room
      const away = 0.35 + rnd(m) * 0.45 + Math.min(0.3, m.rally * 0.03);
      const side = Math.abs(n.y) > 0.25 ? (n.y > 0 ? -1 : 1) : rnd(m) < 0.5 ? -1 : 1;
      ty = clamp(n.y + side * away, -HALF_W + 0.1, HALF_W - 0.1);
      tx = f * (0.55 + rnd(m) * 0.55);
      if (rnd(m) < 0.07 + Math.min(0.1, m.rally * 0.01)) {
        // now and then one into the far corner
        ty = side * (HALF_W - 0.08);
        tx = f * 1.15;
        wide = 1.2;
      }
      kind = high && rnd(m) < 0.2 ? EV_SMASH : rnd(m) < 0.08 ? EV_SKAR : EV_HIT;
    } else {
      ty = wobble(m) * (HALF_W - 0.15);
      tx = f * (0.45 + rnd(m) * 0.7);
      const r = rnd(m);
      kind = high && r < 0.35 ? EV_SMASH : r < 0.15 ? EV_SKRUV : r < 0.25 ? EV_SKAR : EV_HIT;
    }
  }
  let speed = kind == EV_SMASH ? 12.5 : kind == EV_SKRUV ? 9.5 : kind == EV_SKAR ? 4.6 : 6.2 + Math.min(1.2, m.rally * 0.08);
  if (pad == null && kind == EV_HIT) {
    speed += wide - 0.8;
  }
  const sp = kind == EV_SMASH ? 0.35 : kind == EV_SKRUV ? 1 : kind == EV_SKAR ? -1 : 0.2;
  let lift = 0;
  if (kind == EV_HIT && Math.abs(spIn) > 0.44) {
    // a plain return of a heavily spun ball pops up
    // A bounce retains only 55% of the spin, with further decay in flight.
    // The soft block sits up short on the table so the next player can attack.
    speed = 2.45;
    tx = f * 0.55;
  }
  if (pad != null) {
    // a hard shot can go wrong: wide, long, or into the net against backspin
    const base = kind == EV_SMASH ? 0.2 : kind == EV_SKRUV ? 0.16 : kind == EV_SKAR ? 0.06 : 0;
    const risk = base * (1 + 0.6 * Math.abs(b.y - q.y) / REACH);
    ty += wobble(m) * risk * 2.4;
    tx += (wobble(m) * risk * 3.2 + (kind == EV_SKRUV ? 0.15 : 0)) * f;
    if (kind == EV_SKRUV || kind == EV_SMASH) {
      lift = Math.min(0, spIn) * 0.9 * rnd(m);
    } else if (kind == EV_SKAR && spIn > 0.5) {
      lift = spIn * 0.9 * rnd(m);
    }
  }
  const from: PBall = { x: b.x, y: b.y, h: b.h, vx: 0, vy: 0, vh: 0, sp: 0 };
  const out = aim(from, tx, ty, speed, sp, kind == EV_SMASH);
  out.vh += lift;
  m.ball = out;
  m.shot = kind;
  m.rally += 1;
  m.last = i;
  m.part = 0;
  m.bounced = 0;
  q.swing = 1;
  m.events.push({ k: kind, side: q.end, who: i });
  if (m.mode == RUND && m.finalists.length == 0) {
    // off round the table to the back of the other end's queue
    q.end = 1 - q.end;
    q.q = m.qn;
    m.qn += 1;
    q.st = S_RUN;
    q.run = 0;
    queueUp(m);
  }
  m.turn = nextAfter(m, i);
  startTowards(m);
}

/** Who will hit after `i` (before `i` sets off round the table). */
function nextAfterHit(m: PMatch, i: number): number {
  if (m.mode == RUND && m.finalists.length == 0) {
    return frontOf(m, 1 - m.p[i].end);
  }
  return nextAfter(m, i);
}

/** `who` lost the point (`why`). */
function fault(m: PMatch, who0: number, why: number) {
  const who = who0 < -1 ? -2 - who0 : who0;
  m.phase = P_POINT;
  m.wait = 1.05;
  m.lost = who;
  m.why = why;
  m.turn = -1;
  m.events.push({ k: EV_POINT, side: who >= 0 ? m.p[who].end : -1, who });
  if (m.mode != RUND) {
    const side = who >= 0 ? sideOfSeat(who) : 0;
    m.score[1 - side] += 1;
    const a = m.score[0], c = m.score[1];
    if ((a >= POINTS || c >= POINTS) && (Math.abs(a - c) >= 2 || a >= CAP || c >= CAP)) {
      m.winner = a > c ? 0 : 1;
      over(m);
    }
    return;
  }
  if (m.finalists.length == 2) {
    const k = m.finalists[0] == who ? 1 : 0;
    m.score[k] += 1;
    if (m.score[k] >= FINAL_TO) {
      m.winner = m.finalists[k];
      for (const p of m.finalists) {
        if (p != m.winner) {
          m.p[p].lives = 0;
        }
      }
      over(m);
    }
    return;
  }
  if (who < 0) {
    return;
  }
  const q = m.p[who];
  q.lives -= 1;
  m.events.push({ k: q.lives > 0 ? EV_LIFE : EV_OUT, side: -1, who });
  // the next serve from the other end from where it was lost
  m.serveAt = 1 - q.end;
  if (q.lives <= 0) {
    q.st = S_OUT;
  }
  rebalance(m);
  if (alive(m) == 2) {
    startFinal(m);
  } else if (alive(m) <= 1) {
    for (let i = 0; i < m.p.length; i++) {
      if (m.p[i].st != S_OUT) {
        m.winner = i;
      }
    }
    over(m);
  }
}

/** Rundpingis, after a point: everybody still in stops running and is shared out over the two
 *  ends in the order they came, so neither end is ever empty. */
function rebalance(m: PMatch) {
  const order: number[] = [];
  for (let i = 0; i < m.p.length; i++) {
    if (m.p[i].st != S_OUT) {
      order.push(i);
    }
  }
  // in the order they came (by queue number), a plain insertion sort
  for (let a = 1; a < order.length; a++) {
    for (let b = a; b > 0 && m.p[order[b - 1]].q > m.p[order[b]].q; b--) {
      const t = order[b];
      order[b] = order[b - 1];
      order[b - 1] = t;
    }
  }
  for (let k = 0; k < order.length; k++) {
    const q = m.p[order[k]];
    q.end = (k + m.serveAt) % 2;
    q.st = S_QUEUE;
  }
  queueUp(m);
}

/** Rundpingis: the last two play a final, one at each end. */
function startFinal(m: PMatch) {
  const two: number[] = [];
  for (let i = 0; i < m.p.length; i++) {
    if (m.p[i].st != S_OUT) {
      two.push(i);
    }
  }
  m.finalists = two;
  m.score = [0, 0];
  m.p[two[0]].end = 0;
  m.p[two[1]].end = 1;
  for (const i of two) {
    m.p[i].st = S_PLAY;
    m.p[i].y = 0;
  }
  m.wait = 3;
  m.events.push({ k: EV_FINAL, side: -1, who: -1 });
}

function over(m: PMatch) {
  m.phase = P_OVER;
  m.turn = -1;
  m.events.push({ k: EV_OVER, side: m.mode == RUND ? -1 : m.winner, who: m.mode == RUND ? m.winner : -1 });
}

/** Each side's score for the engine: singel and dubbel the points; rundpingis 1 for the winner's
 *  seat's side… so the score is by seat there: lives left, the winner one more. */
export function pingisScore(m: PMatch): number[] {
  if (m.mode != RUND) {
    return [m.score[0], m.score[1]];
  }
  const out: number[] = [];
  for (let i = 0; i < m.p.length; i++) {
    out.push(m.p[i].lives + (m.winner == i ? 1 : 0));
  }
  return out;
}
