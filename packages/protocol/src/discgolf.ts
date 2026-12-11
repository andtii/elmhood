// Disc golf (docs/design/games.md, AGENTS.md section 36): the discs, a course's holes as its board
// declares them in games.json, the messages and the score card. The server keeps the turns and the
// strokes (server/src/discgolf.velt); the thrower's client flies the disc (apps/client/src/discgolf/).
//
// Written as plain TypeScript that the Velt server compiles too (like games.ts).

/** A point on the ground, world metres. */
export type Spot = { x: number; z: number };

/** One hole of a course: the tee, the basket, the bends of a dogleg between (the line of play). */
export type CourseHole = { n: number; par: number; length: number; tee: Spot; basket: Spot; via?: Spot[] };

/** The three discs in every bag. */
export type DiscKind = 'driver' | 'mid' | 'putter';
export const DISC_KINDS: DiscKind[] = ['driver', 'mid', 'putter'];

/**
 * How a disc flies (apps/client/src/discgolf/flight.ts): `speed` its fastest release (m/s), `lift`
 * and `drag` its coefficients flying flat into the air, `turn` how far it rolls right while fast and `fade` left as it slows
 * (radians a second, for a right-handed backhand), `colour` its plastic.
 */
export type DiscSpec = { kind: DiscKind; name: string; speed: number; lift: number; drag: number; turn: number; fade: number; colour: string };

/** A disc of the bag by its kind (built here, not looked up: the server reads it under World's lock). */
export function discSpec(kind: string): DiscSpec | null {
  if (kind == 'driver') {
    return { kind: 'driver', name: 'Driver', speed: 27, lift: 0.05, drag: 0.05, turn: 0.08, fade: 1.2, colour: '#e8463a' };
  }
  if (kind == 'mid') {
    return { kind: 'mid', name: 'Midrange', speed: 22, lift: 0.12, drag: 0.07, turn: 0.05, fade: 0.8, colour: '#f2c14e' };
  }
  if (kind == 'putter') {
    return { kind: 'putter', name: 'Putter', speed: 18, lift: 0.18, drag: 0.1, turn: 0, fade: 0.6, colour: '#3c8dde' };
  }
  return null;
}

/** A throw starts within this far (m) of the player's lie: you walk to your disc. */
export const GOLF_REACH = 4;
/** The thrower reports where the disc came to rest within this many ms of the throw... */
export const GOLF_LANDED_MS = 20000;
/** ...and the client gives a disc up that hasn't come to rest in this many ms. */
export const GOLF_LOST_MS = 15000;
/** No disc flies farther than this (m) from where it was thrown. */
export const GOLF_LONGEST = 150;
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

/** A throw: from where (the hand), how fast, which disc, tilted how (radians, + hyzer: curves left). */
export type GolfThrow = { id: number; disc: DiscKind; x: number; y: number; z: number; vx: number; vy: number; vz: number; tilt: number; at: number };

/** One player on the card: strokes per hole so far, where their disc lies, whether it is in this hole's basket. */
export type GolfPlayer = { id: number; name: string; strokes: number[]; x: number; y: number; z: number; done: boolean };

/**
 * A round of disc golf as the server keeps it, sent to its players whenever it changes. `hole`
 * the index into the board's holes; `turn` whose throw it is (-1: nobody's, the round is over);
 * `flight` the throw in the air (null when none); `winners` once the round is over. `v` counts
 * the changes.
 */
export type GolfCard = { game: number; board: string; hole: number; turn: number; players: GolfPlayer[]; flight: GolfThrow | null; over: boolean; winners: number[]; v: number };

/** throw: the disc leaves the hand; landed: where it came to rest (`basket`: in it; `lost`: given up). */
export type GolfMsg = {
  type: 'golf'; action: 'throw' | 'landed'; disc: DiscKind;
  x: number; y: number; z: number; vx: number; vy: number; vz: number; tilt: number;
  basket: boolean; lost: boolean;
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
