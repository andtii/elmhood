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
import { type Graph, type Path, tileKey, keyTx, keyTy, len2, densityOf } from './graph.ts';
import { type LocalTime, swedishTime, trafficFactor } from './clock.ts';
import { type CarSeg, type Cursor, type Travel, type XZ, travel, pick, walk, pointOn, carLength, MODELS, COLOURS, mix } from './motion.ts';

/** A player (or later a player's car), as the simulation sees it: where, and its velocity (m/s). */
export type Spot = { id: number; x: number; z: number; vx: number; vz: number };
/** Something lying in the road that cars stop for: a loose prop at rest (r: its radius, m). */
export type Thing = { x: number; z: number; r: number };
/** What one client should be sent this tick: changed or new segments, and cars it can drop. */
export type CarBatch = { client: number; list: CarSeg[]; gone: number[] };

/** Tiles within this many tiles of a player have traffic; clients see INTEREST tiles around them. */
export const ACTIVE = 2;
export const INTEREST = 1;
export const MAX_CARS = 400;
/** New cars appear at least this far from every player (m), or this far at a dead end or a garage. */
export const SPAWN_HIDDEN = 120;
export const SOURCE_HIDDEN = 50;
const SPAWNS_PER_TICK = 4;
/** More cars than THIN_OVER × the target: up to THIN_PER_TICK of those farther than THIN_HIDDEN (m) from every player leave. */
const THIN_OVER = 1.2;
const THIN_PER_TICK = 2;
const THIN_HIDDEN = 200;

export const ACCEL = 2.0;        // m/s², pulling away
export const EASE = 1.2;         // m/s², slowing down for a lower limit ahead
export const BRAKE_START = 1.8;  // m/s²: brake once a constraint needs this much
export const BRAKE_PLAN = 2.0;   // m/s²: the braking a driver plans with when choosing a speed
export const MAX_BRAKE = 8;      // m/s², emergency
export const GAP = 2.0;          // m bumper to bumper when stopped
export const TIME_GAP = 1.2;     // s behind the car in front
const LEADER_BRAKE = 4;          // m/s² a driver assumes the car in front could brake at

// people and things in the road
const CAR_HALF_WIDTH = 0.9;      // m
const PERSON = 0.35;             // m, a player's radius
const CLEAR = 0.5;               // m a car keeps between its side and someone in the road
export const STOP_GAP = 2.5;     // m from the front bumper to a person or thing it stops for
export const LOOK_AHEAD = 0.5;   // s a player's movement is extrapolated (covers their latency)
const MAX_PLAYER_SPEED = 8;      // m/s used for that extrapolation
export const CROSS_NEAR = 5;     // m from its middle: someone this close to a zebra crossing is about to cross
const CROSS_BRAKE = 4;           // m/s²: a car that would need more than this goes on over the crossing
export const PROP_WAIT = 3000;   // ms a car waits for a prop before it creeps on and nudges it aside
export const CREEP = 1.5;        // m/s
// right of way
const YIELD_NEAR = 40;           // m: a car with right of way this close to its line ...
const YIELD_TIME = 4;            // s ... or this many seconds away is given way to
const AT_LINE = 8;               // m: a car stopped this close to its line is waiting there
export const DEADLOCK_WAIT = 3000; // ms: after this long, the car waiting longest goes

type Car = {
  id: number; kind: number; len: number;
  seg: CarSeg;
  cur: Cursor;     // where it was at the last tick
  segD: number;    // metres travelled since the segment's start, at the last tick
  v: number;
  x: number; z: number; tile: number;
  holds: number[];     // junction connectors it has reserved ...
  holdSteps: number[]; // ... and the route step at which it drives each
  waitAt: number;      // server ms it stopped at a junction's line (-1: not waiting there)
  propAt: number;      // server ms it stopped for a prop (-1: not stopped for one)
  ver: number;
};

type Plan = { req: number; reqV: number; cap: number };
type Proj = { s: number; d: number };

function q(v: number): number { return Math.round(v * 1000) / 1000; }

