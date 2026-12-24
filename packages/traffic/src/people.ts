// The players as the traffic sees them, worked out once an update for every road graph: who is on foot,
// since when each has stood still, and the tiles round them where there are cars. Pure; Velt compiles it.
import { tileKey, keyTx, keyTy, len2, TILE_SPAN } from './graph.ts';

/** A player (or later a player's car), as the simulation sees it: where, and its velocity (m/s);
 *  `rides`: in a train (apps/client/src/trains/riding.ts), so seen from but never stopped for;
 *  `drives`: in a car of their own (anim DRIVE_ANIM, apps/client/src/taxi/), as long and wide as one. */
export type Spot = { id: number; x: number; z: number; vx: number; vz: number; rides?: boolean; drives?: boolean };

/** Tiles within this many tiles of a player have traffic. */
export const ACTIVE = 2;
/** m a player may shuffle about and still count as standing still */
const STILL_MOVE = 0.5;

/** Where a player stands still, since when (server ms), and whether a car has waited its full time for them there. */
type Still = { x: number; z: number; since: number; waited: boolean };
/** The tiles a road graph has lanes in, as a box of tile coordinates. */
export type TileBox = { x0: number; x1: number; y0: number; y1: number };

/** The box round the tiles `keys`. */
export function tileBox(keys: number[]): TileBox {
  const b: TileBox = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
  for (const k of keys) {
    const x = keyTx(k), y = keyTy(k);
    b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x);
    b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
  }
  return b;
}

/** Whether a way (x, z, x, z ...) has a point in `box`. */
export function goesInto(box: TileBox, way: number[]): boolean {
  for (let i = 0; i + 1 < way.length; i += 2) {
    const k = tileKey(way[i], way[i + 1]), x = keyTx(k), y = keyTy(k);
    if (x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1) return true;
  }
  return false;
}

export class People {
  /** every player, riders too: where cars may appear out of sight */
  all: Spot[] = [];
  /** those cars stop for */
  walkers: Spot[] = [];
  /** the tiles with traffic, the first player's first */
  active: Set<number> = new Set<number>();
  /** goes up when `active` changes */
  moves: number = 0;
  /** where the walkers are: every car looks at them all */
  walkX: number[] = [];
  walkZ: number[] = [];
  /** the same with the places on the buses after them, for the cars with a bus near */
  withBuses: Spot[] = [];
  withX: number[] = [];
  withZ: number[] = [];
  /** the way the buses drive in the next seconds (x, z, x, z ...): no car enters a junction there */
  busWay: number[] = [];
  /** the tiles with a bus in them or beside them */
  byBus: Set<number> = new Set<number>();
  private busTiles: number[] = [];
  private now: number = 0;
  private tiles: number[] = [];
  /** and which those are */
  private tileX: number[] = [];
  private tileY: number[] = [];
  private still: Map<number, Still> = new Map<number, Still>();

  /** The players at server time `t` (whole ms). `buses`: places along the buses (packages/buses road.ts), which cars
   *  stop for as for a player's car; they wake no tile up, and nobody sees by them. `busWay`: the way they drive next. */
  update(t: number, players: Spot[], buses: Spot[] = [], busWay: number[] = []) {
    this.now = t;
    this.busWay = busWay;
    this.all = players;
    const walkers: Spot[] = [];
    const tiles: number[] = [];
    const walkX: number[] = [], walkZ: number[] = [];
    for (const p of players) {
      if (!(p.rides ?? false)) { walkers.push(p); walkX.push(p.x); walkZ.push(p.z); }
      const k = tileKey(p.x, p.z);
      if (tiles.indexOf(k) < 0) tiles.push(k);
    }
    this.walkers = walkers;
    this.walkX = walkX;
    this.walkZ = walkZ;
    this.around(tiles);
    this.addBuses(buses);
    const seen: Set<number> = new Set<number>();
    for (const p of this.withBuses) {
      seen.add(p.id);
      const s = this.still.get(p.id);
      if (s === undefined || len2(p.x - s.x, p.z - s.z) > STILL_MOVE) this.still.set(p.id, { x: p.x, z: p.z, since: t, waited: false });
    }
    if (this.still.size == seen.size) return;
    const gone: number[] = [];
    for (const id of this.still.keys()) if (!seen.has(id)) gone.push(id);
    for (const id of gone) this.still.delete(id);
  }

