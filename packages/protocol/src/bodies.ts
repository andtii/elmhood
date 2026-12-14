// Physics bodies on the wire (loose props now; docs/design/physics.md "Wire format"). Every
// message about a body is flat: ids, a sequence number and numbers, no nested objects, no
// strings beyond the message type. Units and ranges are fixed here so a later binary encoding
// can quantise each field without changing the game code: only this module knows how bodies are
// written.
//
// Written as plain TypeScript that the Velt server compiles too (like trainSample.ts).
//
//   field          unit       range                          binary later
//   id             -          0 .. 2^24-1 (tile 8+8, index 8)   u24
//   owner          client id  0 = nobody                     u16
//   seq            -          0 .. 2^32-1, wraps             u16 delta
//   x, y, z        m (world)  BOUNDS                         mm in bounds (23/19/23 bit)
//   qx qy qz qw    unit quaternion                           smallest-three, 3 x 10 bit + 2
//   vx vy vz       m/s        |v| <= MAX_SPEED               cm/s, 13 bit
//   wx wy wz       rad/s      |w| <= MAX_SPIN                0.01 rad/s, 14 bit
//   sleep          0 | 1                                     1 bit

/** World box every body stays in: the region (town/region.json, and what it once was southwards: x -28..24 km,
 *  z -15..30 km) plus a margin; its towns have loose props too. */
export const BOUNDS = { minX: -28500, maxX: 24500, minY: 0, maxY: 400, minZ: -15500, maxZ: 30500 };

/** A tile coordinate is biased into 8 bits, -128..127 (±32 km: the whole region), and a body's
 *  index in its tile into 8 more, so an id fits 24 bits. Ids, keys and places that name a tile
 *  (props here, bicycles in bikes.ts, traffic's tileKey) all use this one range. */
export const TILE_BIAS = 128;
export const TILE_SPAN = 256;
/** Most bodies one tile can name (a tile spawns at most 40: physics/props/spawn.ts). */
export const PER_TILE_IDS = 256;

/** Body id of the `k`th prop a tile spawns. Throws outside the range, so a build that would
 *  give a prop an id it can't have stops there, not in the game. */
export function propId(tx: number, ty: number, k: number): number {
  if (tx < -TILE_BIAS || tx >= TILE_BIAS || ty < -TILE_BIAS || ty >= TILE_BIAS || k < 0 || k >= PER_TILE_IDS || Math.floor(k) != k) {
    throw new Error(`prop id out of range: tile ${tx},${ty}, index ${k}`);
  }
  return ((tx + TILE_BIAS) * TILE_SPAN + (ty + TILE_BIAS)) * PER_TILE_IDS + k;
}
/** The tile a body id was spawned in, east... */
export function propTileX(id: number): number { return Math.floor(id / (TILE_SPAN * PER_TILE_IDS)) - TILE_BIAS; }
/** ...north, */
export function propTileY(id: number): number { return Math.floor(id / PER_TILE_IDS) % TILE_SPAN - TILE_BIAS; }
/** ...and its index there. */
export function propIndex(id: number): number { return id % PER_TILE_IDS; }
/** Fastest a loose body may move (m/s): a hard kick is ~15. */
export const MAX_SPEED = 40;
/** Fastest a body may spin (rad/s). */
export const MAX_SPIN = 50;
/** Most bodies in one message, and most owned by one client at once. */
export const MAX_LIST = 32;
export const MAX_OWNED = 24;
/** Most body messages (claims + updates + releases) a client may send per second. */
export const MAX_RATE = 30;
/** A new claim wins over the current owner once it has held the body this long (ms). */
export const HOLD_MS = 300;
/** An owner silent this long (ms) has lost the body to any claimant. */
export const SILENT_MS = 1000;

/** One body's state, as sent by its owner. */
export type Body = {
  id: number; seq: number;
  x: number; y: number; z: number;
  qx: number; qy: number; qz: number; qw: number;
  vx: number; vy: number; vz: number;
  wx: number; wy: number; wz: number;
  sleep: number;
};

/** One body's state as the server relays it: with its owner (0 = nobody). */
export type BodyOut = {
  id: number; seq: number; owner: number;
  x: number; y: number; z: number;
  qx: number; qy: number; qz: number; qw: number;
  vx: number; vy: number; vz: number;
  wx: number; wy: number; wz: number;
  sleep: number;
};

