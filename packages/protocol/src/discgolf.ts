// Disc golf (docs/design/games.md, AGENTS.md section 36): the discs, a course's holes as its board
// declares them in games.json, the messages and the score card. The server keeps the turns and the
// strokes (server/src/discgolf.velt); the thrower's client flies the disc (apps/client/src/discgolf/).
//
// Written as plain TypeScript that the Velt server compiles too (like games.ts).

/** A point on the ground, world metres. */
export type Spot = { x: number; z: number };

/** One hole of a course: the tee, the basket, the bends of a dogleg between (the line of play). */
export type CourseHole = { n: number; par: number; length: number; tee: Spot; basket: Spot; via?: Spot[] };

/** The six discs in every bag, from the slowest. */
export type DiscKind = 'putter' | 'mid' | 'turnmid' | 'fairway' | 'turndriver' | 'driver';
export const DISC_KINDS: DiscKind[] = ['putter', 'mid', 'turnmid', 'fairway', 'turndriver', 'driver'];

/**
 * A disc by its flight numbers, as on a real disc (apps/client/src/discgolf/flight.ts flies them):
 * `speed` 1..14 (how fast it wants to be thrown, and how little drag it has), `glide` 1..7 (lift),
 * `turn` +1..−5 (how far it rolls right while fast, for a right-handed backhand: negative turns),
 * `fade` 0..5 (how hard it hooks left as it slows). `type` its kind in Swedish, `colour` its plastic.
 */
export type DiscSpec = { kind: DiscKind; name: string; type: string; speed: number; glide: number; turn: number; fade: number; colour: string };

/** A disc of the bag by its kind (built here, not looked up: the server reads it under World's lock). */
export function discSpec(kind: string): DiscSpec | null {
  if (kind == 'putter') {
    return { kind: 'putter', name: 'Möckeln', type: 'Putter', speed: 2, glide: 3, turn: 0, fade: 1, colour: '#3c8dde' };
  }
  if (kind == 'mid') {
    return { kind: 'mid', name: 'Lilla Sjön', type: 'Midrange', speed: 5, glide: 5, turn: 0, fade: 1, colour: '#f2c14e' };
  }
  if (kind == 'turnmid') {
    return { kind: 'turnmid', name: 'Vinden', type: 'Midrange, svänger höger', speed: 5, glide: 5, turn: -2, fade: 0, colour: '#5bbf6a' };
  }
  if (kind == 'fairway') {
    return { kind: 'fairway', name: 'Haganäs', type: 'Fairway driver', speed: 7, glide: 5, turn: -1, fade: 2, colour: '#f08a3c' };
  }
  if (kind == 'turndriver') {
    return { kind: 'turndriver', name: 'Stormen', type: 'Driver, svänger höger', speed: 10, glide: 5, turn: -3, fade: 1, colour: '#9b6bd6' };
  }
  if (kind == 'driver') {
    return { kind: 'driver', name: 'Kroken', type: 'Driver, krokar vänster', speed: 12, glide: 4, turn: 0, fade: 3, colour: '#e8463a' };
  }
  return null;
}

/** How a disc is thrown: backhand, forehand (turn and fade the other way), or a putt (straight, slow). */
export type ThrowStyle = 'bh' | 'fh' | 'putt';

/** The fastest release (m/s) of each style: an arm doesn't throw a forehand as hard, nor a putt. */
export function armOf(style: string): number {
  if (style == 'bh') {
    return 24;
  }
  if (style == 'fh') {
    return 21.6;
  }
  if (style == 'putt') {
    return 12;
  }
  return 0;
}

/** Most a disc is tilted at release (radians): hyzer +, anhyzer −. */
export const GOLF_TILT = 0.85;

/** The wind on a hole: `v` m/s, `from` the degrees it blows from (0 north, 90 east). */
export type GolfWind = { v: number; from: number };

/** The strongest wind (m/s) a client may report for a hole... */
export const WIND_MOST = 14;
/** ...and how long (ms) the server waits for one before it picks a breeze of its own. */
export const WIND_WAIT_MS = 3000;
/** A course's shelter from the wind when its board doesn't say (the share of the town's wind on it). */
export const WIND_SHELTER = 0.6;
/** A round in which nobody has thrown for this many ms ends (someone left it standing). */
export const GOLF_IDLE_MS = 300000;
/** In a player's strokes: a hole played before they joined the round. */
export const MISSED = -1;

/** A whole-number hash, exact in doubles (the server and the client agree). */
function hash3(a: number, b: number, c: number): number {
  let h = (a * 73856093 + b * 19349663 + c * 83492791) % 2147483647;
  h = (h * 48271) % 2147483647;
  h = (h * 48271) % 2147483647;
  return h < 0 ? -h : h;
}

/**
 * The wind on hole `hole` of game `game`: the town's (`v` m/s from `from`°, as a client reported it;
 * v < 0 when nobody did: a breeze of 1..4 m/s), a little different on each hole (±25 % strength,
 * ±20°), times the course's `shelter`.
 */
