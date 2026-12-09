// The traffic simulation the game server runs (docs/design/traffic.md). Plain TypeScript that
// Velt compiles into the server; node tests run it too.
//
// Each car's state *is* its current motion segment (motion.ts): its position at any time is the
// segment evaluated at that time, on the server and on every client alike. Each tick the driver
// model looks ahead along the car's route (speed limits, curves, the car in front, junctions, the
// end of the trip) and issues a new segment only when the current one no longer fits. Clients
// hear a car's segment when it changes or when the car comes into their area.
//
// Cars exist only on active tiles (within ACTIVE tiles of a player) and appear where nobody can
// see them appear.
import { type Graph, tileKey, keyTx, keyTy, len2 } from './graph.ts';
import { type CarSeg, type Cursor, type Travel, type XZ, travel, pick, walk, pointOn, carLength, MODELS, COLOURS } from './motion.ts';

/** A player (or later a player's car), as the simulation sees it. */
export type Spot = { id: number; x: number; z: number };
/** What one client should be sent this tick: changed or new segments, and cars it can drop. */
export type CarBatch = { client: number; list: CarSeg[]; gone: number[] };

/** Tiles within this many tiles of a player have traffic; clients see INTEREST tiles around them. */
export const ACTIVE = 2;
export const INTEREST = 1;
/** Cars per kilometre of lane (stage 1: the same everywhere, at all hours). */
export const DENSITY = 3;
export const MAX_CARS = 400;
/** New cars appear at least this far from every player (m), or this far at a road's dead end. */
export const SPAWN_HIDDEN = 120;
export const SOURCE_HIDDEN = 50;
const SPAWNS_PER_TICK = 4;

export const ACCEL = 2.0;        // m/s², pulling away
export const EASE = 1.2;         // m/s², slowing down for a lower limit ahead
export const BRAKE_START = 1.8;  // m/s²: brake once a constraint needs this much
export const BRAKE_PLAN = 2.0;   // m/s²: the braking a driver plans with when choosing a speed
export const MAX_BRAKE = 8;      // m/s², emergency
export const GAP = 2.0;          // m bumper to bumper when stopped
export const TIME_GAP = 1.2;     // s behind the car in front
const LEADER_BRAKE = 4;          // m/s² a driver assumes the car in front could brake at

type Car = {
  id: number; kind: number; len: number;
  seg: CarSeg;
  cur: Cursor;     // where it was at the last tick
  segD: number;    // metres travelled since the segment's start, at the last tick
  v: number;
  x: number; z: number; tile: number;
  holds: number[];     // junction connectors it has reserved ...
  holdSteps: number[]; // ... and the route step at which it drives each
  ver: number;
};

type Plan = { req: number; reqV: number; cap: number };

function q(v: number): number { return Math.round(v * 1000) / 1000; }

function tileDist(a: number, b: number): number {
  return Math.max(Math.abs(keyTx(a) - keyTx(b)), Math.abs(keyTy(a) - keyTy(b)));
}

function held(c: Car, conn: number, step: number): boolean {
  for (let i = 0; i < c.holds.length; i++) if (c.holds[i] == conn && c.holdSteps[i] == step) return true;
  return false;
}

/** Adds a "be at speed V or less within D metres" constraint for a car going v. */
function need(p: Plan, v: number, D: number, V: number) {
  if (v > V) {
    let r = (v * v - V * V) / (2 * Math.max(D, 0.1));
    if (D < 1 && r < BRAKE_START) r = BRAKE_START; // at the line: stop even when slow
    if (r > p.req) { p.req = r; p.reqV = V; }
  }
  const allow = Math.sqrt(V * V + 2 * BRAKE_PLAN * Math.max(D, 0));
  if (allow < p.cap) p.cap = allow;
}

export class Traffic {
  g: Graph;
  cars: Map<number, Car> = new Map<number, Car>();
  private known: Map<number, Map<number, number>> = new Map<number, Map<number, number>>();
  private nextId: number = 1;
  private rng: number = 12345;
  private laneCars: Map<number, Car[]> = new Map<number, Car[]>();
  private holdCount: Map<number, number> = new Map<number, number>();
  private tr: Travel = { d: 0, v: 0 };
  private pt: XZ = { x: 0, z: 0 };
  private plan: Plan = { req: 0, reqV: 0, cap: 0 };
  /** segments issued since the start (for measurements) */
  issued: number = 0;

