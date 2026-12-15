// What a page at a match does with the server's frames (docs/design/game-engine.md): everything but
// its own player is drawn a little behind, so that there are always two frames to draw between,
// and as little as the network's jitter lets it; its own player is moved ahead from the newest
// frame by the pads sent since, and eased where the server then says otherwise. Pure: time comes
// in, a picture goes out.
import { NO_PAD, type GameDef, type Pad, type Play } from './types.ts';

/** A frame as a page reads it. */
export type Frame = { tick: number; pads: { n: number; held: number }[]; state: number[]; told: { tick: number; k: number; side: number; who: number }[] };

/** A frame from the wire, or null when it can't be read. */
export function readFrame(text: string): Frame | null {
  const n = text.split(',').map(Number);
  if (n.length < 3 || n.some((v) => !Number.isFinite(v))) {
    return null;
  }
  const seats = n[1]!, at = 2 + seats * 2, len = n[at]!;
  if (!(seats >= 0 && seats <= 64 && len >= 0 && at + 1 + len <= n.length && (n.length - at - 1 - len) % 4 === 0)) {
    return null;
  }
  const f: Frame = { tick: n[0]!, pads: [], state: n.slice(at + 1, at + 1 + len), told: [] };
  for (let i = 0; i < seats; i++) {
    f.pads.push({ n: n[2 + i * 2]!, held: n[3 + i * 2]! });
  }
  for (let o = at + 1 + len; o < n.length; o += 4) {
    f.told.push({ tick: n[o]!, k: n[o + 1]!, side: n[o + 2]!, who: n[o + 3]! });
  }
  return f;
}


/** How a game's picture (what its drawing takes) is made and moved; things are numbered by the game. */
export interface View<F> {
  /** The picture of a state (Play.pack). */
  read(state: number[]): F;
  /** Between two pictures, `k` 0..1 from `a` to `b`. */
  mix(a: F, b: F, k: number): F;
  /** The picture `s` seconds later, everything going on as it goes. */
  on(f: F, s: number): F;
  /** The things `Play.lead` moves for a seat, as they are in this picture. */
  led(f: F, seat: number): number[];
  /** Puts `from`'s thing in `to`. */
  take(to: F, from: F, thing: number): void;
  /** Where a thing is, and moving it. */
  at(f: F, thing: number): { x: number; y: number };
  move(f: F, thing: number, dx: number, dy: number): void;
}

/** How far behind the newest frame the others are drawn (ms): at least and at most. */
export const BEHIND_MIN = 35, BEHIND_MAX = 120;
/** A late frame: things go on by their speed for at most this long (s). */
const CARRY = 0.25;
/** The own player is moved ahead at most this long (ms). */
const LEAD = 400;
/** Where the server says otherwise, the difference goes in about this time (ms); over JUMP metres at once. */
const EASE = 100, JUMP = 3;
/** The frames kept, and the pads. */
const FRAMES = 12, PADS = 120, LATES = 90;

type Kept<F> = { tick: number; t: number; at: number; f: F; raw: Frame };
type Sent = { n: number; at: number; pad: Pad };
type Shift = { x: number; y: number };

export class Follower<F> {
  /** How far behind the others are drawn now (ms), for a readout. */
  behind = 50;
  private frames: Kept<F>[] = [];
  private lates: number[] = [];
  private base = Infinity;
  private sent: Sent[] = [];
  private n = 0;
  private play: Play;
  private shift = new Map<number, Shift>();
  private shownT = -Infinity;
  private shownAt = 0;
  private last: F | null = null;
  private lastLed: number[] = [];
  private lastFrame: Kept<F> | null = null;

  private def: GameDef;
  private view: View<F>;

  constructor(def: GameDef, view: View<F>, opts: number[]) {
    this.def = def; this.view = view;
    this.play = def.make(opts, 1);
  }

  /** The newest frame there is. */
  get newest(): Frame | null { return this.frames.at(-1)?.raw ?? null; }

  /** The pad we hold from now: its number, for the server. */
  press(pad: Pad, now: number): number {
    this.n++;
    this.sent.push({ n: this.n, at: now, pad: { ...pad } });
    if (this.sent.length > PADS) this.sent.shift();
    return this.n;
  }

  /** The server counts our pads from the start again (we came back, or took another seat). */
  anew() { this.n = 0; this.sent = []; }

