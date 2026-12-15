// A match being played (docs/design/game-engine.md), whichever game it is: its seats, their pads,
// its steps and its frames. Pure, and compiled by the Velt server (server/src/matches.velt), which
// keeps the time and the sockets. Who sits where is the lobby's (server/src/boardgames.velt): it
// says so with `sit`. Somebody who drops out is not `here`: the computer plays until they are.
import { type GameDef, type Pad, type Play } from './types.ts';

/** A seat: the player (0: nobody), whether they are here to play it, their newest pad with its
 *  number, for how many steps it has been held, and the buttons pressed since the last step. */
export type TableSeat = { who: number; here: boolean; pad: Pad; n: number; held: number; taps: number };

/** A happening with the step it happened in. */
type Told = { tick: number; k: number; side: number; who: number };

/** For how many steps a happening goes along in the frames: a page that misses one still hears. */
const TOLD_STEPS = 30;
/** Pads' numbers stay below this. */
const PAD_MOST = 1e9;

export class Table {
  def: GameDef;
  play: Play;
  seats: TableSeat[] = [];
  /** Steps played. */
  tick: number = 0;
  /** Waits for the start (the countdown). */
  waiting: boolean = false;
  private told: Told[] = [];

  constructor(def: GameDef, opts: number[], seed: number) {
    this.def = def;
    this.play = def.make(opts, seed);
    for (let i = 0; i < def.seats; i++) {
      this.seats.push({ who: 0, here: false, pad: { mx: 0, my: 0, b: 0 }, n: 0, held: 0, taps: 0 });
    }
  }

  /** Seat `i` is `who`'s (0: nobody's), and they are here or not. Somebody else there, or one who
   *  comes back, starts with nothing held. */
  sit(i: number, who: number, here: boolean) {
    const s = this.seats[i];
    if (s.who != who || s.here != here) {
      s.pad = { mx: 0, my: 0, b: 0 };
      s.n = 0;
      s.held = 0;
      s.taps = 0;
    }
    s.who = who;
    s.here = here && who != 0;
  }

  /** The seat `who` sits on, or -1. */
  seatOf(who: number): number {
    for (let i = 0; i < this.seats.length; i++) {
      if (this.seats[i].who == who && who != 0) {
        return i;
      }
    }
    return -1;
  }

  /** Seat `i`'s pad number `n`, as it came from a page: refused (false) when it isn't a pad, isn't
   *  newer than the last, or nobody is there. */
  pad(i: number, n: number, mx: number, my: number, b: number): boolean {
    if (!(i >= 0 && i < this.seats.length && Math.floor(i) == i)) {
      return false;
    }
    const s = this.seats[i];
    if (!s.here || !(Math.floor(n) == n && n > s.n && n < PAD_MOST)) {
      return false;
    }
    if (!(mx >= -1 && mx <= 1 && my >= -1 && my <= 1 && Math.floor(b) == b && b >= 0 && b < 64)) {
      return false;
    }
    s.taps = s.taps | b;
    s.pad = { mx, my, b };
    s.n = n;
    s.held = 0;
    return true;
  }

  /** Whether anybody is here. */
  anybody(): boolean {
    for (const s of this.seats) {
      if (s.here) {
        return true;
      }
    }
    return false;
  }

  /** Whether the match goes on now: it stands still while nobody is here. */
  running(): boolean {
    return !this.waiting && !this.play.over() && this.anybody();
  }

  /** One step. A button pressed and let go since the last one counts as held in this one. */
  step() {
    if (!this.running()) {
      return;
    }
    const pads: (Pad | null)[] = [];
    for (const s of this.seats) {
      if (s.here) {
        pads.push({ mx: s.pad.mx, my: s.pad.my, b: s.pad.b | s.taps });
        s.taps = 0;
        s.held += 1;
      } else {
        pads.push(null);
      }
    }
    const list = this.play.step(pads, 1 / this.def.hz);
    this.tick += 1;
    if (this.told.length > 0 && this.told[0].tick <= this.tick - TOLD_STEPS) {
      this.told = this.told.filter((t) => t.tick > this.tick - TOLD_STEPS);
    }
    for (const h of list) {
      this.told.push({ tick: this.tick, k: h.k, side: h.side, who: h.who });
    }
  }

  /** What every page at the match is sent: the step, each seat's last pad and for how long it has
   *  been held, the state, and what happened lately. */
  frame(): string {
    const out: number[] = [this.tick, this.seats.length];
    for (const s of this.seats) {
      out.push(s.n);
      out.push(s.held);
    }
    const state = this.play.pack();
    out.push(state.length);
    for (const v of state) {
      out.push(v);
    }
    for (const t of this.told) {
      out.push(t.tick);
      out.push(t.k);
      out.push(t.side);
      out.push(t.who);
    }
    return out.join(',');
  }
}

/** A whole number from `lo` to `hi`. */
function whole(v: number, lo: number, hi: number): boolean {
  return Math.floor(v) == v && v >= lo && v <= hi;
}

/** A pad on the wire, the stick to a hundredth; and read back (null: not a pad). */
export function padText(p: Pad): string {
  return `${Math.round(p.mx * 100)},${Math.round(p.my * 100)},${p.b}`;
}
export function readPad(text: string): Pad | null {
  if (text.length > 16) {
    return null;
  }
  const part = text.split(',');
  if (part.length != 3) {
    return null;
  }
  const mx = Number(part[0]), my = Number(part[1]), b = Number(part[2]);
  if (!(whole(mx, -100, 100) && whole(my, -100, 100) && whole(b, 0, 63))) {
    return null;
  }
  return { mx: mx / 100, my: my / 100, b };
}