  constructor(g: Graph, seed: number = 12345) {
    this.g = g;
    this.rng = 1 + (Math.abs(Math.floor(seed)) % 2147483646);
  }

  private random(): number {
    this.rng = (this.rng * 48271) % 2147483647;
    return this.rng / 2147483647;
  }

  /** Moves the traffic to server time `now` (ms) with these players in town. */
  step(now: number, players: Spot[]) {
    const t = Math.floor(now);
    const active: Set<number> = new Set<number>();
    for (const p of players) {
      const k = tileKey(p.x, p.z);
      for (let dx = -ACTIVE; dx <= ACTIVE; dx++) {
        for (let dy = -ACTIVE; dy <= ACTIVE; dy++) active.add(k + dx * 128 + dy);
      }
    }
    // where every car is now; drop cars at the end of their trip or off the active tiles
    const P = this.g.paths;
    const drop: number[] = [];
    for (const c of this.cars.values()) {
      travel(c.seg.v, c.seg.a, c.seg.vt, (t - c.seg.t) / 1000, this.tr);
      walk(this.g, c.id, c.cur, this.tr.d - c.segD);
      c.segD = this.tr.d;
      c.v = this.tr.v;
      pointOn(this.g, c.cur.lane, c.cur.s, this.pt);
      c.x = this.pt.x; c.z = this.pt.z;
      c.tile = tileKey(c.x, c.z);
      if (c.cur.ended || !active.has(c.tile)) drop.push(c.id);
    }
    for (const id of drop) this.cars.delete(id);

    // who is on which path (sorted along it) and which junction connectors are reserved
    this.laneCars.clear();
    this.holdCount.clear();
    for (const c of this.cars.values()) {
      for (let i = c.holds.length - 1; i >= 0; i--) {
        // released once the car has driven through and its back is out of the junction
        const st = c.holdSteps[i];
        const past = c.cur.step > st + 1 || (c.cur.step == st + 1 && c.cur.s > c.len / 2 + 0.5);
        if (past) { c.holds.splice(i, 1); c.holdSteps.splice(i, 1); }
        else this.holdCount.set(c.holds[i], (this.holdCount.get(c.holds[i]) ?? 0) + 1);
      }
      const list = this.laneCars.get(c.cur.lane);
      if (list === undefined) this.laneCars.set(c.cur.lane, [c]); else list.push(c);
    }
    for (const list of this.laneCars.values()) list.sort((a, b) => (a.cur.s != b.cur.s ? a.cur.s - b.cur.s : a.id - b.id));

    for (const c of this.cars.values()) this.decide(c, t);
    this.spawn(t, players, active);
  }

  private canReserve(conn: number, c: Car): boolean {
    const P = this.g.paths;
    for (const k of P[conn].conflicts) {
      if ((this.holdCount.get(k) ?? 0) > 0) return false;
      const on = this.laneCars.get(k);
      if (on !== undefined && on.length > 0) return false;
    }
    // don't enter the junction without room to leave it
    const out = this.laneCars.get(P[conn].next[0]);
    if (out !== undefined && out.length > 0) {
      const f = out[0];
      if (f.cur.s - f.len / 2 < c.len + 1.5 && f.v < 3) return false;
    }
    return true;
  }

