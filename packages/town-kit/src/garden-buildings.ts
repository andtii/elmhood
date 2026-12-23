// The garages, carports and sheds that stand there in life but are on no map: a line in looks.ts says them (`garden.buildings`), and as the tile
// loads they are put among its buildings, before anything reads those. From there on they are as any the map has, with a line of their own: drawn,
// solid, seen from afar, gone round, kept off. Pure, tested.
import { sampleGrid } from '../../protocol/src/pastEdge.ts';
import { r2 } from '../../protocol/src/num.ts';
import { frontOf, towards } from './front-frame.ts';
import type { SeenBuilding } from './looks-garden.ts';
import type { HouseLooks, TileLook } from './tile-looks.ts';
import type { GenBuilding, GenTile, XZ } from './types.ts';

/** How far its floor lies over the highest ground under it, as the pipeline lays one (m); and its walls where nobody said (m). */
const OVER = 0.05, WALLS = { garage: 2.4, carport: 2.3, shed: 2.1 };
/** Its walls are at least so high over the floor (m). */
const LEAST = 1.8;
const TURN = { front: 0, right: 270, back: 180, left: 90 } as const;
/** The id of the so-manieth of a house's. */
export const besideId = (house: string, i: number) => `${house}+${i + 1}`;
export const isBeside = (id: string) => id.includes('+');

function stand(b: GenBuilding, front: number, s: SeenBuilding, i: number, terrain: GenTile['terrain'][0]): { b: GenBuilding; look: TileLook } {
  const f = frontOf(b, ...(({ nx, nz }) => [nx, nz] as const)(towards(front, { nx: Math.cos(b.obb.angle), nz: Math.sin(b.obb.angle) })));
  const [a0, a1] = [Math.min(...s.along), Math.max(...s.along)], [o0, o1] = [Math.min(...s.out), Math.max(...s.out)], W = a1 - a0, D = o1 - o0;
  const ring = ([[a0, o1], [a1, o1], [a1, o0], [a0, o0]] as const).map(([a, o]): XZ => { const [x, z] = f.at(a, o); return [r2(x), r2(z)]; });
  let hi = -Infinity, lo = Infinity;
  const n = Math.ceil(Math.max(W, D));
  for (let k = 0; k <= n; k++) for (let j = 0; j <= n; j++) { const y = sampleGrid(terrain, ...f.at(a0 + (W * k) / n, o0 + (D * j) / n)); hi = Math.max(hi, y); lo = Math.min(lo, y); }
  const { is, along: _a, out: _o, h, faces = 'front', ridge, ...look } = s, shape = s.roofShape ?? 'flat', [cx, cz] = f.at((a0 + a1) / 2, (o0 + o1) / 2);
  // (its walls' height is over the ground before its door, as one sees it)
  const before = sampleGrid(terrain, ...f.at(faces === 'left' ? a0 : faces === 'right' ? a1 : (a0 + a1) / 2, faces === 'front' ? o1 : faces === 'back' ? o0 : (o0 + o1) / 2)), base = r2(hi + OVER);
  // (its long axis; the ridge along it, or as it was seen)
  const across = Math.atan2(f.nz, f.nx), along = Math.atan2(-f.nx, f.nz), long = W >= D ? along : across, wid = Math.min(W, D), way = (Math.atan2(f.nx, -f.nz) * 180) / Math.PI;
  return {
    b: {
      id: besideId(b.id, i), kind: is, footprint: ring, base, ground: r2(lo), height: r2(Math.max(LEAST, before + (h ?? WALLS[is]) - base)), levels: 1, roof: { shape, height: shape === 'flat' ? 0 : s.roofHeight ?? r2(Math.min(2, wid * 0.26)), ...(shape !== 'flat' && { ridge: long }) },
      // (what was said of it is so: nobody guesses its height)
      heightSource: 'osm', rect: 1, obb: { cx: r2(cx), cz: r2(cz), angle: long, len: Math.max(W, D), wid }, area: r2(W * D),
    },
    // (its floor lies by the ground before it, as a drive meets it, not by the highest)
    look: { ...look, plain: is, ...(is !== 'carport' && { plinth: 0.1 }), front: (way + TURN[faces] + 360) % 360, ...(shape !== 'flat' && ridge && { ridge: (way + (ridge === 'out' ? 0 : 90) + 360) % 360 }) },
  };
}

/** A tile's buildings and its lines with those in them; the very same when no line says any. */
export function gardenBuildings(list: readonly GenBuilding[], looks: HouseLooks | undefined, terrain: GenTile['terrain'][0]): { list: readonly GenBuilding[]; looks: HouseLooks | undefined } {
  const more = !looks ? [] : list.flatMap((b) => { const l = looks[b.id]; return l?.front === undefined ? [] : (l.garden?.buildings ?? []).map((s, i) => stand(b, l.front!, s, i, terrain)); });
  return more.length ? { list: [...list, ...more.map((m) => m.b)], looks: { ...looks, ...Object.fromEntries(more.map((m) => [m.b.id, m.look])) } } : { list, looks };
}
