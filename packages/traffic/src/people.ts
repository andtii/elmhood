// The players as the traffic sees them, worked out once an update for every road graph: who is on foot,
// since when each has stood still, and the tiles round them where there are cars. Pure; Velt compiles it.
import { tileKey, keyTx, keyTy, len2, TILE_SPAN } from './graph.ts';

/** A player (or later a player's car), as the simulation sees it: where, and its velocity (m/s);
 *  `rides`: in a train (apps/client/src/trains/riding.ts), so seen from but never stopped for. */
export type Spot = { id: number; x: number; z: number; vx: number; vz: number; rides?: boolean };

/** Tiles within this many tiles of a player have traffic. */
export const ACTIVE = 2;
/** m a player may shuffle about and still count as standing still */
const STILL_MOVE = 0.5;

/** Where a player stood still from (server ms). */
type Still = { x: number; z: number; since: number };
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

export class People {
  /** every player, riders too: where cars may appear out of sight */
  all: Spot[] = [];
  /** those cars stop for */
  walkers: Spot[] = [];
  /** the tiles with traffic, the first player's first */
  active: Set<number> = new Set<number>();
  private now: number = 0;
  private tiles: number[] = [];
  private still: Map<number, Still> = new Map<number, Still>();

  /** The players at server time `t` (whole ms). */
  update(t: number, players: Spot[]) {
    this.now = t;
    this.all = players;
    const walkers: Spot[] = [];
    const tiles: number[] = [];
    const active: Set<number> = new Set<number>();
    for (const p of players) {
      if (!(p.rides ?? false)) walkers.push(p);
      const k = tileKey(p.x, p.z);
      if (tiles.indexOf(k) >= 0) continue;
      tiles.push(k);
      for (let dx = -ACTIVE; dx <= ACTIVE; dx++) {
        for (let dy = -ACTIVE; dy <= ACTIVE; dy++) active.add(k + dx * TILE_SPAN + dy);
      }
    }
    this.walkers = walkers;
    this.tiles = tiles;
    this.active = active;
    const seen: Set<number> = new Set<number>();
    for (const p of walkers) {
      seen.add(p.id);
      const s = this.still.get(p.id);
      if (s === undefined || len2(p.x - s.x, p.z - s.z) > STILL_MOVE) this.still.set(p.id, { x: p.x, z: p.z, since: t });
    }
    if (this.still.size == seen.size) return;
    const gone: number[] = [];
    for (const id of this.still.keys()) if (!seen.has(id)) gone.push(id);
    for (const id of gone) this.still.delete(id);
  }

  /** ms player `p` has stood (nearly) still. */
  stillFor(p: Spot): number {
    const s = this.still.get(p.id);
    return s === undefined ? 0 : this.now - s.since;
  }

  /** Whether any tile in `box` may have traffic now. */
  near(box: TileBox): boolean {
    for (const k of this.tiles) {
      const x = keyTx(k), y = keyTy(k);
      if (x >= box.x0 - ACTIVE && x <= box.x1 + ACTIVE && y >= box.y0 - ACTIVE && y <= box.y1 + ACTIVE) return true;
    }
    return false;
  }
}