  private decide(c: Car, t: number) {
    const g = this.g, P = g.paths;
    const v = c.v;
    const half = c.len / 2;
    const p = this.plan;
    p.req = 0; p.reqV = 0; p.cap = P[c.cur.lane].speed;
    // the car in front: on this path, or the first one on the paths ahead
    let leader: Car | null = null;
    let gap = 0;
    const here = this.laneCars.get(c.cur.lane);
    if (here !== undefined) {
      const i = here.indexOf(c);
      if (i >= 0 && i + 1 < here.length) {
        leader = here[i + 1];
        gap = leader.cur.s - c.cur.s - half - leader.len / 2;
      }
    }
    let lane = c.cur.lane, step = c.cur.step;
    let d = P[lane].len - c.cur.s;
    const horizon = 30 + (v * v) / (2 * BRAKE_PLAN);
    while (d < horizon) {
      const nx = pick(g, lane, c.id, step);
      if (nx < 0) { need(p, v, d - half, 3); break; } // the trip ends here: roll in slowly
      const np = P[nx];
      if (np.conn && np.conflicts.length > 0 && !held(c, nx, step + 1)) {
        const stop = d - half - 0.5;
        if (stop <= (v * v) / (2 * BRAKE_PLAN) + 6 && this.canReserve(nx, c)) {
          c.holds.push(nx);
          c.holdSteps.push(step + 1);
          this.holdCount.set(nx, (this.holdCount.get(nx) ?? 0) + 1);
        } else {
          need(p, v, stop, 0);
          break;
        }
      }
      need(p, v, d - half, np.speed);
      if (leader === null) {
        const there = this.laneCars.get(nx);
        if (there !== undefined && there.length > 0 && there[0] !== c) {
          leader = there[0];
          gap = d + leader.cur.s - half - leader.len / 2;
        }
      }
      d += np.len;
      lane = nx;
      step++;
    }
    if (leader !== null) {
      const ls = leader.seg, vl = leader.v;
      const braking = ls.a < 0 && vl > ls.vt + 1e-6;
      if (braking) {
        // it is slowing to ls.vt: be at that speed a time gap behind the point where it gets there
        const dl = (vl * vl - ls.vt * ls.vt) / (2 * -ls.a);
        if (v > ls.vt + 0.3) need(p, v, Math.max(gap + dl - GAP - TIME_GAP * ls.vt, 0.5 * (gap - GAP)), ls.vt);
      } else {
        if (v > vl + 0.3) need(p, v, Math.max(gap - GAP - TIME_GAP * vl, 0.5 * (gap - GAP)), vl);
      }
      // and could still stop behind it if it braked hard
      const D = gap - GAP + (vl * vl) / (2 * LEADER_BRAKE);
      const r = (v * v) / (2 * Math.max(D, 0.1));
      if (r > 3.5 && r > p.req) { p.req = r; p.reqV = 0; }
      const vlt = ls.a > 0 && vl < ls.vt - 1e-6 ? ls.vt : vl; // the speed it is heading for
      const timeGap = Math.max(0, (gap - GAP) / TIME_GAP);
      if (timeGap < p.cap) p.cap = Math.max(timeGap, Math.min(vlt, p.cap));
    }

    let a = 0, vt = v;
    if (p.req >= BRAKE_START) {
      a = -Math.min(MAX_BRAKE, p.req);
      vt = p.reqV;
    } else if (v < p.cap - Math.max(1.0, 0.15 * p.cap)) {
      if (v < 0.1 && p.cap < 1.5) { a = 0; vt = 0; } // nearly there: stay put rather than creep
      else { a = ACCEL; vt = p.cap; }
    } else if (v > p.cap + 0.5) {
      a = -EASE;
      vt = p.cap;
    }
    if (leader !== null && gap < 0.3 && v > leader.v) {
      this.issue(c, t, Math.min(v, leader.v), 0, Math.min(v, leader.v)); // emergency: match it now
      return;
    }
    // keep the current segment unless the new one differs enough (fewer messages)
    const s = c.seg;
    const reached = s.a == 0 || (s.a > 0 ? v >= s.vt - 1e-6 : v <= s.vt + 1e-6);
    const curA = reached ? 0 : s.a, curVt = reached ? v : s.vt;
    if (a == 0 && curA == 0) return;
    if (a != 0 && curA != 0 && (a > 0) == (curA > 0) && Math.abs(a - curA) < 0.6 && Math.abs(vt - curVt) < 1.0) return;
    if (a == 0 && curA > 0 && v <= p.cap + 0.5) return; // still pulling away towards a target it may keep
    this.issue(c, t, v, a, vt);
  }