  /** The buses on the active tiles, after the walkers. */
  private addBuses(buses: Spot[]) {
    this.withBuses = this.walkers;
    this.withX = this.walkX;
    this.withZ = this.walkZ;
    if (buses.length == 0) return;
    const all: Spot[] = [], xs: number[] = [], zs: number[] = [], tiles: number[] = [];
    for (const p of this.walkers) { all.push(p); xs.push(p.x); zs.push(p.z); }
    for (const p of buses) {
      const k = tileKey(p.x, p.z);
      if (!this.active.has(k)) continue;
      all.push(p); xs.push(p.x); zs.push(p.z);
      if (tiles.length == 0 || tiles[tiles.length - 1] != k) tiles.push(k);
    }
    this.beside(tiles);
    this.withBuses = all;
    this.withX = xs;
    this.withZ = zs;
  }

  /** `byBus` for buses in these tiles: worked out again only when one has gone from one to another. */
  private beside(tiles: number[]) {
    let same = tiles.length == this.busTiles.length;
    for (let i = 0; same && i < tiles.length; i++) same = tiles[i] == this.busTiles[i];
    if (same) return;
    this.busTiles = tiles;
    const by: Set<number> = new Set<number>();
    for (const k of tiles) {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) by.add(k + dx * TILE_SPAN + dy);
      }
    }
    this.byBus = by;
  }

  /** `active` for players in these tiles: worked out again only when somebody has gone from one to another. */
  private around(tiles: number[]) {
    let same = tiles.length == this.tiles.length;
    for (let i = 0; same && i < tiles.length; i++) same = tiles[i] == this.tiles[i];
    if (same) return;
    this.tiles = tiles;
    this.moves++;
    const active: Set<number> = new Set<number>(), xs: number[] = [], ys: number[] = [];
    for (const k of tiles) {
      xs.push(keyTx(k)); ys.push(keyTy(k));
      for (let dx = -ACTIVE; dx <= ACTIVE; dx++) {
        for (let dy = -ACTIVE; dy <= ACTIVE; dy++) active.add(k + dx * TILE_SPAN + dy);
      }
    }
    this.active = active;
    this.tileX = xs;
    this.tileY = ys;
  }

  /** Whether a bus is in or beside `box`. */
  busBy(box: TileBox): boolean {
    if (this.withBuses.length == this.walkers.length) return false;
    for (const k of this.busTiles) {
      const x = keyTx(k), y = keyTy(k);
      if (x >= box.x0 - 1 && x <= box.x1 + 1 && y >= box.y0 - 1 && y <= box.y1 + 1) return true;
    }
    return false;
  }

  /** ms player `p` has stood (nearly) still. */
  stillFor(p: Spot): number {
    const s = this.still.get(p.id);
    return s === undefined ? 0 : this.now - s.since;
  }

  /** Whether a car has waited its full time for player `p` where they stand (forgotten once they move). */
  waitedFor(p: Spot): boolean {
    const s = this.still.get(p.id);
    return s !== undefined && s.waited;
  }

  /** A car has waited its full time for player `p`, who stands still. */
  waitedOut(p: Spot) {
    const s = this.still.get(p.id);
    if (s !== undefined) s.waited = true;
  }

  /** Whether any tile in `box` may have traffic now. */
  near(box: TileBox): boolean {
    for (let i = 0; i < this.tileX.length; i++) {
      const x = this.tileX[i], y = this.tileY[i];
      if (x >= box.x0 - ACTIVE && x <= box.x1 + ACTIVE && y >= box.y0 - ACTIVE && y <= box.y1 + ACTIVE) return true;
    }
    return false;
  }
}
