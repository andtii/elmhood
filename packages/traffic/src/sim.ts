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
import { type Graph, type Path, type Loops, tileKey, keyTx, keyTy, len2, TILE, densityOf, smallLoops, TILE_SPAN } from './graph.ts';
import { fillOf, LONG, type Fill } from './fill.ts';
import { carsOn, COUNTRY } from './share.ts';
import { type LocalTime, swedishTime, trafficFactor } from './clock.ts';
import { type CarSeg, type Cursor, type Travel, type XZ, travel, pick, walk, pointOn, carLength, MODELS, COLOURS, mix } from './motion.ts';
import { DRIVE_HALF_LEN, DRIVE_HALF_WID } from '../../protocol/src/drive.ts';
import { isTownCar, townPaths, TOWN_CARS, TOWN_FIRST, TOWN_KIND, TOWN_X0, TOWN_X1, TOWN_Z0, TOWN_Z1 } from './townCars.ts';
import { People, type Spot, type TileBox, tileBox } from './people.ts';

export { ACTIVE, type Spot } from './people.ts';

/** Something lying in the road that cars stop for: a loose prop at rest (r: its radius, m). */
export type Thing = { x: number; z: number; r: number };
/** A car as it is on the road, for a bus that comes up behind it (packages/buses room.ts): its middle, the way it goes, its length (m) and speed. */
export type CarThere = { x: number; z: number; dx: number; dz: number; len: number; v: number };
/** What one client should be sent this tick: changed or new segments, and cars it can drop. */
export type CarBatch = { client: number; list: CarSeg[]; gone: number[] };

/** Clients see the cars within this many tiles of theirs (traffic is within ACTIVE: people.ts). */
export const INTEREST = 1;
export const MAX_CARS = 400;
/** New cars appear at least this far from every player (m), or this far at a dead end or a garage. */
export const SPAWN_HIDDEN = 120;
export const SOURCE_HIDDEN = 50;
const SPAWNS_PER_TICK = 4;
/** More cars than THIN_OVER × the target: up to THIN_PER_TICK of those farther than THIN_HIDDEN (m) from every player leave. */
const THIN_OVER = 1.2;
/** Where only a part of a car is wanted (a corner of a graph, an evening) there is one that part of the time: for so long at a time (ms), the
 *  times spread evenly by the golden section. */
const PART_MS = 40000, GOLDEN = 0.6180339887;
const THIN_PER_TICK = 2;
const THIN_HIDDEN = 200;
/** Places looked at in a tick for one of the town's own cars that isn't there. */
const TOWN_LOOKS = 8;

export const ACCEL = 2.0;        // m/s², pulling away
export const EASE = 1.2;         // m/s², slowing down for a lower limit ahead
export const BRAKE_START = 1.8;  // m/s²: brake once a constraint needs this much
export const BRAKE_PLAN = 2.0;   // m/s²: the braking a driver plans with when choosing a speed
export const MAX_BRAKE = 8;      // m/s², emergency
export const GAP = 2.0;          // m bumper to bumper when stopped
const MID_CAR = 4.6;             // m, a middling car (small loops' room)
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
const BUS_WAY = 2.2;             // m: a junction path this near the middle of a bus's way is in its way
const AT_LINE = 8;               // m: a car stopped this close to its line is waiting there
export const DEADLOCK_WAIT = 3000; // ms: after this long, the car waiting longest goes
// never stuck for good
/** ms: a car waiting this long for someone standing still in its lane creeps on (and nudges them aside); one waiting at a crossing goes */
export const PERSON_WAIT = 60000;
/** ms: the cars after it wait this long for someone who still stands where the first one waited PERSON_WAIT for them */
export const PERSON_AGAIN = 10000;
/** ms: a car that has not moved for this long, farther than SPAWN_HIDDEN from every player, leaves */
export const STUCK_GONE = 90000;
/** ms: a car that has stood this long at a junction for the room past it goes before the others who want the same place */
export const TURN_WAIT = 30000;

// level crossings (packages/protocol/src/crossings.ts says when they are closed)
const GATE_LANE = 4;             // m: a lane passing this close to a crossing's middle goes over it
const GATE_STOP = 1;             // m from the front bumper to the line a car stops at
const GATE_PAST = 0.5;           // m past the line: it is on the crossing, and goes on over it
/** ms: a car waiting this long at a junction with a car behind it (or itself) on a closed crossing goes */
export const GATE_HURRY = 1500;

/** Why a stopped car waits (Car.why), and Car.by: the car it waits for (-1: no car). */
export const W_NONE = 0;
export const W_LEADER = 1;   // the car in front, stopped close ahead
export const W_JUNCTION = 2; // a junction path it would cross is reserved or taken
export const W_ROOM = 3;     // no room past the junction
export const W_YIELD = 4;    // giving way
export const W_PERSON = 5;   // someone in the road or at a crossing
export const W_PROP = 6;     // a prop in the road
export const W_TRAIN = 7;    // a closed level crossing
export const W_CLEAR = 8;    // no room past a level crossing

/** So many steps of a car's route are kept (after) before it is asked for anew. */
const ROUTE_KEPT = 32;

/** A level crossing on the road graph: its middle, how far from it along the road cars stop (m), and whether it is closed now. */
export type Gate = { id: string; x: number; z: number; line: number; shut: boolean };
/** Where on a lane a crossing lies. */
type OnLane = { gate: Gate; s: number };

type Car = {
  id: number; kind: number; len: number;
  seg: CarSeg;
  cur: Cursor;     // where it was at the last tick
  segD: number;    // metres travelled since the segment's start, at the last tick
  v: number;
  x: number; z: number; tile: number;
  holds: number[];     // junction connectors it has reserved ...
  holdSteps: number[]; // ... and the route step at which it drives each
  propAt: number;      // server ms it stopped for a prop (-1: not stopped for one)
  personAt: number;    // server ms it stopped for someone standing still (-1: not stopped for one)
  stillAt: number;     // server ms it stopped moving (-1: moving)
  why: number;         // what it waits for (W_*), and ...
  by: number;          // ... the car (-1: none): the wait-for graph the deadlock breaker reads
  waitConn: number;    // the junction connector it waits to enter (-1: none)
  force: number;       // a connector it may enter regardless (the deadlock breaker chose it; -1: none)
  over: Gate | null;   // the level crossing it is on (its front past the line, its back not yet past the other)
  trainAt: number;     // server ms when it last stood in a queue at a closed level crossing (-1: never)
  hurryAt: number;     // server ms when it was last in the way of getting off a closed one, itself or for a car behind (-1: never)
  leave: boolean;      // the deadlock breaker takes it off the road at the next tick
  ver: number;
  toldVer: number;     // its version and tile when the clients were last told (batches; 0: they never were)
  toldTile: number;
  mark: number;        // the last chain of waiting cars it was in (breakCycles)
  routeAt: number;     // the route it has been asked for: the path it takes after its path at step `routeAt`, ...
  route: number[];     // ... after the one at the next step, and so on (after)
};

type Plan = { req: number; reqV: number; cap: number };
/** What lies just past a link node on the other town's graph (links.ts): how far from the node to the back of the
 *  first car there (or where to stop for someone in the road), and how fast it goes. */
export type Beyond = { gap: number; v: number };
/** A car that reached a link node, for the other town's graph to take on (links.ts). */
export type Handed = { id: number; kind: number; v: number; over: number; t: number; node: number };
/** A car that went: its id, and the tile the clients were told it was in. */
type Left = { id: number; tile: number };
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

/** A tile's seed for the rounding of its cars: its key as it was with 7 bits a coordinate, so the
 *  town's traffic stays exactly as it was when keys took 8 (graph.ts tileKey); beyond ±64 tiles it
 *  is a number like any other. */
function seedOf(key: number): number {
  return (keyTx(key) + 64) * 128 + (keyTy(key) + 64);
}

function tileDist(a: number, b: number): number {
  return Math.max(Math.abs(keyTx(a) - keyTx(b)), Math.abs(keyTy(a) - keyTy(b)));
}

