// What a client knows about the cars near it: the newest segment of each, and where that puts
// the car at any moment (docs/design/traffic.md "Client"). Pure and allocation-free per call, so
// the drawing and the colliders can ask every frame and every physics tick.
import type { Graph } from './graph.ts';
import { townPaths } from './townCars.ts';
import { type CarSeg, type Cursor, type Travel, type XZ, travel, walk, pointAlong, carLength, pick } from './motion.ts';

/** Corrections smaller than this (m) are blended in over BLEND_MS; bigger ones snap. */
export const BLEND_MAX = 3;
export const BLEND_MS = 300;
/** Half the wheelbase-ish distance used to aim the car along its path (m). */
const AXLE = 1.3;

/** Light bits from CarView.signals. */
export const BRAKE = 1;
export const LEFT = 2;
export const RIGHT = 4;
/** Indicators go on this far (m) before a turn. */
export const INDICATE_AHEAD = 35;

type ViewCar = {
  seg: CarSeg;
  cur: Cursor;
  d: number;         // distance from the segment's start at the cursor
  ex: number; ez: number; eAt: number; // correction still being blended out
};

export type CarPose = { x: number; z: number; yaw: number; v: number; kind: number; len: number };

export class CarView {
  g: Graph;
  /** where the town's own cars drive (townCars.ts) */
  private town: boolean[];
  cars: Map<number, ViewCar> = new Map<number, ViewCar>();
  private tr: Travel = { d: 0, v: 0 };
  private a: XZ = { x: 0, z: 0 };
  private b: XZ = { x: 0, z: 0 };
  private tmp: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };

  constructor(g: Graph) {
    this.g = g;
    this.town = townPaths(g.paths);
  }

  /** New segments (a car's newer one replaces its older one) and cars to forget; `now` server ms. */
  apply(list: CarSeg[], gone: number[], now: number) {
    for (const id of gone) this.cars.delete(id);
    for (const s of list) {
      if (s.lane < 0 || s.lane >= this.g.paths.length) continue;
      const old = this.cars.get(s.id);
      if (old !== undefined && old.seg.t > s.t) continue;
      let ex = 0, ez = 0;
      if (old !== undefined && this.pose(s.id, now, this.tmp)) {
        ex = this.tmp.x; ez = this.tmp.z;
      }
      const car: ViewCar = { seg: s, cur: { lane: s.lane, step: s.step, s: s.s, prev: -1, ended: false }, d: 0, ex: 0, ez: 0, eAt: now };
      this.cars.set(s.id, car);
      if (old !== undefined && this.pose(s.id, now, this.tmp)) {
        const dx = ex - this.tmp.x, dz = ez - this.tmp.z;
        if (dx * dx + dz * dz < BLEND_MAX * BLEND_MAX) { car.ex = dx; car.ez = dz; car.eAt = now; }
      }
    }
  }

  /** Where car `id` is at server time `t` (ms), without the blending: what the server has. */
  exact(id: number, t: number, out: CarPose): boolean {
    const c = this.cars.get(id);
    if (c === undefined || !Number.isFinite(t)) return false;
    const s = c.seg;
    travel(s.v, s.a, s.vt, (t - s.t) / 1000, this.tr);
    if (this.tr.d < c.d) { // earlier than last asked: start again from the segment
      c.cur.lane = s.lane; c.cur.step = s.step; c.cur.s = s.s; c.cur.ended = false; c.d = 0;
    }
    walk(this.g, s.id, c.cur, this.tr.d - c.d, this.town);
    c.d = this.tr.d;
    pointAlong(this.g, s.id, c.cur, AXLE, this.a, this.town);
    pointAlong(this.g, s.id, c.cur, -AXLE, this.b, this.town);
    out.x = (this.a.x + this.b.x) / 2;
    out.z = (this.a.z + this.b.z) / 2;
    // yaw 0 faces -z (north), like the players
    out.yaw = Math.atan2(-(this.a.x - this.b.x), -(this.a.z - this.b.z));
    out.v = this.tr.v;
    out.kind = s.kind;
    out.len = carLength(s.kind);
    return true;
  }

  /** Where to show car `id` at server time `t`: the exact pose plus what is left of a correction. */
  pose(id: number, t: number, out: CarPose): boolean {
    if (!this.exact(id, t, out)) return false;
    const c = this.cars.get(id)!;
    if (c.ex != 0 || c.ez != 0) {
      const k = 1 - (t - c.eAt) / BLEND_MS;
      if (k <= 0) { c.ex = 0; c.ez = 0; }
      else if (k < 1) { out.x += c.ex * k; out.z += c.ez * k; }
      else { out.x += c.ex; out.z += c.ez; }
    }
    return true;
  }

  /**
   * Car `id`'s lights as of its last `exact`/`pose` call: BRAKE while it slows down or stands,
   * LEFT or RIGHT from INDICATE_AHEAD metres before a turn until it has turned. From the segment
   * and the route alone, so every client shows the same.
   */
  signals(id: number, v: number): number {
    const c = this.cars.get(id);
    if (c === undefined) return 0;
    const P = this.g.paths, s = c.seg;
    let out = 0;
    if (v < 0.1 || (s.a < 0 && v > s.vt + 0.01)) out |= BRAKE;
    let turn = 0;
    const here = P[c.cur.lane];
    if (here.conn) turn = here.turn;
    else if (here.len - c.cur.s < INDICATE_AHEAD && !c.cur.ended) {
      const nx = pick(this.g, c.cur.lane, s.id, c.cur.step, this.town);
      if (nx >= 0) turn = P[nx].turn;
    }
    if (turn < 0) out |= LEFT;
    else if (turn > 0) out |= RIGHT;
    return out;
  }

  clear() { this.cars.clear(); }
}
