// A building's floor is laid by the measured ground, the highest along its walls, but the ground one sees goes in straight lines
// between points five metres apart, and where the land bends it runs over that: a garage with its door's foot in the grass. So where
// a tile is loaded such a floor is raised to the ground as it is drawn. Pure.
import { sampleGrid } from '../../protocol/src/gridHeight.ts';
import type { GenBuilding, GenTile } from './types.ts';

/** Ground this far over a floor (m) hides no more than the plinth, and is let be. */
export const SUNK = 0.3;
/** How far over the ground the pipeline lays a floor, and the lowest walls a raised one leaves (m). */
const OVER = 0.05, LOW = 2.2;
const r2 = (v: number) => Math.round(v * 100) / 100;

/** The highest drawn ground along the walls. */
function highest(b: GenBuilding, terrain: GenTile['terrain'][0]): number {
  let hi = -Infinity;
  b.footprint.forEach((p, i) => {
    const q = b.footprint[(i + 1) % b.footprint.length]!, n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])));
    for (let k = 0; k < n; k++) hi = Math.max(hi, sampleGrid(terrain, p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n));
  });
  return hi;
}

/** The buildings with no floor deep in the ground as drawn; `keep`: those whose floor is somebody's own (drawn by hand). One laid by
 *  what was seen of it (`foot`, tile-looks.ts) stays. Measured eaves stay where they were measured. */
export function floorsUp(list: readonly GenBuilding[], terrain: GenTile['terrain'][0], keep: (id: string) => boolean): GenBuilding[] {
  return list.map((b) => {
    if (b.foot !== undefined || keep(b.id)) return b;
    const up = highest(b, terrain) - b.base;
    if (!(up > SUNK)) return b;
    const base = r2(b.base + up + OVER);
    return { ...b, base, height: b.heightSource === 'laser' ? Math.max(Math.min(LOW, b.height), r2(b.height + b.base - base)) : b.height };
  });
}
