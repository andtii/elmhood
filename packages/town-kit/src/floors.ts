// A building's floor is laid by the measured ground, the highest along its walls, but the ground one sees goes in straight lines
// between points five metres apart, and where the land bends it runs over that: a garage with its door's foot in the grass. So where
// a tile is loaded such a floor is raised to the ground as it is drawn. Pure.
import { sampleGrid as inTile } from '../../protocol/src/gridHeight.ts';
import { sampleGrid, type Past } from '../../protocol/src/pastEdge.ts';
import type { GenBuilding, GenTile } from './types.ts';

/** Ground this far over a floor (m) hides no more than the plinth, and is let be. */
export const SUNK = 0.3;
/** How far over the ground the pipeline lays a floor, and the lowest walls a raised one leaves (m). */
const OVER = 0.05, LOW = 2.2;
/** How deep its walls go under its lowest ground (m; massing.ts SINK), but for a little to spare. */
const WALLS_IN = 0.5;
const r2 = (v: number) => Math.round(v * 100) / 100;

type Ground = GenTile['terrain'][0] & { past?: Past };

/** The highest drawn ground along the walls, and the lowest. */
function groundBy(b: GenBuilding, terrain: Ground, height: (g: Ground, x: number, z: number) => number): [number, number] {
  let hi = -Infinity, lo = Infinity;
  b.footprint.forEach((p, i) => {
    const q = b.footprint[(i + 1) % b.footprint.length]!, n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])));
    for (let k = 0; k < n; k++) { const y = height(terrain, p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n); hi = Math.max(hi, y); lo = Math.min(lo, y); }
  });
  return [hi, lo];
}

/** The buildings with no floor deep in the ground as drawn; `keep`: those whose floor is somebody's own (drawn by hand). One laid by
 *  what was seen of it (`foot`, tile-looks.ts) stays. Measured eaves stay where they were measured. */
export function floorsUp(list: readonly GenBuilding[], terrain: GenTile['terrain'][0], keep: (id: string) => boolean): GenBuilding[] {
  return list.map((b) => {
    if (keep(b.id)) return b;
    // one that reaches over its tile's edge goes by the ground there too. What is asked for of that comes with the client, so where none of it
    // counts it is only looked at (pastEdge.ts `peek`)
    const { step, n, origin: [x0, z0], past }: Ground = terrain, far = step * (n - 1), over = past && b.footprint.some(([x, z]) => x < x0 || z < z0 || x > x0 + far || z > z0 + far);
    const counts = ([hi, lo]: [number, number]) => hi - b.base > SUNK || (b.ground ?? b.base) - WALLS_IN > lo;
    let by = groundBy(b, terrain, inTile);
    if (over) {
      const peek = past.peek ?? past.get;
      if (!counts(by) && !counts(groundBy(b, { ...terrain, past: { get: (k) => peek.call(past, k) } }, sampleGrid))) return b;
      by = groundBy(b, terrain, sampleGrid);
    }
    const [hi, lo] = by, up = hi - b.base;
    // (its walls go on down into the ground where that lies lower than the pipeline measured it)
    if ((b.ground ?? b.base) - WALLS_IN > lo) b = { ...b, ground: r2(lo) };
    if (b.foot !== undefined) return b;
    if (!(up > SUNK)) return b;
    const base = r2(b.base + up + OVER);
    return { ...b, base, height: b.heightSource === 'laser' ? Math.max(Math.min(LOW, b.height), r2(b.height + b.base - base)) : b.height };
  });
}
