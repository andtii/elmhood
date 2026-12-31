// Bicycles on the wire: who rides one, and where those stand that aren't at home in their stand.
// The server (server/src/bikes.velt) decides who gets on and keeps the list; a ridden bicycle is
// where its rider is, so nothing is sent while somebody rides.
//
// A bicycle's id is its home: the place in a stand where it lives. Places in stands have the same
// ids, so "bicycle 7 stands in place 9" is two numbers, and "at home" is the same number twice.
//
// Written as plain TypeScript that the Velt server compiles too (like bodies.ts).
import { TILE_BIAS, TILE_SPAN } from './bodies.ts';

/** How near (m) somebody has to be to get on a bicycle; the server takes it from BIKE_SLACK farther. */
export const BIKE_REACH = 2.2;
export const BIKE_SLACK = 4;
/** A loose bicycle goes home when nobody has been within BIKE_ALONE metres of it for so long (ms);
 *  one in another stand's place later. */
export const BIKE_ALONE = 70;
export const BIKE_HOME_AFTER = 180000;
export const BIKE_PARKED_HOME_AFTER = 1200000;
/** Most bicycles away from home at once: the one longest alone goes home for the next. */
export const MAX_BIKES = 200;
/** Getting on and off, at most every so often (ms). */
export const BIKE_EVERY = 250;

/** A bicycle away from home: `rider`: whose it is now (client id, 0: nobody's), `slot`: the place it
 *  stands in (0: on its kickstand). `slot` = `id`: it has come home (forget about it). */
export type Bike = {
  id: number; rider: number; slot: number; x: number; y: number; z: number; yaw: number;
  /** a taxi with friends of its driver in it: who sits on each of its seats (ALONG_SEATS; 0: nobody). Left out: nobody at all. */
  along?: number[];
  /** those of them who are to be let out: the driver's page brakes, theirs gets out once it stands */
  leaving?: number[];
  /** its driver takes nobody along now */
  shut?: boolean;
};

/** So many may ride along with a driver: beside them, behind them, and behind on the right (where a townsperson sits, so that one is filled last). */
export const ALONG_SEATS = 3;
/** One gets in while it goes no faster than this (m/s), within so far of its middle (m; the server allows BIKE_SLACK more). */
export const ALONG_SLOW = 2;
export const ALONG_REACH = 4;
/** Whoever is to be let out is out after so long (ms), whatever the driver's or their own page does. */
export const ALONG_OUT = 8000;
/** A question to a driver counts so long, and so does a yes (ms); after a no one doesn't ask them again for so long. */
export const ASK_MS = 20000;
export const ASK_AFTER_NO = 60000;
/** So many at most wait for one driver's answer. */
export const ASKS_MOST = 3;
/** Client -> server, about taxi `bike` that somebody drives. Whoever rides along: `in` (a friend of the driver's, or one they have
 *  said yes to, is in; anybody else has asked by it), `out` (now), `stop` (let me out). Its driver: `yes` or `no` to `who`, who
 *  asked; `put` rider `who` out (for as long as they drive), `shut` (take nobody), `open`. */
export type RideMsg = { type: 'ride'; action: 'in' | 'out' | 'stop' | 'yes' | 'no' | 'put' | 'shut' | 'open'; bike: number; who: number };
/** Server -> client. To the driver: `ask`, `who` wants to ride along. To whoever asked: `asked` (the driver has the question),
 *  then `yes` (get in: ASK_MS) or `no`; `who` is the driver. */
export type RideOutMsg = { type: 'ride'; what: 'ask' | 'asked' | 'yes' | 'no'; who: number; name: string };

/** Client -> server: get on bicycle `bike`, or leave the one ridden, in place `slot` or (0) loose. */
export type BikeMsg = { type: 'bike'; action: 'take' | 'leave'; bike: number; slot: number; x: number; y: number; z: number; yaw: number };
/** Server -> client: bicycles that changed (all that are away from home, for somebody new). */
export type BikesMsg = { type: 'bikes'; list: Bike[] };

const TILE = 250;
/** A place is told from another in its tile by the decimetre. */
const CELLS = 2500;
const PER_TILE = CELLS * CELLS;

/** The id of the place (and the bicycle that lives) at (x, z). */
export function bikeId(x: number, z: number): number {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(-z / TILE);
  const kx = Math.max(0, Math.min(CELLS - 1, Math.floor((x - tx * TILE) * 10)));
  const kz = Math.max(0, Math.min(CELLS - 1, Math.floor((z + (ty + 1) * TILE) * 10)));
  return ((tx + TILE_BIAS) * TILE_SPAN + (ty + TILE_BIAS)) * PER_TILE + kx * CELLS + kz;
}

/** A whole number that can be a place's id. */
export function isBikeId(id: number): boolean {
  return id >= 0 && id < TILE_SPAN * TILE_SPAN * PER_TILE && Math.floor(id) == id;
}

/** Where a place is, to the decimetre: x... */
export function bikeHomeX(id: number): number {
  const tile = Math.floor(id / PER_TILE);
  const k = id - tile * PER_TILE;
  return (Math.floor(tile / TILE_SPAN) - TILE_BIAS) * TILE + (Math.floor(k / CELLS) + 0.5) / 10;
}
/** ...and z. */
export function bikeHomeZ(id: number): number {
  const tile = Math.floor(id / PER_TILE);
  const k = id - tile * PER_TILE;
  const ty = tile - Math.floor(tile / TILE_SPAN) * TILE_SPAN - TILE_BIAS;
  return -(ty + 1) * TILE + (k - Math.floor(k / CELLS) * CELLS + 0.5) / 10;
}
