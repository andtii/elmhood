// A lake that lies in two of Lantmäteriet's squares. Their ground is put together from squares of 10 km, and in
// each a lake is flat, at the level it had there: Möckeln at 136.35 and 136.38 m west of x 3061 and at 136.93 m
// east of it, a straight step of 0.55 m down its middle. A lake has one level (build-lakes.ts), so the water of
// each such lake is brought to one here: the level most of it has. The land by it stays as it was measured; the
// game eases its banks down to the water itself (apps/client/src/world/water/lake.ts). Pure.
import { lakeDistance } from './ease.ts';

/** A lake whose squares have it less than this apart (m) is left as it was measured. */
export const APART = 0.1;
/** In the lake: ground no higher than this (m) over its highest level is water. */
export const CALM = 0.05;
/** Out from the map's shore, which isn't quite the measured one, and up its inlets: ground this near (m) to the
 *  lake's level in its square is its water too, as far as SHORE (m). */
export const FLAT = 0.02, SHORE = 200;
/** A square with fewer of a lake's pixels than this says nothing of its level there. */
const FEW = 20;

export type SplitLake = { level: number; top: number; squares: Map<string, number>; px: readonly [number, number][] };
type Height = (x: number, z: number) => number;

/** The lakes that lie at levels more than APART apart in the squares they lie in: the level in each
 *  (the height most of its pixels there have, to the centimetre), and the one most of the lake has.
 *  `lakes`: the middles of each one's pixels (lakeShapes); `square`: the name of the square a point lies in. */
export function splitLakes(lakes: readonly (readonly [number, number][])[], height: Height, square: (x: number, z: number) => string): SplitLake[] {
  const out: SplitLake[] = [];
  for (const px of lakes) {
    const counts = new Map<string, Map<number, number>>();
    for (const [x, z] of px) {
      const k = square(x, z), cm = Math.round(height(x, z) * 100);
      let c = counts.get(k);
      if (!c) counts.set(k, c = new Map());
      c.set(cm, (c.get(cm) ?? 0) + 1);
    }
    const squares = new Map<string, number>(), all: [level: number, n: number][] = [];
    for (const [k, c] of counts) {
      const n = [...c.values()].reduce((a, b) => a + b, 0);
      if (n < FEW) continue;
      const cm = [...c].reduce((a, b) => (b[1] > a[1] || (b[1] === a[1] && b[0] < a[0]) ? b : a))[0];
      squares.set(k, cm / 100);
      all.push([cm / 100, n]);
    }
    all.sort((a, b) => a[0] - b[0]);
    if (!all.length || all.at(-1)![0] - all[0]![0] <= APART) continue;
    // the level that the middle pixel of them all has
    let half = all.reduce((s, [, n]) => s + n, 0) / 2, level = all[0]![0];
    for (const [l, n] of all) { level = l; if ((half -= n) <= 0) break; }
    out.push({ level, top: all.at(-1)![0], squares, px });
  }
  return out;
}

/** `height` with the water of each of `lakes` at its one level. */
export function levelLakes(height: Height, lakes: readonly SplitLake[], square: (x: number, z: number) => string): Height {
  const at = lakes.map((l) => ({ l, far: lakeDistance(l.px, SHORE) }));
  return (x, z) => {
    const h = height(x, z);
    for (const { l, far } of at) {
      const d = far(x, z);
      // in the lake all that isn't land is water (between two squares the heights run from one level to the other)
      if (d === 0 ? h <= l.top + CALM : d < Infinity && Math.abs(h - (l.squares.get(square(x, z)) ?? NaN)) <= FLAT) return l.level;
    }
    return h;
  };
}
