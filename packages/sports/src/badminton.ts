// Singles. x runs down court, y across it. Time in seconds, distances in metres.
import { clamp, hyp } from '../../gamekit/src/num.ts';
import type { GameDef, Happening, Pad, Play } from '../../gamekit/src/types.ts';

export const POINTS = 7, LONG = 6.7, WIDE = 2.59, SHORT = 1.98, TAPE = 1.55;
export const SERVING = 0, PLAYING = 1, BREAK = 2, DONE = 3;
export const SERVICE = 0, CLEAR = 1, DROP = 2, SMASH = 3, SAVE = 4, POINT = 5, CLOSE = 6;
export function endDir(i: number): number { return i == 0 ? 1 : -1; }
type Runner = { x: number; y: number; swing: number; shot: number; button: number; buffer: number };
function runner(x: number): Runner {
  return { x, y: 0, swing: 0, shot: SERVICE, button: 0, buffer: 0 };
}

export class Badminton implements Play {
  phase: number = SERVING;
  time: number = 0;
  scores: number[] = [0, 0];
  server: number = 0;
  rally: number = 0;
  best: number = 0;
  p: Runner[] = [runner(-3.3), runner(3.3)];
  last: number = 0;
  x: number = -3;
  y: number = 0;
  h: number = 1;
  ox: number = -3;
  oy: number = 0;
  oh: number = 1;
  tx: number = 0;
  ty: number = 0;
  duration: number = 1;
  drag: number = 0;
  lift: number = 0;
  seed: number;
  reaction: number = 0;
  constructor(seed: number) {
    this.seed = Math.abs(seed) % 2147483647;
    this.ready();
  }

  random(): number {
    this.seed = (this.seed * 48271 + 1) % 2147483647;
    return this.seed / 2147483647;
  }

  ready() {
    this.phase = SERVING;
    this.time = 0;
    this.rally = 0;
    this.last = this.server;
    const d = endDir(this.server);
    const across = this.scores[this.server] % 2 == 0 ? 1 : -1;
    for (let i = 0; i < 2; i++) {
      const q = this.p[i];
      q.x = -endDir(i) * 3.3;
      q.y = endDir(i) * across * 1.1;
      q.swing = 0;
      q.buffer = 0;
    }
    this.x = -d * 3;
    this.y = d * across;
    this.h = 1;
  }

  lead(i: number, pad: Pad, dt: number) {
    if (this.phase != PLAYING) return;
    const q = this.p[i], d = endDir(i);
    const stride = dt * 6.35 / Math.max(1, hyp(pad.mx, pad.my));
    q.x = -d * clamp(-d * (q.x + stride * pad.mx), .38, LONG + .45);
    q.y = clamp(q.y + stride * pad.my, -3.1, 3.1);
  }

  bot(i: number, dt: number) {
    const q = this.p[i], d = endDir(i);
    const receive = i != this.last;
    if (receive && this.time < this.reaction) return;
    const dx = (receive ? this.tx : -d * 3.45) - q.x;
    const dy = (receive ? this.ty : 0) - q.y;
    const stride = Math.min(1, dt * 4.2 / Math.max(.01, hyp(dx, dy)));
    q.x += dx * stride;
    q.y += dy * stride;
  }

  strike(i: number, shot: number, aim: number, out: Happening[]) {
    const q = this.p[i], d = endDir(i);
    this.last = i;
    this.rally++;
    this.best = Math.max(this.best, this.rally);
    this.phase = PLAYING;
    this.time = 0;
    this.ox = this.x;
    this.oy = this.y;
    this.oh = this.h;
    const soft = shot == DROP, hard = shot == SMASH;
    this.tx = d * (soft ? 1.12 : hard ? 4.55 : shot == SAVE ? 4.1 : 6.12);
    this.ty = shot == SERVICE ? -this.y * 1.55 : clamp(aim, -1, 1) * 2.26;
    const distance = Math.abs(this.tx - this.x);
    this.duration = hard ? .34 + distance * .029 : soft ? .61 + distance * .052 : shot == SAVE ? 1.22 : 1.65;
    this.drag = hard ? 1.5 : soft ? 2 : 3.4;
    // Invert the horizontal curve at the tape. Even a low, late scoop must clear it.
    const fraction = Math.abs(this.x) / distance;
    const u = fraction / (1 + this.drag * (1 - fraction));
    const minimum = ((TAPE + .09) / (1 - u) - this.h) / u;
    this.lift = Math.max(minimum, hard ? 0 : soft ? 2.3 : shot == SAVE ? 8 : 13.5);
    this.reaction = .17 + this.random() * .28;
    if (this.rally >= 3 && this.random() < Math.min(.38, this.rally * .042)) this.reaction += 1.03;
    q.swing = .32;
    q.shot = shot;
    q.buffer = 0;
    out.push({ k: shot, side: i, who: i });
  }