  /** A frame came. */
  take(raw: Frame, now: number) {
    const before = this.frames.at(-1);
    if (before && raw.tick < before.tick) return;
    const t = raw.tick * 1000 / this.def.hz, off = now - t;
    if (before && raw.tick === before.tick) {
      // the match stands still: its clock starts again when it goes on
      this.base = Infinity; this.lates = [];
      this.frames = [{ tick: raw.tick, t, at: now, f: this.view.read(raw.state), raw }];
      return;
    }
    if (off - this.base > 1000) { this.base = Infinity; this.lates = []; }
    // the quickest frames tell when a step is played; slowly forgotten, as the two clocks may differ
    this.base = Math.min(this.base + 0.05, off);
    this.lates.push(off - this.base);
    if (this.lates.length > LATES) this.lates.shift();
    const sorted = [...this.lates].sort((a, b) => a - b);
    const late = sorted[Math.floor((sorted.length - 1) * 0.95)] ?? 0;
    const want = Math.max(BEHIND_MIN, Math.min(BEHIND_MAX, late + 1000 / this.def.frames));
    this.behind += (want - this.behind) * (want > this.behind ? 0.2 : 0.02);
    this.frames.push({ tick: raw.tick, t, at: now, f: this.view.read(raw.state), raw });
    if (this.frames.length > FRAMES) this.frames.shift();
  }

  /** The state of a frame with our seat moved on to `now`. */
  private ahead(k: Kept<F>, seat: number, now: number): F {
    const mine = k.raw.pads[seat];
    if (!mine || !this.play.unpack(k.raw.state)) return k.f;
    const i = this.sent.findIndex((s) => s.n === mine.n);
    // when, by our clock, we had done what this frame has in it
    let t = i >= 0 ? this.sent[i]!.at + mine.held * 1000 / this.def.hz : this.sent.length && mine.n === 0 ? Math.min(now, this.sent[0]!.at) : now;
    t = Math.max(t, now - LEAD);
    let j = Math.max(0, i);
    const dt = 1000 / this.def.hz;
    while (t < now - 0.01) {
      const d = Math.min(dt, now - t);
      let taps = 0;
      while (j + 1 < this.sent.length && this.sent[j + 1]!.at <= t) { j++; taps |= this.sent[j]!.pad.b; }
      const p = this.sent[j]?.pad ?? NO_PAD;
      this.play.lead(seat, { mx: p.mx, my: p.my, b: p.b | taps }, d / 1000);
      t += d;
    }
    return this.view.read(this.play.pack());
  }

  /** What to draw now (null before the first frame); `seat`: ours, -1 for none. */
  shown(seat: number, now: number): F | null {
    const fr = this.frames, newest = fr.at(-1);
    if (!newest) return null;
    const v = this.view;
    // the others, between the two frames round then
    const then = Number.isFinite(this.base) ? Math.max(this.shownT, Math.min(now - this.base - this.behind, newest.t + CARRY * 1000)) : newest.t;
    this.shownT = Number.isFinite(this.base) ? then : -Infinity;
    let out: F;
    if (then >= newest.t) out = v.on(newest.f, (then - newest.t) / 1000);
    else {
      let i = fr.length - 1;
      while (i > 0 && fr[i - 1]!.t > then) i--;
      const b = fr[i]!, a = fr[Math.max(0, i - 1)]!;
      out = v.mix(a.f, b.f, b.t === a.t ? 1 : Math.max(0, Math.min(1, (then - a.t) / (b.t - a.t))));
    }
    // our own, ahead
    const led: number[] = [];
    if (seat >= 0) {
      const own = this.ahead(newest, seat, now);
      led.push(...v.led(own, seat));
      const old = this.lastFrame && this.lastFrame !== newest && this.last ? this.ahead(this.lastFrame, seat, now) : null;
      for (const i of led) {
        const p = v.at(own, i);
        if (this.lastLed.includes(i)) {
          if (old) { const q = v.at(old, i), s = this.shift.get(i) ?? { x: 0, y: 0 }; this.ease(i, s.x + q.x - p.x, s.y + q.y - p.y); }
        } else if (this.last) { const q = v.at(this.last, i); this.ease(i, q.x - p.x, q.y - p.y); }
        v.take(out, own, i);
      }
    }
    for (const i of this.lastLed) if (!led.includes(i) && this.last) { const q = v.at(this.last, i), p = v.at(out, i); this.ease(i, q.x - p.x, q.y - p.y); }
    const k = Math.exp(-Math.max(0, now - this.shownAt) / EASE);
    for (const [i, s] of this.shift) {
      s.x *= k; s.y *= k;
      if (Math.hypot(s.x, s.y) < 0.005) this.shift.delete(i);
      else v.move(out, i, s.x, s.y);
    }
    this.shownAt = now; this.last = out; this.lastLed = led; this.lastFrame = newest;
    return out;
  }

  private ease(i: number, x: number, y: number) {
    if (Math.hypot(x, y) > JUMP) this.shift.delete(i);
    else this.shift.set(i, { x, y });
  }
}