  private issue(c: Car, t: number, v: number, a: number, vt: number) {
    const seg: CarSeg = { id: c.id, t, lane: c.cur.lane, step: c.cur.step, s: q(c.cur.s), v: q(Math.max(0, v)), a: q(a), vt: q(Math.max(0, vt)), kind: c.kind };
    c.seg = seg;
    c.segD = 0;
    c.cur.s = seg.s;
    c.v = seg.v;
    c.ver++;
    this.issued++;
  }

  private spawn(t: number, players: Spot[], active: Set<number>) {
    if (players.length == 0) return;
    const count: Map<number, number> = new Map<number, number>();
    for (const c of this.cars.values()) count.set(c.tile, (count.get(c.tile) ?? 0) + 1);
    const P = this.g.paths;
    let made = 0;
    for (const key of active) {
      if (made >= SPAWNS_PER_TICK || this.cars.size >= MAX_CARS) return;
      const target = Math.round(((this.g.tileLength.get(key) ?? 0) / 1000) * DENSITY);
      if ((count.get(key) ?? 0) >= target) continue;
      const lanes = this.g.tileLanes.get(key);
      if (lanes === undefined) continue;
      const lane = lanes[Math.floor(this.random() * lanes.length) % lanes.length];
      const path = P[lane];
      if (path.len < 12) continue;
      const source = this.g.nodeDeg[path.start] == 1;
      const s = source ? 3 : 5 + this.random() * (path.len - 10);
      pointOn(this.g, lane, s, this.pt);
      const hidden = source ? SOURCE_HIDDEN : SPAWN_HIDDEN;
      let seen = false;
      for (const p of players) if (len2(p.x - this.pt.x, p.z - this.pt.z) < hidden) seen = true;
      if (seen) continue;
      const others = this.laneCars.get(lane);
      let free = true;
      if (others !== undefined) for (const o of others) if (Math.abs(o.cur.s - s) < 20) free = false;
      if (!free) continue;
      const id = this.nextId;
      this.nextId = this.nextId >= 16777215 ? 1 : this.nextId + 1;
      if (this.cars.has(id)) continue;
      const kind = Math.floor(this.random() * MODELS) * 16 + Math.floor(this.random() * COLOURS);
      // slow enough to stop before the end of the lane (a junction it has not reserved yet)
      const v = source ? 0 : q(Math.min(path.speed * 0.9, Math.sqrt(2 * 3 * Math.max(0, path.len - s - 8))));
      const seg: CarSeg = { id, t, lane, step: 0, s: q(s), v, a: source ? ACCEL : 0, vt: source ? q(Math.min(path.speed, 8)) : v, kind };
      const car: Car = {
        id, kind, len: carLength(kind), seg,
        cur: { lane, step: 0, s: seg.s, prev: -1, ended: false }, segD: 0, v,
        x: this.pt.x, z: this.pt.z, tile: tileKey(this.pt.x, this.pt.z), holds: [], holdSteps: [], ver: 1,
      };
      this.cars.set(id, car);
      count.set(key, (count.get(key) ?? 0) + 1);
      made++;
      this.issued++;
    }
  }

  /** Per client: segments it hasn't heard (new or changed cars in its area) and cars it can drop. */
  batches(clients: Spot[]): CarBatch[] {
    const out: CarBatch[] = [];
    for (const cl of clients) {
      let known = this.known.get(cl.id);
      if (known === undefined) {
        known = new Map<number, number>();
        this.known.set(cl.id, known);
      }
      const k = tileKey(cl.x, cl.z);
      const list: CarSeg[] = [];
      const gone: number[] = [];
      for (const c of this.cars.values()) {
        if (tileDist(c.tile, k) > INTEREST) continue;
        if (known.get(c.id) !== c.ver) {
          list.push(c.seg);
          known.set(c.id, c.ver);
        }
      }
      for (const [id, _ver] of known) {
        const c = this.cars.get(id);
        if (c === undefined || tileDist(c.tile, k) > INTEREST) gone.push(id);
      }
      for (const id of gone) known.delete(id);
      if (list.length > 0 || gone.length > 0) out.push({ client: cl.id, list, gone });
    }
    return out;
  }

  /** A client left: forget what it knew. */
  forget(client: number) {
    this.known.delete(client);
  }
}
