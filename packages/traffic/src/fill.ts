// Where a graph's cars are to be: for each tile and each way (Fill.way) the pieces of lane in it, and how many cars they
// have at full traffic. A lane counts in the tile its middle lies in; but out in the country one is up to 10 km long, and a long
// one counts in every tile it runs through, or a crowd would drive at its middle and nobody anywhere else. Only the server's simulation needs it. Pure.
import { len2, tileKey, type Graph, type Path } from './graph.ts';
import { carsOn, COUNTRY } from './share.ts';

/** `lane` from `from` to `to` (m along it): the part of it in one tile. */
export type Piece = { lane: number; from: number; to: number };
/** By tile key × 2 + way. `load`: cars at full traffic. `way`: of each path of the graph, 0 or 1, which way it goes. */
export type Fill = { pieces: Map<number, Piece[]>; load: Map<number, number>; way: number[] };

/** Which way a path goes: 1 for one half of the compass, 0 for the other (slanted, so that no road straight north or east lies on
 *  the line), so out in the country never the same for the two lanes of a road. In Älmhult the cars both ways are counted together (0):
 *  its streets are full enough, and none of them goes on into another town. */
function wayOf(p: Path): number {
  const n = p.xs.length - 1, mid = Math.floor(p.xs.length / 2);
  return len2(p.xs[mid], p.zs[mid]) > COUNTRY && p.xs[n] - p.xs[0] + 0.41 * (p.zs[n] - p.zs[0]) > 0 ? 1 : 0;
}

function put(f: Fill, key: number, piece: Piece, perM: number) {
  const had = f.pieces.get(key);
  if (had === undefined) f.pieces.set(key, [piece]); else had.push(piece);
  f.load.set(key, (f.load.get(key) ?? 0) + (piece.to - piece.from) * perM);
}

/** A lane longer than this counts in every tile it runs through (m), and its tile is looked up so often along it (m). */
export const LONG = 500;
const LOOK = 10;

/** `shares`: the share of cars its roads have (share.ts; none: all). */
export function fillOf(g: Graph, shares: number[]): Fill {
  const f: Fill = { pieces: new Map<number, Piece[]>(), load: new Map<number, number>(), way: [] };
  for (let lane = 0; lane < g.paths.length; lane++) {
    const p = g.paths[lane], way = wayOf(p);
    f.way.push(way);
    if (p.conn) continue;
    const perM = carsOn(p, shares) / 1000;
    if (p.len <= LONG) {
      put(f, p.tile * 2 + way, { lane, from: 0, to: p.len }, perM);
      continue;
    }
    const n = Math.max(1, Math.ceil(p.len / LOOK)), step = p.len / n;
    let tile = -1, from = 0, at = 0;
    for (let i = 0; i <= n; i++) {
      let here = -1;
      if (i < n) {
        const s = (i + 0.5) * step;
        while (at + 2 < p.cum.length && p.cum[at + 1] < s) at++;
        const l = p.cum[at + 1] - p.cum[at], u = l > 0 ? (s - p.cum[at]) / l : 0;
        here = tileKey(p.xs[at] + (p.xs[at + 1] - p.xs[at]) * u, p.zs[at] + (p.zs[at + 1] - p.zs[at]) * u);
      }
      if (here == tile) continue;
      if (tile >= 0) {
        put(f, tile * 2 + way, { lane, from, to: i * step }, perM);
        from = i * step;
      }
      tile = here;
    }
  }
  return f;
}