/** Which path car `c` takes after `lane`, the one at step `step` of its route; -1 when the trip ends there. What `pick`
 *  says, worked out once: every tick asks for the same few paths ahead of each car. */
function after(g: Graph, c: Car, lane: number, step: number, town: boolean[]): number {
  const i = step - c.routeAt;
  if (i >= 0 && i < c.route.length) return c.route[i];
  const next = pick(g, lane, c.id, step, town);
  if (i == c.route.length && i < ROUTE_KEPT) c.route.push(next);
  else if (step >= c.cur.step) { c.routeAt = step; c.route = [next]; }
  return next;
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

/** How far to each side somebody reaches (m): a person, or the car they drive. */
function wideOf(o: Spot): number { return (o.drives ?? false) ? DRIVE_HALF_WID : PERSON; }
/** How far short of their middle a car's front stops (m): of a person, or behind a car's bumper. */
function shortOf(o: Spot): number { return (o.drives ?? false) ? DRIVE_HALF_LEN + GAP : STOP_GAP; }

/** Can a car going `v` stop within `D` m without braking hard? */
function gently(v: number, D: number): boolean {
  return v < 1 || (v * v) / (2 * Math.max(D, 0.1)) <= CROSS_BRAKE;
}

/** Whether car `a` has stood longer than `b`, which stands (the lower id first when it is as long). */
function stoodLonger(a: Car, b: Car): boolean {
  return a.stillAt >= 0 && (a.stillAt < b.stillAt || (a.stillAt == b.stillAt && a.id < b.id));
}

export class Traffic {
  g: Graph;
  cars: Map<number, Car> = new Map<number, Car>();
  // the clients of the last batches, and the tile each was in: what one knows follows from that and from what each
  // car's clients were told (Car.toldVer, toldTile), so only what changed since has to be looked at
  private toldId: number[] = [];
  private toldAt: number[] = [];
  private left: Left[] = [];
  private nextId: number = 1;
  private rng: number = 12345;
  // the cars of this tick, and by path the last and the first car on it, as places in `order`, with the one in front
  // of each (-1: none): numbers in a row, as every car asks for a few of them each tick
  private order: Car[] = [];
  private rear: number[] = [];
  private lead: number[] = [];
  private inFront: number[] = [];
  private used: number[] = []; // the paths with a car
  /** lanesFrom, looked up once per node: links.ts asks twice a tick for every link node, people or not */
  private outOf: Map<number, number[]> = new Map<number, number[]>();
  private turn: number[] = []; // by path: the car that has stood longest (TURN_WAIT) for room on it (-1: none)
  private holder: number[] = []; // by path: a car holding this junction connector (-1: none)
  private heldNow: number[] = [];
  private loops: Loops = { of: [], len: [] };
  private loopUse: number[] = [];  // cars on each small loop, and coming into it
  private loopSlots: number[] = []; // cars each small loop's lanes hold waiting, bumper to bumper
  private loopCar: number[] = [];   // a car on each small loop (-1: none), for the wait-for graph
  private marks: number = 0; // chains of waiting cars followed so far (Car.mark)
  private personWait: boolean = false; // the car being decided waits for someone at a crossing or in a junction ahead
  private tr: Travel = { d: 0, v: 0 };
  private pt: XZ = { x: 0, z: 0 };
  private plan: Plan = { req: 0, reqV: 0, cap: 0 };
  private pr: Proj = { s: 0, d: 0 };
  private now: number = 0;
  private crowd: People = new People();
  private people: Spot[] = [];
  /** the tiles with lanes: with nobody near them and no cars there is nothing to do */
  /** the tiles its roads are in */
  box: TileBox = { x0: 0, x1: 0, y0: 0, y1: 0 };
  private props: Thing[] = [];
  // the tiles with traffic now that have lanes (wanted), for the crowd's `active` they were worked out from
  /** the share of the cars its class gives a road has, by class, in Älmhult and then in the country (share.ts) */
  shares: number[] = [];
  /** where its cars are to be */
  private fill: Fill;
  private wantKey: number[] = [];
  private wantLoad: number[] = [];
  private wantPart: number[] = [];
  private want: number[] = [];
  /** how many that is, how many of them are to go the way 1, and the second it was worked out in */
  private wantAll: number = 0;
  private wantThere: number = 0;
  private wantAt: number = -1;
  private busyAt: number = -1;
  /** how many cars go the way 1 (Fill.way) at this step */
  private goThere: number = 0;
  private wantOf: number = -1;
  // the paths ahead of the car being decided, and how far ahead of it each starts (m)
  private routeLane: number[] = [];
  private routeAt: number[] = [];
  private routeN: number = 0;
  // the junction connectors a car is about to reserve together, and the route step of each
  private chainConn: number[] = [];
  private chainStep: number[] = [];
  private chainN: number = 0;
  /** the level crossings on this graph (setGates), and those on each lane */
  gates: Gate[] = [];
  private gatesOn: Map<number, OnLane[]> = new Map<number, OnLane[]>();
  // the first level crossing ahead of the car being decided: how far its front is from where it stops for it (m)
  private gateNext: Gate | null = null;
  private gateStop: number = 0;
  /** false: no new cars appear (tests that place their own) */
  spawning: boolean = true;
  /** the town's own cars drive here (townCars.ts): one of each, as long as somebody is near the middle of town */
  townCars: boolean = false;
  /** by path: whether they drive there; the lanes they may start on, and the tiles those lie in */
  private town: boolean[] = [];
  private townLanes: number[] = [];
  private townBox: TileBox = { x0: 0, x1: 0, y0: 0, y1: 0 };
  private townNear: boolean = false;
  /** 0..1: how busy the roads are now (from Swedish local time); `fixedBusy` >= 0 overrides it (tests) */
  busy: number = 1;
  fixedBusy: number = -1;
  /** how fast cars drive, of the lanes' speeds: less than 1 on slippery roads */
  pace: number = 1;
  private local: LocalTime = { h: 0, weekend: false };
  /** segments issued since the start (for measurements) */
  issued: number = 0;
  /** cars the deadlock breaker sent into a junction, and stuck cars taken off the road (for measurements) */
  broken: number = 0;
  cleared: number = 0;
  /** at each link node (graph nodeLink), what lies just past it on the other graph, as of the last tick (links.ts) */
  beyond: Map<number, Beyond> = new Map<number, Beyond>();
  /** the cars that reached a link node this tick, taken off this graph for the other to take on (links.ts) */
  handed: Handed[] = [];
  /** cars handed over from another graph, and those it couldn't take (for measurements) */
  adopted: number = 0;
  refused: number = 0;
  /** the ids this graph gives its cars (one range per town, so a car keeps its id, and its look, from town to town) */
  private idFirst: number = 1;
  private idLast: number = 16777215;

  /** `shares`: the share of cars its roads have (share.ts; none: all). */
  constructor(g: Graph, seed: number = 12345, shares: number[] = []) {
    this.g = g;
    this.shares = shares;
    this.rng = 1 + (Math.abs(Math.floor(seed)) % 2147483646);
    this.loops = smallLoops(g);
    for (let i = 0; i < g.paths.length; i++) { this.rear.push(-1); this.lead.push(-1); this.holder.push(-1); this.turn.push(-1); }
    this.fill = fillOf(g, shares);
    const tiles: number[] = [];
    for (const k of this.fill.pieces.keys()) tiles.push(Math.floor(k / 2));
    this.box = tileBox(tiles);
    this.town = townPaths(g.paths);
    for (let i = 0; i < g.paths.length; i++) if (this.town[i] && !g.paths[i].conn && g.paths[i].len >= 12) this.townLanes.push(i);
    this.townBox = tileBox([tileKey(TOWN_X0, TOWN_Z0), tileKey(TOWN_X1, TOWN_Z1)]);
    for (let i = 0; i < this.loops.len.length; i++) { this.loopUse.push(0); this.loopSlots.push(0); this.loopCar.push(-1); }
    for (let i = 0; i < g.paths.length; i++) {
      const k = this.loops.of[i];
      if (k >= 0 && !g.paths[i].conn) this.loopSlots[k] += Math.floor((g.paths[i].len + GAP) / (MID_CAR + GAP));
    }
  }

  /** The level crossings this graph's cars stop for: every lane passing one's middle goes over it. Open until `shut` says otherwise. */
  setGates(gates: Gate[]) {
    this.gates = gates;
    this.gatesOn.clear();
    const P = this.g.paths;
    for (const gate of gates) {
      for (let i = 0; i < P.length; i++) {
        if (P[i].conn) continue;
        project(P[i], gate.x, gate.z, this.pr);
        if (this.pr.d > GATE_LANE || this.pr.s <= 0 || this.pr.s >= P[i].len) continue;
        const list = this.gatesOn.get(i);
        if (list === undefined) this.gatesOn.set(i, [{ gate, s: this.pr.s }]);
        else list.push({ gate, s: this.pr.s });
      }
    }
  }

  /** The lanes that go over level crossing `id`, and how far along each it lies. */
  lanesOver(id: string): { lane: number; s: number }[] {
    const out: { lane: number; s: number }[] = [];
    for (const [lane, list] of this.gatesOn) {
      for (const o of list) if (o.gate.id == id) out.push({ lane, s: o.s });
    }
    return out;
  }

  /** Looks for a level crossing on `lane`, which starts `at` m ahead of car `c`, and notes the first (gateNext). True
   *  when `c` stops for it: it is closed, and the car can still stop gently. One whose front is past the line goes on over it. */
  private gateAhead(c: Car, lane: number, at: number, p: Plan): boolean {
    const list = this.gatesOn.get(lane);
    if (list === undefined) return false;
    const half = c.len / 2;
    for (const o of list) {
      const stop = at + o.s - o.gate.line - GATE_STOP - half;
      if (stop < -(GATE_STOP + GATE_PAST)) {
        if (at + o.s + o.gate.line + half > 0) c.over = o.gate;
        continue;
      }
      if (this.gateNext === null) { this.gateNext = o.gate; this.gateStop = stop; }
      if (!o.gate.shut || !gently(c.v, stop)) continue;
      need(p, c.v, Math.max(stop, 0), 0);
      return true;
    }
    return false;
  }

  /** How much of `lane` a car coming onto it needs clear: its own length, or, with a level crossing too close to the
   *  start to wait short of, enough to get off that too. `shut`: such a one is closed, so it doesn't come at all. */
  private roomOn(lane: number, c: Car): { len: number; shut: boolean } {
    const list = this.gatesOn.get(lane);
    if (list !== undefined) {
      for (const o of list) if (o.s - o.gate.line - GATE_STOP < c.len) return { len: o.s + o.gate.line + c.len, shut: o.gate.shut };
    }
    return { len: c.len, shut: false };
  }

  /** Car `c`, or one behind it, is on a closed level crossing: it waits for nobody. */
  private hurries(c: Car): boolean {
    return c.hurryAt >= 0 && this.now - c.hurryAt < 500;
  }

  /** Since when car `c` has stood, not counting the wait for a train. */
  private stuckSince(c: Car): number {
    return Math.max(c.stillAt, c.trainAt);
  }

  private random(): number {
    this.rng = (this.rng * 48271) % 2147483647;
    return this.rng / 2147483647;
  }

  /** Moves the traffic to server time `now` (ms) with these players in town and these props at rest. `crowd`: the same
   *  players, worked out once (People.update) for all the graphs stepped to `now`; left out, this graph does it. */
  step(now: number, players: Spot[], props: Thing[] = [], crowd: People | null = null) {
    const t = Math.floor(now);
    this.now = t;
    if (this.handed.length > 0) this.handed = [];
    if (crowd !== null) {
      if (crowd !== this.crowd) { this.crowd = crowd; this.wantOf = -1; }
    } else this.crowd.update(t, players);
    this.people = this.crowd.withBuses;
    if (this.cars.size == 0 && !this.crowd.near(this.box)) return;
    this.props = props;
    // (by the whole second: what is worked out from it once a second is then the same whenever in it that is)
    const sec = Math.floor(t / 1000);
    if (this.fixedBusy >= 0) this.busy = this.fixedBusy;
    else if (sec != this.busyAt) this.busy = trafficFactor(swedishTime(sec * 1000, this.local).h, this.local.weekend);
    this.busyAt = this.fixedBusy >= 0 ? -1 : sec;
    const active = this.crowd.active;
    this.townNear = this.townCars && this.crowd.near(this.townBox);
    // where every car is now; drop cars at the end of their trip or off the active tiles
    const P = this.g.paths;
    const drop: number[] = [], order: Car[] = [];
    let there = 0;
    for (const c of this.cars.values()) {
      travel(c.seg.v, c.seg.a, c.seg.vt, (t - c.seg.t) / 1000, this.tr);
      walk(this.g, c.id, c.cur, this.tr.d - c.segD, this.town);
      c.segD = this.tr.d;
      c.v = this.tr.v;
      pointOn(this.g, c.cur.lane, c.cur.s, this.pt);
      c.x = this.pt.x; c.z = this.pt.z;
      c.tile = tileKey(c.x, c.z);
      if (c.v >= 0.1) c.stillAt = -1;
      else if (c.stillAt < 0) c.stillAt = t;
      if (c.cur.ended || c.leave || (isTownCar(c.id) ? !this.townNear : !active.has(c.tile))) {
        drop.push(c.id);
        // at a link node: on into the other town's graph (links.ts), or gone as at any dead end
        if (c.cur.ended && !c.leave && this.g.nodeLink[P[c.cur.lane].node]) this.handed.push({ id: c.id, kind: c.kind, v: c.v, over: c.cur.over ?? 0, t, node: P[c.cur.lane].node });
      }
      // the last resort: a car stuck this long where nobody can see it leaves (another comes)
      else if (c.stillAt >= 0 && t - this.stuckSince(c) >= STUCK_GONE && this.nearestPlayer(c.x, c.z) >= SPAWN_HIDDEN) { drop.push(c.id); this.cleared++; }
      else { order.push(c); if (!isTownCar(c.id)) there += this.fill.way[c.cur.lane]; }
    }
    for (const id of drop) this.remove(id);

    // who is on which path (sorted along it) and which junction connectors are reserved
    for (const l of this.used) { this.rear[l] = -1; this.lead[l] = -1; }
    for (const l of this.heldNow) this.holder[l] = -1;
    this.used = [];
    this.heldNow = [];
    this.order = order;
    this.goThere = there;
    for (let n = 0; n < order.length; n++) {
      const c = order[n];
      for (let i = c.holds.length - 1; i >= 0; i--) {
        const st = c.holdSteps[i];
        // released once the car has driven through and its back is out of the junction ...
        const past = c.cur.step > st + 1 || (c.cur.step == st + 1 && c.cur.s > c.len / 2 + 0.5);
        // ... or when it has stopped before entering (it reserves again when it can go)
        const idle = c.cur.step < st && c.v < 0.3 && c.seg.a <= 0;
        if (past || idle) { c.holds.splice(i, 1); c.holdSteps.splice(i, 1); }
        else this.hold(c.holds[i], c.id);
      }
      this.line(n, c);
    }
    // how much of each small loop the cars on it take up
    for (let i = 0; i < this.loopUse.length; i++) { this.loopUse[i] = 0; this.loopCar[i] = -1; }
    for (const c of order) {
      const k = this.loops.of[c.cur.lane];
      if (k >= 0) { this.loopUse[k]++; this.loopCar[k] = c.id; continue; }
      // a car with a way into a loop reserved (or on its way in) counts as on it already
      for (const h of c.holds) {
        const into = this.loopEntered(h);
        if (into >= 0) { this.loopUse[into]++; this.loopCar[into] = c.id; break; }
      }
    }

    this.breakCycles(t);
    const buses = this.crowd.busBy(this.box);
    for (let n = 0; n < order.length; n++) {
      if (buses) this.people = this.busNear(order[n]) ? this.crowd.withBuses : this.crowd.walkers;
      this.decide(order[n], n, t);
    }
    this.people = this.crowd.withBuses;
    this.spawn(t, players, active);
  }

  /** Whether anybody was so near its roads at the last step that there are cars. */
  somebody(): boolean {
    return this.crowd.near(this.box);
  }

  /** The cars within `d` m of any of the places `at` (x, z, x, z …). */
  carsRound(at: number[], d: number): CarThere[] {
    const out: CarThere[] = [];
    for (const c of this.cars.values()) {
      let near = false;
      for (let i = 0; i + 1 < at.length; i += 2) if (len2(c.x - at[i], c.z - at[i + 1]) <= d) near = true;
      if (!near) continue;
      const s = Math.max(0, Math.min(c.cur.s, this.g.paths[c.cur.lane].len - 0.5));
      pointOn(this.g, c.cur.lane, s, this.pt);
      const x = this.pt.x, z = this.pt.z;
      pointOn(this.g, c.cur.lane, s + 0.5, this.pt);
      const l = Math.max(0.001, len2(this.pt.x - x, this.pt.z - z));
      out.push({ x: c.x, z: c.z, dx: (this.pt.x - x) / l, dz: (this.pt.z - z) / l, len: c.len, v: c.v });
    }
    return out;
  }

  /** Whether a bus is as near car `c` as it plans ahead (decide's horizon, and a junction past it): else it has none to look at. */
  private busNear(c: Car): boolean {
    if (!this.crowd.byBus.has(c.tile)) return false;
    const xs = this.crowd.withX, zs = this.crowd.withZ, d = 75 + (c.v * c.v) / (2 * BRAKE_PLAN);
    for (let i = this.crowd.walkers.length; i < xs.length; i++) {
      const dx = xs[i] - c.x, dz = zs[i] - c.z;
      if (dx * dx + dz * dz < d * d) return true;
    }
    return false;
  }

  /** Puts car `c`, the `n`-th, in line on its path: by how far along it is, then by id. */
  private line(n: number, c: Car) {
    const lane = c.cur.lane, s = c.cur.s;
    let behind = -1, k = this.rear[lane];
    if (k < 0) this.used.push(lane);
    while (k >= 0) {
      const o = this.order[k];
      if (o.cur.s > s || (o.cur.s == s && o.id > c.id)) break;
      behind = k;
      k = this.inFront[k];
    }
    if (n < this.inFront.length) this.inFront[n] = k; else this.inFront.push(k);
    if (behind < 0) this.rear[lane] = n; else this.inFront[behind] = n;
    if (k < 0) this.lead[lane] = n;
  }

  /** Car `id` has junction connector `conn` reserved, if no other had it before. */
  private hold(conn: number, id: number) {
    if (this.holder[conn] >= 0) return;
    this.holder[conn] = id;
    this.heldNow.push(conn);
  }

  /** Takes car `id` off the road. */
  private remove(id: number) {
    const c = this.cars.get(id);
    if (c === undefined) return;
    if (c.toldVer > 0) this.left.push({ id, tile: c.toldTile });
    this.cars.delete(id);
  }

  /** Car `c` has waited PERSON_WAIT for someone, and `o` has stood still that long: it goes on at walking pace. Those
   *  that come after it wait PERSON_AGAIN, until `o` moves. A bus (ids under 0: packages/buses road.ts) is never waited
   *  out: it leaves by its timetable, and nobody drives through it meanwhile. */
  private waitedOut(c: Car, o: Spot): boolean {
    if (this.hurries(c)) return true;
    if (o.id < 0 || c.personAt < 0 || this.crowd.stillFor(o) < PERSON_WAIT) return false;
    const waits = this.now - c.personAt;
    if (waits < PERSON_WAIT) return waits >= PERSON_AGAIN && this.crowd.waitedFor(o);
    this.crowd.waitedOut(o);
    return true;
  }

  /**
   * The deadlock breaker. Every stopped car names the car it waits for (Car.by), so the waits form
   * a graph with one edge out of each car; a cycle in it is a lock nobody inside can undo. Once
   * every car in a cycle has stood for DEADLOCK_WAIT, the one among them waiting longest at a
   * junction (for a reservation or to give way) may enter it next. A cycle that stands for
   * STUCK_GONE all the same loses the car in it farthest from every player.
   */
  private breakCycles(t: number) {
    const before = this.marks;
    for (const start of this.order) {
      // (one that waits for no car is the end of a chain, never in a cycle)
      if (start.by < 0 || start.stillAt < 0 || start.mark > before) continue;
      const round = ++this.marks;
      let c: Car | undefined = start;
      while (c !== undefined && c.mark <= before) {
        c.mark = round;
        c = c.by >= 0 && c.stillAt >= 0 ? this.cars.get(c.by) : undefined;
      }
      if (c === undefined || c.mark != round) continue; // a chain ending at a moving car, or at an older chain
      // c is on a cycle: walk it once
      let best: Car | null = null;
      let far: Car | null = null;
      let farD = -1;
      let all = true, long = false;
      let k: Car = c;
      do {
        if (k.stillAt < 0 || t - k.stillAt < DEADLOCK_WAIT) all = false;
        if (k.stillAt >= 0 && t - this.stuckSince(k) >= STUCK_GONE) long = true;
        if ((k.why == W_JUNCTION || k.why == W_YIELD) && k.waitConn >= 0 &&
            (best === null || k.stillAt < best.stillAt || (k.stillAt == best.stillAt && k.id < best.id))) best = k;
        const d = this.nearestPlayer(k.x, k.z);
        if (d > farD || (d == farD && far !== null && k.id < far.id)) { farD = d; far = k; }
        k = this.cars.get(k.by)!;
      } while (k !== c);
      if (all && best !== null && best.force < 0) { best.force = best.waitConn; this.broken++; }
      // still locked (a full ring where everyone waits for room behind the next, which no junction
      // opens): after STUCK_GONE the car farthest from everyone leaves, seen or not
      if (all && long && far !== null && !far.leave) { far.leave = true; this.cleared++; }
    }
  }

  /** The small loop junction connector `conn` leads into from outside it (-1: none). */
  private loopEntered(conn: number): number {
    const into = this.loops.of[this.g.paths[conn].next[0]];
    return into >= 0 && this.loops.of[conn] != into ? into : -1;
  }

  /** Distance from (x, z) to the nearest player (m). */
  private nearestPlayer(x: number, z: number): number {
    let best = 1e9;
    for (const p of this.crowd.all) best = Math.min(best, len2(p.x - x, p.z - z));
    return best;
  }

  /** Whether car `c` may reserve junction connector `conn` now: W_NONE, or why not (the car in the way in c.by). */
  private reserveBlock(conn: number, c: Car): number {
    const P = this.g.paths;
    c.by = -1;
    const into = this.roomOn(P[conn].next[0], c);
    if (into.shut) return W_TRAIN; // no place to wait for it past the junction
    if (this.notItsTurn(P[conn].next[0], c)) return W_ROOM;
    for (const k of P[conn].conflicts) {
      const h = this.holder[k];
      if (h >= 0) { c.by = h; return W_JUNCTION; }
      const on = this.lead[k];
      if (on >= 0) { c.by = this.order[on].id; return W_JUNCTION; }
    }
    // don't enter the junction without room to leave it: the car ahead past it, where it would stop
    const out = this.rear[P[conn].next[0]];
    if (out >= 0) {
      const f = this.order[out];
      let stopAt = f.cur.s + (f.v * f.v) / (2 * LEADER_BRAKE);
      if (f.seg.a < 0 && f.seg.vt < 0.5) stopAt = Math.min(stopAt, f.cur.s + (f.v * f.v) / (2 * -f.seg.a));
      if (stopAt - f.len / 2 - GAP < into.len) { c.by = f.id; return W_ROOM; }
    }
    // into a small loop (a ring a few cars long) only while a car's worth of it stays free: a full
    // ring is a ring where everyone waits for room behind the next
    const loop = this.loopEntered(conn);
    if (loop >= 0 && this.loopUse[loop] + 2 > Math.max(this.loopSlots[loop], 2)) {
      c.by = this.loopCar[loop];
      return W_ROOM;
    }
    // a bus is about to drive through it: that can't brake for a car, so the car waits (one that is in it already drives on out)
    if (this.people.length > this.crowd.walkers.length && !this.hurries(c) && this.busComes(conn)) return W_PERSON;
    // nobody standing in it (unless they have stood there so long the car goes on at walking pace)
    const corridor = Math.max(CAR_HALF_WIDTH + PERSON, P[conn].half);
    for (let i = 0; i < this.people.length; i++) {
      const o = this.people[i];
      if (len2(o.x - P[conn].xs[0], o.z - P[conn].zs[0]) > P[conn].len + corridor) continue;
      project(P[conn], o.x, o.z, this.pr);
      if (this.pr.d >= corridor) continue;
      this.personWait = true;
      if (!this.waitedOut(c, o)) return W_PERSON;
    }
    return this.yieldTo(c, conn) ? W_YIELD : W_NONE;
  }

  /** Whether a bus drives over connector `conn` in the next seconds (People.busWay). */
  private busComes(conn: number): boolean {
    const p = this.g.paths[conn], way = this.crowd.busWay;
    for (let i = 0; i + 1 < way.length; i += 2) {
      const dx = way[i] - p.xs[0], dz = way[i + 1] - p.zs[0], far = p.len + BUS_WAY;
      if (dx * dx + dz * dz > far * far) continue;
      project(p, way[i], way[i + 1], this.pr);
      if (this.pr.d < BUS_WAY) return true;
    }
    return false;
  }

  /** The car whose turn it is to go on to path `out`, if it still stands at its junction (else nobody's: null). */
  private turnOf(out: number): Car | null {
    const o = this.turn[out] >= 0 ? this.cars.get(this.turn[out]) : undefined;
    if (o !== undefined && o.stillAt >= 0 && o.waitConn >= 0) return o;
    this.turn[out] = -1;
    return null;
  }

  /** Whether it is another car's turn to go on to path `out`, one that has stood longer than car `c` (that car in c.by). */
  private notItsTurn(out: number, c: Car): boolean {
    if (this.turn[out] < 0) return false;
    const o = this.turnOf(out);
    if (o === null || o.id == c.id || stoodLonger(c, o)) return false;
    c.by = o.id;
    return true;
  }

  /** Car `c` can't get on to path `out`: when it has stood for TURN_WAIT, longer than any other there, it is its turn. */
  private waitTurn(out: number, c: Car, t: number) {
    if (c.stillAt < 0 || t - c.stillAt < TURN_WAIT) return;
    const o = this.turnOf(out);
    if (o === null || stoodLonger(c, o)) this.turn[out] = c.id;
  }

  /** True when a car about to enter connector `n` must give way to a car with right of way (that car in c.by). */
  private yieldTo(c: Car, n: number): boolean {
    const P = this.g.paths;
    const me = P[n];
    if (me.from < 0) return false;
    for (const k of me.conflicts) {
      const K = P[k];
      if (K.from < 0) continue;
      const first = this.lead[K.from];
      if (first < 0 || !yieldsTo(P, me, K)) continue;
      const b = this.order[first]; // the first car in that lane
      if (b === c || after(this.g, b, K.from, b.cur.step, this.town) != k) continue;
      const dB = P[K.from].len - b.cur.s - b.len / 2;
      const stopped = b.v < 0.5;
      // a car standing at its line waits to go; one standing for someone or something in the road, or
      // for room past the junction, does not
      const coming = stopped ? dB < AT_LINE && (b.why == W_NONE || b.why == W_JUNCTION || b.why == W_YIELD) : dB < YIELD_NEAR && dB < b.v * YIELD_TIME;
      if (!coming) continue;
      c.by = b.id;
      return true;
    }
    return false;
  }

  private chainAdd(conn: number, step: number) {
    if (this.chainN < this.chainConn.length) { this.chainConn[this.chainN] = conn; this.chainStep[this.chainN] = step; }
    else { this.chainConn.push(conn); this.chainStep.push(step); }
    this.chainN++;
  }

  private routeAdd(lane: number, at: number) {
    if (this.routeN < this.routeLane.length) { this.routeLane[this.routeN] = lane; this.routeAt[this.routeN] = at; }
    else { this.routeLane.push(lane); this.routeAt.push(at); }
    this.routeN++;
  }

  /** How far ahead of car `c` (centre, m) the point (x, z) lies in its path within `corridor` m of the lane; -1e9 if not. */
  private ahead(c: Car, x: number, z: number, corridor: number, inLane: boolean): number {
    const P = this.g.paths;
    for (let i = 0; i < this.routeN; i++) {
      const path = P[this.routeLane[i]];
      project(path, x, z, this.pr);
      // people: anywhere in the lane (not on the kerb or the pavement beside it); things: in the car's way
      if (this.pr.d >= (inLane ? Math.max(corridor, path.half) : corridor)) continue;
      const along = this.routeAt[i] + this.pr.s;
      if (along >= -c.len / 2) return along;
    }
    return -1e9;
  }

  /**
   * People in the road and props lying in it: stop short of them. After a while a car creeps on
   * past a prop (PROP_WAIT) or someone who stands still in its lane (PERSON_WAIT), nudging them
   * aside. Returns W_PERSON / W_PROP when one of them is the nearest thing it stops for within
   * `lineD` m (its front to a junction line it waits at), else W_NONE.
   */
  private obstacles(c: Car, p: Plan, horizon: number, lineD: number): number {
    const v = c.v, half = c.len / 2;
    const reach = horizon + 15;
    let why = W_NONE, nearest = lineD;
    let person = false;
    const buses = this.people.length > this.crowd.walkers.length;
    const px = buses ? this.crowd.withX : this.crowd.walkX, pz = buses ? this.crowd.withZ : this.crowd.walkZ;
    for (let i = 0; i < px.length; i++) {
      const dx = px[i] - c.x, dz = pz[i] - c.z;
      if (dx * dx + dz * dz > reach * reach) continue;
      const o = this.people[i];
      const corridor = CAR_HALF_WIDTH + wideOf(o);
      let along = this.ahead(c, o.x, o.z, corridor, true);
      // where they will be in a moment: someone stepping into the road
      const sp = len2(o.vx, o.vz);
      const k = sp > MAX_PLAYER_SPEED ? MAX_PLAYER_SPEED / sp : 1;
      const later = this.ahead(c, o.x + o.vx * k * LOOK_AHEAD, o.z + o.vz * k * LOOK_AHEAD, corridor, true);
      if (along < -1e8 || (later > -1e8 && later < along)) along = later;
      if (along < -1e8) continue;
      person = true;
      const D = Math.max(along - half - shortOf(o), 0);
      const creep = this.waitedOut(c, o);
      need(p, v, D, creep ? CREEP : 0);
      if (!creep && D < nearest) { nearest = D; why = W_PERSON; }
    }
    if (!person && !this.personWait) c.personAt = -1;
    else if (c.personAt < 0 && v < 0.3) c.personAt = this.now;
    let blocked = false;
    for (let i = 0; i < this.props.length; i++) {
      const o = this.props[i];
      const dx = o.x - c.x, dz = o.z - c.z;
      if (dx * dx + dz * dz > reach * reach) continue;
      const along = this.ahead(c, o.x, o.z, CAR_HALF_WIDTH + o.r + CLEAR, false);
      if (along < -1e8) continue;
      blocked = true;
      const waited = this.hurries(c) || (c.propAt >= 0 && this.now - c.propAt >= PROP_WAIT);
      const D = Math.max(along - half - STOP_GAP, 0);
      need(p, v, D, waited ? CREEP : 0);
      if (!waited && D < nearest) { nearest = D; why = W_PROP; }
    }
    if (!blocked) c.propAt = -1;
    else if (c.propAt < 0 && v < 0.3) c.propAt = this.now;
    return why;
  }

  /** Someone or something car `c` stops for on its route within `d` m of its centre (and hasn't waited out). */
  private blockedBefore(c: Car, d: number): boolean {
    for (let i = 0; i < this.people.length; i++) {
      const o = this.people[i];
      if (len2(o.x - c.x, o.z - c.z) > d + 5) continue;
      const along = this.ahead(c, o.x, o.z, CAR_HALF_WIDTH + wideOf(o), true);
      if (along > -1e8 && along < d && !this.waitedOut(c, o)) return true;
    }
    if (this.hurries(c) || (c.propAt >= 0 && this.now - c.propAt >= PROP_WAIT)) return false;
    for (let i = 0; i < this.props.length; i++) {
      const o = this.props[i];
      if (len2(o.x - c.x, o.z - c.z) > d + 5) continue;
      const along = this.ahead(c, o.x, o.z, CAR_HALF_WIDTH + o.r + CLEAR, false);
      if (along > -1e8 && along < d) return true;
    }
    return false;
  }

  /** Someone at or on a zebra crossing at the end of `lane` (now, or in a moment), unless car `c` has waited out someone just standing there. */
  private crossingBusy(lane: number, c: Car): boolean {
    const g = this.g, L = g.paths[lane];
    if (L.conn || !g.nodeCross[L.node]) return false;
    const nx = g.nodeX[L.node], nz = g.nodeZ[L.node];
    for (let i = 0; i < this.people.length; i++) {
      const o = this.people[i];
      if (o.drives ?? false) continue; // on the road beside it, not about to cross
      if (len2(o.x - nx, o.z - nz) >= CROSS_NEAR && len2(o.x + o.vx * LOOK_AHEAD - nx, o.z + o.vz * LOOK_AHEAD - nz) >= CROSS_NEAR) continue;
      this.personWait = true;
      if (!this.waitedOut(c, o)) return true;
    }
    return false;
  }

  private decide(c: Car, n: number, t: number) {
    const g = this.g, P = g.paths;
    const v = c.v;
    const half = c.len / 2;
    const p = this.plan;
    p.req = 0; p.reqV = 0; p.cap = P[c.cur.lane].speed * this.pace;
    this.routeN = 0;
    this.routeAdd(c.cur.lane, -c.cur.s);
    // the car in front: on this path, or the first one on the paths ahead
    let leader: Car | null = null;
    let gap = 0;
    const next = this.inFront[n];
    if (next >= 0) {
      leader = this.order[next];
      gap = leader.cur.s - c.cur.s - half - leader.len / 2;
    }
    let lane = c.cur.lane, step = c.cur.step;
    let d = P[lane].len - c.cur.s;
    const horizon = 30 + (v * v) / (2 * BRAKE_PLAN);
    let why = W_NONE, by = -1, waitConn = -1, lineD = 1e9;
    this.personWait = false;
    this.gateNext = null;
    const on = c.over;
    if (on !== null && len2(c.x - on.x, c.z - on.z) > on.line + half) c.over = null;
    let shut = this.gateAhead(c, lane, -c.cur.s, p);
    while (d < horizon && !shut) {
      const nx = after(g, c, lane, step, this.town);
      if (nx < 0) {
        const b = g.nodeLink[P[lane].node] ? this.beyond.get(P[lane].node) : undefined;
        if (b === undefined) { need(p, v, d - half, 3); break; } // the trip ends here: roll in slowly
        // a link node: the road goes on into the other town's graph, and what is there is the car in front
        const gb = d - half + b.gap;
        // (always, as at a stop line: a car creeping up to one standing there stops, not only a faster one)
        need(p, v, Math.max(gb - GAP - TIME_GAP * b.v, 0.5 * (gb - GAP)), b.v);
        const Db = gb - GAP + (b.v * b.v) / (2 * LEADER_BRAKE), rb = (v * v) / (2 * Math.max(Db, 0.1));
        if (rb > 3.5 && rb > p.req) { p.req = rb; p.reqV = 0; }
        const tg = Math.max(0, (gb - GAP) / TIME_GAP);
        if (tg < p.cap) p.cap = Math.max(tg, Math.min(b.v, p.cap));
        if (leader === null && b.v < 0.5 && gb < GAP + 6) { why = W_LEADER; by = -1; }
        break;
      }
      // a zebra crossing with someone at it: stop at the line, unless it is too late to stop gently
      if (this.crossingBusy(lane, c)) {
        const stop = d - half - 0.5;
        if (stop > -1.5 && gently(v, stop)) { need(p, v, Math.max(stop, 0), 0); why = W_PERSON; lineD = Math.max(stop, 0); break; }
      }
      const np = P[nx];
      if (np.conn && np.conflicts.length > 0 && !held(c, nx, step + 1)) {
        const stop = d - half - 0.5;
        // only the first car in the queue reserves: a car behind it holding the junction would
        // lock out the one in front (paths from one lane conflict where they fork)
        let block = W_NONE;
        c.by = -1;
        this.chainN = 0;
        if (stop > (v * v) / (2 * BRAKE_PLAN) + 6 || leader !== null) block = W_LEADER; // not yet
        // standing for someone or something short of the line: the junction stays free meanwhile
        else if (v < 0.3 && this.blockedBefore(c, d)) block = W_LEADER;
        else {
          // this junction and, while the lane after it is too short to wait on, the next ones
          // too: all of them or none, so a car never waits inside one junction for the next
          let cn = nx, cs = step + 1;
          for (let j = 0; j < 4; j++) {
            if (c.force != nx) {
              block = this.reserveBlock(cn, c);
              if (block == W_ROOM || block == W_JUNCTION) this.waitTurn(P[cn].next[0], c, t);
              if (block != W_NONE) break;
            }
            this.chainAdd(cn, cs);
            const out = P[cn].next[0];
            if (P[out].len >= c.len + GAP) break;
            const n2 = after(g, c, out, cs + 1, this.town);
            if (n2 < 0 || !P[n2].conn || P[n2].conflicts.length == 0 || held(c, n2, cs + 2)) break;
            cn = n2;
            cs += 2;
          }
        }
        if (block == W_NONE) {
          for (let j = 0; j < this.chainN; j++) {
            const k = this.chainConn[j];
            c.holds.push(k);
            c.holdSteps.push(this.chainStep[j]);
            this.hold(k, c.id);
            const loop = this.loopEntered(k);
            if (loop >= 0) this.loopUse[loop]++;
          }
          c.force = -1;
        } else {
          need(p, v, stop, 0);
          if (block != W_LEADER) { why = block; by = c.by; waitConn = nx; lineD = Math.max(stop, 0); }
          break;
        }
      }
      this.routeAdd(nx, d);
      need(p, v, d - half, np.speed * this.pace);
      if (leader === null) {
        const there = this.rear[nx];
        if (there >= 0 && there != n) {
          leader = this.order[there];
          gap = d + leader.cur.s - half - leader.len / 2;
        }
      }
      shut = this.gateAhead(c, nx, d, p);
      d += np.len;
      lane = nx;
      step++;
    }
    const stopAt = Math.max(this.gateStop, 0);
    if (shut) { why = W_TRAIN; by = -1; waitConn = -1; lineD = stopAt; }
    // onto a level crossing only with room past it for the whole car: the car in front, where it would be
    // when this one gets to the line, and could stop
    else if (this.gateNext !== null && leader !== null && gently(v, this.gateStop)) {
      const past = gap - this.gateStop - GATE_STOP; // its back, past the line (negative: short of it)
      const vl = leader.v, ls = leader.seg;
      const runs = ls.a < 0 && ls.vt < 0.5 ? (vl * vl) / (2 * -ls.a) : vl * Math.min(3, stopAt / Math.max(v, 1)) + (vl * vl) / (2 * LEADER_BRAKE);
      if (past + runs < 2 * this.gateNext.line + c.len + GAP) {
        need(p, v, stopAt, 0);
        why = W_CLEAR; by = leader.id; waitConn = -1; lineD = stopAt;
      }
    }
    if (c.over !== null && c.over.shut) c.hurryAt = t;
    if (this.hurries(c)) {
      // off it, whoever is in the way: the car in front too, and into a junction after a moment
      if (leader !== null && leader.v < 2 && gap < GAP + 6 && leader.hurryAt < c.hurryAt) leader.hurryAt = c.hurryAt;
      if (waitConn >= 0 && why != W_TRAIN && c.stillAt >= 0 && t - c.stillAt >= GATE_HURRY) c.force = waitConn;
    }
    const ob = this.obstacles(c, p, horizon, lineD);
    if (ob != W_NONE) { why = ob; by = -1; waitConn = -1; }
    else if (why == W_NONE && leader !== null && leader.v < 0.5 && gap < GAP + 6) { why = W_LEADER; by = leader.id; }
    c.why = why; c.by = by; c.waitConn = waitConn;
    // in the queue for a train: not stuck, however long it stands
    if (why == W_TRAIN) c.trainAt = t;
    else if (by >= 0) c.trainAt = Math.max(c.trainAt, this.cars.get(by)?.trainAt ?? -1);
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

  /** How many cars each tile round the players should have now, each way by itself (want; Fill.way), and all of
   *  them together: lane length by road class (fill.ts) times how busy it is. A part of a car on a tile in
   *  Älmhult is rounded up on some and down on others (wantPart, by the tile); out in the country, where a tile wants
   *  less than one, what is left on one goes on to the next (wantPart -1), so there are as many as there should be. */
  private wanted(active: Set<number>): number {
    if (this.wantOf != this.crowd.moves) {
      this.wantOf = this.crowd.moves;
      this.wantKey = []; this.wantLoad = []; this.wantPart = []; this.want = [];
      for (const tile of active) {
        for (let way = 0; way < 2; way++) {
          const key = tile * 2 + way, load = this.fill.load.get(key) ?? 0;
          if (load <= 0) continue;
          this.wantKey.push(key); this.wantLoad.push(load); this.want.push(0);
          this.wantPart.push(len2((keyTx(tile) + 0.5) * TILE, (keyTy(tile) + 0.5) * TILE) > COUNTRY ? -1 : (mix(seedOf(tile), 7) % 1000) / 1000);
        }
      }
    } else if (this.wantAt == Math.floor(this.now / 1000)) return this.wantAll;     // (once a second is enough)
    this.wantAt = Math.floor(this.now / 1000);
    const part = (Math.floor(this.now / PART_MS) * GOLDEN) % 1;
    let back = part, there = (part + 0.5) % 1;
    for (let i = 0; i < this.wantLoad.length; i++) {
      const want = this.wantLoad[i] * this.busy;
      if (this.wantPart[i] >= 0) {
        const whole = Math.floor(want);
        this.want[i] = whole + (want - whole > this.wantPart[i] ? 1 : 0);
        if (this.wantKey[i] % 2 == 1) there += this.want[i]; else back += this.want[i];
      } else if (this.wantKey[i] % 2 == 1) { this.want[i] = Math.floor(there + want) - Math.floor(there); there += want; }
      else { this.want[i] = Math.floor(back + want) - Math.floor(back); back += want; }
    }
    this.wantThere = Math.floor(there);
    this.wantAll = this.wantThere + Math.floor(back);
    return this.wantAll;
  }

  private spawn(t: number, players: Spot[], active: Set<number>) {
    if (players.length == 0 || !this.spawning) return;
    if (this.townNear) this.spawnTown(t, players);
    const P = this.g.paths;
    // (the town's own cars are there besides those the roads should have)
    let own = 0;
    for (const c of this.order) if (isTownCar(c.id)) own++;
    const total = this.wanted(active);
    // traffic thinning out (evening): a few cars far from everyone leave
    if (this.cars.size - own > total * THIN_OVER + 1) {
      const leave: number[] = [];
      for (const c of this.cars.values()) {
        if (leave.length >= THIN_PER_TICK) break;
        let far = !isTownCar(c.id);
        for (const p of players) if (len2(p.x - c.x, p.z - c.z) < THIN_HIDDEN) far = false;
        if (far) leave.push(c.id);
      }
      for (const id of leave) this.remove(id);
    }
    if (this.cars.size >= MAX_CARS) return;
    // each way by itself: cars that come from another town's graph (links.ts) would else fill the road with those that
    // drive away from there, and none would be made to drive there
    let roomThere = this.wantThere - this.goThere, roomBack = total - this.wantThere - (this.order.length - own - this.goThere);
    if (roomThere <= 0 && roomBack <= 0) return;
    const count: Map<number, number> = new Map<number, number>();
    for (const c of this.order) {
      if (isTownCar(c.id)) continue;
      const key = c.tile * 2 + this.fill.way[c.cur.lane];
      count.set(key, (count.get(key) ?? 0) + 1);
    }
    let made = 0;
    for (let w = 0; w < this.wantKey.length; w++) {
      const key = this.wantKey[w];
      if (made >= SPAWNS_PER_TICK || this.cars.size >= MAX_CARS || (roomThere <= 0 && roomBack <= 0)) return;
      if ((key % 2 == 1 ? roomThere : roomBack) <= 0) continue;
      if ((count.get(key) ?? 0) >= this.want[w]) continue;
      const pieces = this.fill.pieces.get(key);
      if (pieces === undefined) continue;
      const piece = pieces[Math.floor(this.random() * pieces.length) % pieces.length], lane = piece.lane;
      const path = P[lane];
      if (path.len < 12) continue;
      if (path.len > LONG && this.random() * TILE > piece.to - piece.from) continue;     // (hardly any on a stub of a lane in the corner of a tile)
      if (this.random() * densityOf(5) > carsOn(path, this.shares)) continue; // busier roads get more of the new cars
      // a car comes out of a side road's dead end, or out of a driveway or car park (a garage)
      // (not at a link node: cars come from the other town's graph there, links.ts)
      const source = piece.from == 0 && ((this.g.nodeDeg[path.start] == 1 && !this.g.nodeLink[path.start]) || (this.g.nodeGarage[path.start] && this.random() < 0.5));
      const from = Math.max(piece.from, 5), to = Math.min(piece.to, path.len - 5);
      if (!source && to <= from) continue;
      const s = source ? 3 : from + this.random() * (to - from);
      pointOn(this.g, lane, s, this.pt);
      const hidden = source ? SOURCE_HIDDEN : SPAWN_HIDDEN;
      if (this.seenAt(players, hidden)) continue;
      let free = this.freeAt(lane, s);
      // pulling out from a standstill: not in front of a car coming along
      if (source) for (const o of this.cars.values()) if (len2(o.x - this.pt.x, o.z - this.pt.z) < 40) free = false;
      if (!free) continue;
      const id = this.nextId;
      this.nextId = this.nextId >= this.idLast ? this.idFirst : this.nextId + 1;
      if (this.cars.has(id)) continue;
      const kind = Math.floor(this.random() * MODELS) * 16 + Math.floor(this.random() * COLOURS);
      const v = source ? 0 : this.startSpeed(path, s);
      this.add(id, kind, t, lane, s, v, source ? ACCEL : 0, source ? q(Math.min(path.speed * this.pace, 8)) : v);
      count.set(key, (count.get(key) ?? 0) + 1);
      if (key % 2 == 1) roomThere--; else roomBack--;
      made++;
    }
  }

  /** Whether a player is within `hidden` m of the place just looked up (pt). */
  private seenAt(players: Spot[], hidden: number): boolean {
    for (const p of players) if (len2(p.x - this.pt.x, p.z - this.pt.z) < hidden) return true;
    return false;
  }

  /** Whether there is room for a new car on `lane` at `s`: no level crossing, no car near. */
  private freeAt(lane: number, s: number): boolean {
    const gate = this.gatesOn.get(lane);
    if (gate !== undefined) for (const o of gate) if (Math.abs(o.s - s) < o.gate.line + 10) return false;
    // (nor before one that has its way through the junction ahead reserved)
    for (let k = this.rear[lane]; k >= 0; k = this.inFront[k]) {
      const o = this.order[k];
      if (Math.abs(o.cur.s - s) < 20 || (o.cur.s < s && o.holds.length > 0)) return false;
    }
    return true;
  }

  /** How fast a car that appears at `s` on `path` goes: slow enough to stop before its end (a junction it has not reserved yet). */
  private startSpeed(path: Path, s: number): number {
    return q(Math.min(path.speed * this.pace * 0.9, Math.sqrt(2 * 3 * Math.max(0, path.len - s - 8))));
  }

  /** The town's own cars that aren't there come, out of sight like any other: one of them a tick, so two never land in one place. */
  private spawnTown(t: number, players: Spot[]) {
    if (this.townLanes.length == 0) return;
    for (let id = TOWN_FIRST; id < TOWN_FIRST + TOWN_CARS; id++) {
      if (this.cars.has(id)) continue;
      for (let i = 0; i < TOWN_LOOKS; i++) {
        const lane = this.townLanes[Math.floor(this.random() * this.townLanes.length) % this.townLanes.length], path = this.g.paths[lane];
        const s = 5 + this.random() * (path.len - 10);
        pointOn(this.g, lane, s, this.pt);
        if (this.seenAt(players, SPAWN_HIDDEN) || !this.freeAt(lane, s)) continue;
        const v = this.startSpeed(path, s);
        this.add(id, TOWN_KIND, t, lane, s, v, 0, v);
        return;
      }
      return;
    }
  }

  private add(id: number, kind: number, t: number, lane: number, s: number, v: number, a: number, vt: number) {
    const seg: CarSeg = { id, t, lane, step: 0, s: q(s), v: q(v), a: q(a), vt: q(vt), kind };
    pointOn(this.g, lane, seg.s, this.pt);
    const car: Car = {
      id, kind, len: carLength(kind), seg,
      cur: { lane, step: 0, s: seg.s, prev: -1, ended: false }, segD: 0, v: seg.v,
      x: this.pt.x, z: this.pt.z, tile: tileKey(this.pt.x, this.pt.z), holds: [], holdSteps: [], propAt: -1,
      personAt: -1, stillAt: -1, why: W_NONE, by: -1, waitConn: -1, force: -1, over: null, trainAt: -1, hurryAt: -1, leave: false, ver: 1, toldVer: 0, toldTile: 0, mark: 0, routeAt: 0, route: [],
    };
    this.cars.set(id, car);
    this.issued++;
  }

  /** This graph's cars get ids `first`..`last` (links.ts idRange): a car handed over keeps its id. */
  ids(first: number, last: number) {
    this.idFirst = first; this.idLast = last;
    if (this.nextId < first || this.nextId > last) this.nextId = first;
  }

  /** The lanes that start at node `node` (out of a link node into this graph). */
  lanesFrom(node: number): number[] {
    const known = this.outOf.get(node);
    if (known !== undefined) return known;
    const out: number[] = [];
    const P = this.g.paths;
    for (let i = 0; i < P.length; i++) if (!P[i].conn && P[i].start == node) out.push(i);
    this.outOf.set(node, out);
    return out;
  }

  /** What lies just past link node `node` on this graph, for the other graph's cars coming to it (links.ts): the
   *  back of the nearest car on a lane out of it, or where to stop for someone in that lane; far and at the lane's
   *  speed when there is neither. */
  front(node: number): Beyond {
    const P = this.g.paths;
    const out: Beyond = { gap: 1e9, v: 0 };
    const lanes = this.lanesFrom(node);
    if (lanes.length == 0) return out;
    out.v = P[lanes[0]].speed * this.pace;
    for (const c of this.cars.values()) {
      if (lanes.indexOf(c.cur.lane) < 0) continue;
      const back = c.cur.s - c.len / 2;
      if (back < out.gap) { out.gap = back; out.v = c.v; }
    }
    for (const o of this.people) {
      if (len2(o.x - this.g.nodeX[node], o.z - this.g.nodeZ[node]) > 80) continue;
      // someone standing still in the road that long is waited out, as anywhere (waitedOut): the car comes on in; not a bus
      if (o.id >= 0 && this.crowd.stillFor(o) >= PERSON_WAIT) continue;
      for (const l of lanes) {
        project(P[l], o.x, o.z, this.pr);
        if (this.pr.d >= Math.max(CAR_HALF_WIDTH + wideOf(o), P[l].half)) continue;
        const at = this.pr.s - shortOf(o);
        if (at < out.gap) { out.gap = Math.max(at, 0); out.v = 0; }
      }
    }
    return out;
  }

  /** Takes on car `h`, handed over at link node `node` by the other town's graph, at server time `t`: on the lane out
   *  of the node, as far along as it went past the node, at its speed, with its id and kind. False (and the car is gone,
   *  as at any dead end) when there is no room for it there or this graph is full. */
  adopt(node: number, h: Handed, t: number): boolean {
    const lanes = this.lanesFrom(node);
    if (lanes.length == 0 || this.cars.size >= MAX_CARS || this.cars.has(h.id)) { this.refused++; return false; }
    const lane = lanes[0], len = carLength(h.kind);
    const s = Math.min(Math.max(h.over, 0), this.g.paths[lane].len - 1);
    for (const c of this.cars.values()) {
      if (c.cur.lane == lane && c.cur.s - c.len / 2 - (s + len / 2) < GAP) { this.refused++; return false; }
    }
    this.add(h.id, h.kind, Math.floor(t), lane, s, h.v, 0, h.v);
    this.adopted++;
    return true;
  }

  /** Puts car `id` (above 16777215, which spawned cars never use) on `lane` at `s`, cruising at `v` (tests). */
  place(id: number, kind: number, t: number, lane: number, s: number, v: number) {
    this.add(id, kind, Math.floor(t), lane, s, v, 0, v);
  }

  /** Per client: segments it hasn't heard (new or changed cars in its area) and cars it can drop. `clients`: every one
   *  there is, each time; one that was left out once is told everything anew. */
  batches(clients: Spot[]): CarBatch[] {
    const out: CarBatch[] = [];
    if (this.cars.size == 0 && this.left.length == 0) {
      if (this.toldId.length > 0) { this.toldId = []; this.toldAt = []; } // nobody knows of any car
      return out;
    }
    const changed: Car[] = [];
    const all: Car[] = [];
    for (const c of this.cars.values()) {
      all.push(c);
      if (c.ver != c.toldVer || c.tile != c.toldTile) changed.push(c);
    }
    const ids: number[] = [], ats: number[] = [];
    for (let i = 0; i < clients.length; i++) {
      const cl = clients[i];
      const k = tileKey(cl.x, cl.z);
      // the tile it was in when it was last told (-1: it knows nothing)
      const j = i < this.toldId.length && this.toldId[i] == cl.id ? i : this.toldId.indexOf(cl.id);
      const was = j >= 0 ? this.toldAt[j] : -1;
      ids.push(cl.id); ats.push(k);
      const list: CarSeg[] = [];
      const gone: number[] = [];
      for (const c of was == k ? changed : all) {
        const knows = was >= 0 && c.toldVer > 0 && tileDist(c.toldTile, was) <= INTEREST;
        if (tileDist(c.tile, k) > INTEREST) { if (knows) gone.push(c.id); }
        else if (!knows || c.ver != c.toldVer) list.push(c.seg);
      }
      if (was >= 0) for (const c of this.left) if (tileDist(c.tile, was) <= INTEREST) gone.push(c.id);
      if (list.length > 0 || gone.length > 0) out.push({ client: cl.id, list, gone });
    }
    for (const c of changed) { c.toldVer = c.ver; c.toldTile = c.tile; }
    if (this.left.length > 0) this.left = [];
    this.toldId = ids; this.toldAt = ats;
    return out;
  }

  /** A client left: forget what it knew. */
  forget(client: number) {
    const i = this.toldId.indexOf(client);
    if (i >= 0) { this.toldId.splice(i, 1); this.toldAt.splice(i, 1); }
  }
}