/** The point of path `p` nearest to (x, z): its distance along the path and from it. */
function project(p: Path, x: number, z: number, out: Proj) {
  let best = 1e18, bs = 0;
  for (let i = 0; i + 1 < p.xs.length; i++) {
    const ax = p.xs[i], az = p.zs[i], ex = p.xs[i + 1] - ax, ez = p.zs[i + 1] - az;
    const l2 = ex * ex + ez * ez;
    let u = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
    if (u < 0) u = 0;
    else if (u > 1) u = 1;
    const dx = ax + ex * u - x, dz = az + ez * u - z;
    const dd = dx * dx + dz * dz;
    if (dd < best) { best = dd; bs = p.cum[i] + (p.cum[i + 1] - p.cum[i]) * u; }
  }
  out.s = bs; out.d = Math.sqrt(best);
}

/** True when a car on connector `me` gives way to one on connector `k` (both at one junction). */
function yieldsTo(P: Path[], me: Path, k: Path): boolean {
  const A = P[me.from], B = P[k.from];
  if (A.round != B.round) return B.round;     // traffic on the roundabout goes first
  if (A.rank != B.rank) return B.rank > A.rank; // the bigger road goes first
  const cr = me.hx * k.hz - me.hz * k.hx;
  if (cr < -0.3) return true;                  // högerregeln: give way to the right
  if (cr > 0.3) return false;
  if (me.hx * k.hx + me.hz * k.hz < 0) return me.turn < 0 && k.turn >= 0; // oncoming: turning left gives way
  return false;
}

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
  private pr: Proj = { s: 0, d: 0 };
  private now: number = 0;
  private people: Spot[] = [];
  private props: Thing[] = [];
  // the paths ahead of the car being decided, and how far ahead of it each starts (m)
  private routeLane: number[] = [];
  private routeAt: number[] = [];
  private routeN: number = 0;
  /** false: no new cars appear (tests that place their own) */
  spawning: boolean = true;
  /** 0..1: how busy the roads are now (from Swedish local time); `fixedBusy` >= 0 overrides it (tests) */
  busy: number = 1;
  fixedBusy: number = -1;
  private local: LocalTime = { h: 0, weekend: false };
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

  /** Moves the traffic to server time `now` (ms) with these players in town and these props at rest. */
  step(now: number, players: Spot[], props: Thing[] = []) {
    const t = Math.floor(now);
    this.now = t;
    this.people = players;
    this.props = props;
    this.busy = this.fixedBusy >= 0 ? this.fixedBusy : trafficFactor(swedishTime(t, this.local).h, this.local.weekend);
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

  /** True when a car about to enter connector `n` must give way to a car with right of way. */
  private mustYield(c: Car, n: number): boolean {
    const P = this.g.paths;
    const me = P[n];
    if (me.from < 0) return false;
    for (const k of me.conflicts) {
      const K = P[k];
      if (K.from < 0 || !yieldsTo(P, me, K)) continue;
      const queue = this.laneCars.get(K.from);
      if (queue === undefined || queue.length == 0) continue;
      const b = queue[queue.length - 1]; // the first car in that lane
      if (b === c || pick(this.g, K.from, b.id, b.cur.step) != k) continue;
      const dB = P[K.from].len - b.cur.s - b.len / 2;
      const stopped = b.v < 0.5;
      const coming = stopped ? dB < AT_LINE : dB < YIELD_NEAR && dB < b.v * YIELD_TIME;
      if (!coming) continue;
      // nobody moving: the car that has waited longest goes, so a junction never locks up
      if (stopped && c.waitAt >= 0 && this.now - c.waitAt >= DEADLOCK_WAIT &&
          (b.waitAt < 0 || c.waitAt < b.waitAt || (c.waitAt == b.waitAt && c.id < b.id))) continue;
      return true;
    }
    return false;
  }

  private routeAdd(lane: number, at: number) {
    if (this.routeN < this.routeLane.length) { this.routeLane[this.routeN] = lane; this.routeAt[this.routeN] = at; }
    else { this.routeLane.push(lane); this.routeAt.push(at); }
    this.routeN++;
  }

  /** How far ahead of car `c` (centre, m) the point (x, z) lies in its path within `corridor` m of the lane; -1e9 if not. */
  private ahead(c: Car, x: number, z: number, corridor: number): number {
    const P = this.g.paths;
    for (let i = 0; i < this.routeN; i++) {
      project(P[this.routeLane[i]], x, z, this.pr);
      if (this.pr.d > corridor) continue;
      const along = this.routeAt[i] + this.pr.s;
      if (along >= -c.len / 2) return along;
    }
    return -1e9;
  }

  /** People in the road and props lying in it: stop short of them (creep on past a prop after a while). */
  private obstacles(c: Car, p: Plan, horizon: number) {
    const v = c.v, half = c.len / 2;
    const reach = horizon + 15;
    for (let i = 0; i < this.people.length; i++) {
      const o = this.people[i];
      const dx = o.x - c.x, dz = o.z - c.z;
      if (dx * dx + dz * dz > reach * reach) continue;
      const corridor = CAR_HALF_WIDTH + PERSON + CLEAR;
      let along = this.ahead(c, o.x, o.z, corridor);
      // where they will be in a moment: someone stepping into the road
      const sp = len2(o.vx, o.vz);
      const k = sp > MAX_PLAYER_SPEED ? MAX_PLAYER_SPEED / sp : 1;
      const later = this.ahead(c, o.x + o.vx * k * LOOK_AHEAD, o.z + o.vz * k * LOOK_AHEAD, corridor);
      if (along < -1e8 || (later > -1e8 && later < along)) along = later;
      if (along > -1e8) need(p, v, Math.max(along - half - STOP_GAP, 0), 0);
    }
    let blocked = false;
    for (let i = 0; i < this.props.length; i++) {
      const o = this.props[i];
      const dx = o.x - c.x, dz = o.z - c.z;
      if (dx * dx + dz * dz > reach * reach) continue;
      const along = this.ahead(c, o.x, o.z, CAR_HALF_WIDTH + o.r + CLEAR);
      if (along < -1e8) continue;
      blocked = true;
      const waited = c.propAt >= 0 && this.now - c.propAt >= PROP_WAIT;
      need(p, v, Math.max(along - half - STOP_GAP, 0), waited ? CREEP : 0);
    }
    if (!blocked) c.propAt = -1;
    else if (c.propAt < 0 && v < 0.3) c.propAt = this.now;
  }

  /** Someone at or on a zebra crossing at the end of `lane` (now, or in a moment). */
  private crossingBusy(lane: number): boolean {
    const g = this.g, L = g.paths[lane];
    if (L.conn || !g.nodeCross[L.node]) return false;
    const nx = g.nodeX[L.node], nz = g.nodeZ[L.node];
    for (let i = 0; i < this.people.length; i++) {
      const o = this.people[i];
      if (len2(o.x - nx, o.z - nz) < CROSS_NEAR) return true;
      if (len2(o.x + o.vx * LOOK_AHEAD - nx, o.z + o.vz * LOOK_AHEAD - nz) < CROSS_NEAR) return true;
    }
    return false;
  }

  private decide(c: Car, t: number) {
    const g = this.g, P = g.paths;
    const v = c.v;
    const half = c.len / 2;
    const p = this.plan;
    p.req = 0; p.reqV = 0; p.cap = P[c.cur.lane].speed;
    this.routeN = 0;
    this.routeAdd(c.cur.lane, -c.cur.s);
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
      // a zebra crossing with someone at it: stop at the line, unless it is too late to stop gently
      if (this.crossingBusy(lane)) {
        const stop = d - half - 0.5;
        if (stop > -1.5 && (v < 1 || (v * v) / (2 * Math.max(stop, 0.1)) <= CROSS_BRAKE)) { need(p, v, Math.max(stop, 0), 0); break; }
      }
      const np = P[nx];
      if (np.conn && np.conflicts.length > 0 && !held(c, nx, step + 1)) {
        const stop = d - half - 0.5;
        if (stop <= (v * v) / (2 * BRAKE_PLAN) + 6 && this.canReserve(nx, c) && !this.mustYield(c, nx)) {
          c.holds.push(nx);
          c.holdSteps.push(step + 1);
          this.holdCount.set(nx, (this.holdCount.get(nx) ?? 0) + 1);
          c.waitAt = -1;
        } else {
          need(p, v, stop, 0);
          if (v < 0.5 && stop < 2 && c.waitAt < 0) c.waitAt = t;
          break;
        }
      }
      this.routeAdd(nx, d);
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
    this.obstacles(c, p, horizon);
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
    if (players.length == 0 || !this.spawning) return;
    const count: Map<number, number> = new Map<number, number>();
    for (const c of this.cars.values()) count.set(c.tile, (count.get(c.tile) ?? 0) + 1);
    const P = this.g.paths;
    // cars per tile: lane length by road class (graph tileLoad) times how busy it is now (the
    // fraction of a car rounds up on some tiles and down on others, so the town as a whole gets
    // the right number even when every tile wants less than one)
    const targets: Map<number, number> = new Map<number, number>();
    let total = 0;
    for (const key of active) {
      const want = (this.g.tileLoad.get(key) ?? 0) * this.busy;
      const target = Math.floor(want) + (want - Math.floor(want) > (mix(key, 7) % 1000) / 1000 ? 1 : 0);
      targets.set(key, target);
      total += target;
    }
    // traffic thinning out (evening): a few cars far from everyone leave
    if (this.cars.size > total * THIN_OVER + 1) {
      const leave: number[] = [];
      for (const c of this.cars.values()) {
        if (leave.length >= THIN_PER_TICK) break;
        let far = true;
        for (const p of players) if (len2(p.x - c.x, p.z - c.z) < THIN_HIDDEN) far = false;
        if (far) leave.push(c.id);
      }
      for (const id of leave) this.cars.delete(id);
    }
    let made = 0;
    for (const key of active) {
      if (made >= SPAWNS_PER_TICK || this.cars.size >= MAX_CARS || this.cars.size >= total) return;
      if ((count.get(key) ?? 0) >= (targets.get(key) ?? 0)) continue;
      const lanes = this.g.tileLanes.get(key);
      if (lanes === undefined) continue;
      const lane = lanes[Math.floor(this.random() * lanes.length) % lanes.length];
      const path = P[lane];
      if (path.len < 12) continue;
      if (this.random() * densityOf(5) > densityOf(path.rank)) continue; // busier roads get more of the new cars
      // a car comes out of a side road's dead end, or out of a driveway or car park (a garage)
      const source = this.g.nodeDeg[path.start] == 1 || (this.g.nodeGarage[path.start] && this.random() < 0.5);
      const s = source ? 3 : 5 + this.random() * (path.len - 10);
      pointOn(this.g, lane, s, this.pt);
      const hidden = source ? SOURCE_HIDDEN : SPAWN_HIDDEN;
      let seen = false;
      for (const p of players) if (len2(p.x - this.pt.x, p.z - this.pt.z) < hidden) seen = true;
      if (seen) continue;
      const others = this.laneCars.get(lane);
      let free = true;
      if (others !== undefined) for (const o of others) if (Math.abs(o.cur.s - s) < 20) free = false;
      // pulling out from a standstill: not in front of a car coming along
      if (source) for (const o of this.cars.values()) if (len2(o.x - this.pt.x, o.z - this.pt.z) < 40) free = false;
      if (!free) continue;
      const id = this.nextId;
      this.nextId = this.nextId >= 16777215 ? 1 : this.nextId + 1;
      if (this.cars.has(id)) continue;
      const kind = Math.floor(this.random() * MODELS) * 16 + Math.floor(this.random() * COLOURS);
      // slow enough to stop before the end of the lane (a junction it has not reserved yet)
      const v = source ? 0 : q(Math.min(path.speed * 0.9, Math.sqrt(2 * 3 * Math.max(0, path.len - s - 8))));
      this.add(id, kind, t, lane, s, v, source ? ACCEL : 0, source ? q(Math.min(path.speed, 8)) : v);
      count.set(key, (count.get(key) ?? 0) + 1);
      made++;
    }
  }

  private add(id: number, kind: number, t: number, lane: number, s: number, v: number, a: number, vt: number) {
    const seg: CarSeg = { id, t, lane, step: 0, s: q(s), v: q(v), a: q(a), vt: q(vt), kind };
    pointOn(this.g, lane, seg.s, this.pt);
    const car: Car = {
      id, kind, len: carLength(kind), seg,
      cur: { lane, step: 0, s: seg.s, prev: -1, ended: false }, segD: 0, v: seg.v,
      x: this.pt.x, z: this.pt.z, tile: tileKey(this.pt.x, this.pt.z), holds: [], holdSteps: [], waitAt: -1, propAt: -1, ver: 1,
    };
    this.cars.set(id, car);
    this.issued++;
  }

  /** Puts car `id` (above 16777215, which spawned cars never use) on `lane` at `s`, cruising at `v` (tests). */
  place(id: number, kind: number, t: number, lane: number, s: number, v: number) {
    this.add(id, kind, Math.floor(t), lane, s, v, 0, v);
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