export function holeWind(v: number, from: number, game: number, hole: number, shelter: number): GolfWind {
  const a = hash3(game, hole, 1) % 1000 / 1000;
  const b = hash3(game, hole, 2) % 1000 / 1000;
  const base = v < 0 ? 1 + 3 * a : Math.min(WIND_MOST, v);
  const dir = v < 0 ? b * 360 : from + (b - 0.5) * 40;
  const k = v < 0 ? 1 : 0.75 + 0.5 * a;
  return { v: Math.round(base * k * shelter * 10) / 10, from: Math.round(((dir % 360) + 360) % 360) };
}

/** A throw starts within this far (m) of the player's lie: you walk to your disc. */
export const GOLF_REACH = 4;
/** The thrower reports where the disc came to rest within this many ms of the throw... */
export const GOLF_LANDED_MS = 20000;
/** ...and the client gives a disc up that hasn't come to rest in this many ms. */
export const GOLF_LOST_MS = 15000;
/** No disc flies farther than this (m) from where it was thrown. */
export const GOLF_LONGEST = 170;
/** A disc farther than this (m) from the hole's line of play is off the course: a penalty stroke. */
export const GOLF_OUT = 60;
/** A disc "in the basket" lies within this far (m) of the basket's pole. */
export const GOLF_IN = 0.5;
/** A hole ends for a player after this many strokes; the card says this many. */
export const GOLF_MAX = 8;
/** The basket's chains catch a disc between these heights over the basket's ground, within CHAINS_R. */
export const CHAINS_LOW = 0.82;
export const CHAINS_HIGH = 1.36;
export const CHAINS_R = 0.32;
/** The tray's floor over the basket's ground: where a caught disc comes to rest. */
export const TRAY_Y = 0.6;

/** A throw: from where (the hand), how fast, which disc, tilted how (radians, + hyzer: curves left), thrown how. */
export type GolfThrow = { id: number; disc: DiscKind; style: ThrowStyle; x: number; y: number; z: number; vx: number; vy: number; vz: number; tilt: number; at: number };

/** One player on the card: strokes per hole so far, where their disc lies, whether it is in this hole's basket. */
/** `away`: dropped out (a reload, a lost connection): their seat is held for SEAT_HOLD_MS (games.ts) and their turn skipped. */
export type GolfPlayer = { id: number; name: string; strokes: number[]; x: number; y: number; z: number; done: boolean; away?: boolean };

/**
 * A round of disc golf as the server keeps it, sent to its players whenever it changes. `hole`
 * the index into the board's holes; `turn` whose throw it is (-1: nobody's, the round is over);
 * `flight` the throw in the air (null when none); `wind` the hole's (null until it is known: nobody
 * throws before); `winners` once the round is over. `v` counts the changes.
 */
export type GolfCard = { game: number; board: string; hole: number; turn: number; players: GolfPlayer[]; flight: GolfThrow | null; wind: GolfWind | null; over: boolean; winners: number[]; v: number };

/**
 * throw: the disc leaves the hand (`style` how); landed: where it came to rest (`basket`: in it;
 * `lost`: given up; `water`: it went into the water there: a penalty stroke, played from there);
 * wind: the town's wind as this client has it (`vx` m/s, `vz` the degrees it blows from), for a
 * hole that has none yet.
 */
export type GolfMsg = {
  type: 'golf'; action: 'throw' | 'landed' | 'wind'; disc: DiscKind; style: ThrowStyle;
  x: number; y: number; z: number; vx: number; vy: number; vz: number; tilt: number;
  basket: boolean; lost: boolean; water?: boolean;
};

/** The server's card for the players of a round. */
export type GolfCardMsg = { type: 'golf'; card: GolfCard };

/** The line of play of a hole: tee, bends, basket. */
export function lineOf(h: CourseHole): Spot[] {
  const out: Spot[] = [];
  out.push(h.tee);
  const via = h.via ?? [];
  for (const p of via) {
    out.push(p);
  }
  out.push(h.basket);
  return out;
}

/** How far (m) a point is from a hole's line of play. */
export function offLine(h: CourseHole, x: number, z: number): number {
  const line = lineOf(h);
  let best = 1e9;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i];
    const b = line[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz;
    let t = len2 > 0 ? ((x - a.x) * dx + (z - a.z) * dz) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const px = a.x + dx * t - x;
    const pz = a.z + dz * t - z;
    best = Math.min(best, Math.sqrt(px * px + pz * pz));
  }
  return best;
}

function finiteSpot(s: Spot): boolean {
  return s.x == s.x && s.x > -1e6 && s.x < 1e6 && s.z == s.z && s.z > -1e6 && s.z < 1e6;
}

/** A course's holes, or why they are refused. */
export function holesProblem(holes: CourseHole[]): string {
  if (holes.length == 0 || holes.length > 27) {
    return 'holes: 1..27';
  }
  for (let i = 0; i < holes.length; i++) {
    const h = holes[i];
    if (h.n != i + 1) {
      return `holes: hole ${i + 1} has n ${h.n}`;
    }
    if (!(h.par >= 2 && h.par <= 6 && h.length > 0 && h.length < 400)) {
      return `hole ${h.n}: par 2..6, length 1..400`;
    }
    const line = lineOf(h);
    for (const p of line) {
      if (!finiteSpot(p)) {
        return `hole ${h.n}: x, z numbers`;
      }
    }
  }
  return '';
}