  // Rational distance gives a fast start and a steep descent without a trajectory search.
  flight(t: number) {
    const u = Math.min(1, t / this.duration);
    const f = u * (1 + this.drag) / (1 + this.drag * u);
    this.x = this.ox + (this.tx - this.ox) * f;
    this.y = this.oy + (this.ty - this.oy) * f;
    this.h = (1 - u) * (this.oh + this.lift * u);
  }

  step(pads: (Pad | null)[], dt: number): Happening[] {
    const out: Happening[] = [];
    if (this.phase == DONE) return out;
    this.time += dt;
    if (this.phase == BREAK) {
      if (this.time >= .85) this.ready();
      return out;
    }
    if (this.phase == SERVING) {
      const serve = pads[this.server];
      if (this.time >= 1.05 || (this.time > .24 && serve != null && serve.b != 0)) this.strike(this.server, SERVICE, 0, out);
      return out;
    }
    for (let j = 0; j < 2; j++) {
      const q = this.p[j], pad = pads[j];
      q.swing = Math.max(0, q.swing - dt);
      q.buffer = Math.max(0, q.buffer - dt);
      if (pad == null) {
        this.bot(j, dt);
      } else {
        this.lead(j, pad, dt);
        if (pad.b != 0) {
          q.button = pad.b;
          q.buffer = .26;
        }
      }
    }
    this.flight(this.time);
    const i = 1 - this.last, p = this.p[i], other = this.p[this.last], input = pads[i];
    const gap = hyp(p.x - this.x, p.y - this.y);
    const high = this.h > 2.05 && gap < 1.28;
    // Wait for the shuttle to descend. A late reach can only lift it.
    if (this.x * endDir(i) < -.32 && this.h > .09 && this.h < 3.15 &&
        this.time * 2 > this.duration) {
      const reach = input == null ? 1.22 : 1.62;
      if (gap <= reach && (high || this.h < 2.05)) {
        const late = gap > 1.4 || this.h < .63;
        const aim = input != null && Math.abs(input.my) > .2 ? input.my : other.y > 0 ? -.92 : .92;
        let button = p.buffer > 0 ? p.button : 0;
        if (input == null) {
          const chance = this.random();
          const coach = this.scores[i] > this.scores[1 - i];
          button = coach && chance < .68 ? 0 : Math.abs(other.x) > 4.3 || chance < .27 ? 2 : chance < .53 ? 1 : 0;
        }
        const shot = late ? SAVE : button >= 2 ? DROP : high && button == 1 ? SMASH : CLEAR;
        this.strike(i, shot, aim, out);
      }
    }
    if (this.time >= this.duration) {
      this.server = this.last;
      this.scores[this.server]++;
      this.phase = this.scores[this.server] >= POINTS ? DONE : BREAK;
      this.time = 0;
      out.push({ k: gap < 2 ? CLOSE : POINT, side: this.server, who: i });
    }
    return out;
  }

  score(): number[] { return this.scores; }
  over(): boolean { return this.phase == DONE; }

  pack(): number[] {
    const n: number[] = [this.phase, this.time, this.scores[0], this.scores[1], this.server, this.rally, this.best,
      this.last, this.x, this.y, this.h, this.ox, this.oy, this.oh, this.tx, this.ty,
      this.duration, this.drag, this.lift, this.seed, this.reaction];
    for (const q of this.p) {
      n.push(q.x);
      n.push(q.y);
      n.push(q.swing);
      n.push(q.shot);
      n.push(q.button);
      n.push(q.buffer);
    }
    return n;
  }

  unpack(n: number[]): boolean {
    if (n.length != 33 || n[16] <= 0) return false;
    for (const v of n) {
      if (!(v >= -1e10 && v <= 1e10)) return false;
    }
    if ((n[4] != 0 && n[4] != 1) || (n[7] != 0 && n[7] != 1)) return false;
    this.phase = n[0]; this.time = n[1]; this.scores = [n[2], n[3]]; this.server = n[4];
    this.rally = n[5]; this.best = n[6]; this.last = n[7];
    this.x = n[8]; this.y = n[9]; this.h = n[10]; this.ox = n[11]; this.oy = n[12]; this.oh = n[13];
    this.tx = n[14]; this.ty = n[15]; this.duration = n[16]; this.drag = n[17]; this.lift = n[18];
    this.seed = n[19]; this.reaction = n[20];
    for (let i = 0; i < 2; i++) {
      const o = 21 + i * 6;
      this.p[i] = { x: n[o], y: n[o+1], swing: n[o+2], shot: n[o+3], button: n[o+4], buffer: n[o+5] };
    }
    return true;
  }
}

export const BADMINTON: GameDef = {
  kind: 'badminton', seats: 2, sides: 2, hz: 60, frames: 30, longest: 1200000,
  make: (opts: number[], seed: number) => new Badminton(seed),
};