/** Client -> server body messages. */
export type ClaimMsg = { type: 'claim'; id: number };
export type BodiesMsg = { type: 'bodies'; list: Body[] };
export type ReleaseMsg = { type: 'release'; list: Body[] };

/** Server -> client body messages. */
export type BodiesOutMsg = { type: 'bodies'; list: BodyOut[] };
export type OwnMsg = { type: 'own'; id: number; owner: number };
export type DenyMsg = { type: 'deny'; id: number; owner: number };

const r = (v: number, k: number) => Math.round(v * k) / k;

/**
 * A body state rounded to what the wire carries (mm, 1e-4 per quaternion component, cm/s,
 * 0.01 rad/s), with the quaternion normalised and its w made non-negative (one sign per rotation).
 */
export function quantize(b: Body): Body {
  let l = Math.hypot(b.qx, b.qy, b.qz, b.qw);
  if (!(l > 0)) l = 1;
  const s = b.qw < 0 ? -1 / l : 1 / l;
  return {
    id: b.id, seq: b.seq,
    x: r(b.x, 1000), y: r(b.y, 1000), z: r(b.z, 1000),
    qx: r(b.qx * s, 10000), qy: r(b.qy * s, 10000), qz: r(b.qz * s, 10000), qw: r(b.qw * s, 10000),
    vx: r(b.vx, 100), vy: r(b.vy, 100), vz: r(b.vz, 100),
    wx: r(b.wx, 100), wy: r(b.wy, 100), wz: r(b.wz, 100),
    sleep: b.sleep ? 1 : 0,
  };
}

export function claimMsg(id: number): ClaimMsg { return { type: 'claim', id }; }
export function bodiesMsg(list: Body[]): BodiesMsg { return { type: 'bodies', list: list.map(quantize) }; }
export function releaseMsg(list: Body[]): ReleaseMsg { return { type: 'release', list: list.map(quantize) }; }

/** Is sequence number `a` newer than `b`? (32-bit, wrap-aware: within half the range ahead.) */
export function newerSeq(a: number, b: number): boolean {
  const d = (a - b) % 4294967296;
  const w = d < 0 ? d + 4294967296 : d;
  return w > 0 && w < 2147483648;
}

/** The next sequence number after `s`. */
export function nextSeq(s: number): number {
  return s >= 4294967295 ? 0 : s + 1;
}

function finite(v: number): boolean {
  return v == v && v > -1e9 && v < 1e9;
}

/**
 * Why a body state is not acceptable on its own (bad numbers, out of the world, too fast,
 * not a rotation), or '' when it is fine. `id` must be a 24-bit body id.
 */
export function bodyProblem(b: Body): string {
  if (!(b.id >= 0 && b.id < 16777216 && Math.floor(b.id) == b.id)) return 'bad body id';
  if (!(b.seq >= 0 && b.seq <= 4294967295 && Math.floor(b.seq) == b.seq)) return 'bad seq';
  const nums = [b.x, b.y, b.z, b.qx, b.qy, b.qz, b.qw, b.vx, b.vy, b.vz, b.wx, b.wy, b.wz];
  for (const v of nums) if (!finite(v)) return 'bad numbers';
  if (b.x < BOUNDS.minX || b.x > BOUNDS.maxX || b.y < BOUNDS.minY || b.y > BOUNDS.maxY || b.z < BOUNDS.minZ || b.z > BOUNDS.maxZ) return 'outside the world';
  if (Math.hypot(b.vx, b.vy, b.vz) > MAX_SPEED) return 'too fast';
  if (Math.hypot(b.wx, b.wy, b.wz) > MAX_SPIN) return 'spinning too fast';
  const l = Math.hypot(b.qx, b.qy, b.qz, b.qw);
  if (l < 0.9 || l > 1.1) return 'not a rotation';
  if (b.sleep != 0 && b.sleep != 1) return 'bad sleep flag';
  return '';
}

/**
 * Could a body have moved from `a` to `b` in `dtMs` ms? Allows MAX_SPEED plus 2 m of slack (late
 * packets, a kick right after the last update). '' when fine.
 */
export function moveProblem(a: Body, b: Body, dtMs: number): string {
  const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  const dt = Math.max(0, dtMs) / 1000;
  return d > MAX_SPEED * dt + 2 ? 'moved too far' : '';
}
