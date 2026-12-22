// Where a building stands against a house's wall, the shader's windows go by the wall's bays all the same, and the
// other's wall would cut through one of them. That window isn't drawn: the wall's own boards or bricks there, over
// its plinth. One wholly behind the other building is hidden anyhow, and the front door's bay stays. Pure.
import { bayWidth, ringArea } from './facade.ts';
import { BROADEST } from './window-life.ts';
import type { XZ } from './types.ts';

/** A window of the ground floor on a house is at most this much to each side of its bay's middle, casing and all (m):
 *  window-life.ts and `casing` in building-material.ts. */
const HALF = BROADEST / 2 + 0.1;
/** So far before the wall it is looked for (m), every so far along it. */
const BEFORE = 0.12, STEP = 0.1;

/** A stretch of a wall without windows: from and to, along it (m). */
export type Bare = readonly [number, number];

/** The bays whose window something cuts through, by the index of their wall in `ring`. `against`: whether a building as high as a
 *  window stands at a point; `door`: the front door's wall and how far along it the door is; `skip`: walls without such windows. */
export function cutWindows(ring: readonly XZ[], style: number, against: (x: number, z: number) => boolean, door?: { edge: number; at: number }, skip?: ReadonlySet<number>): Map<number, Bare[]> {
  const out = new Map<number, Bare[]>(), s = Math.sign(ringArea(ring));
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length]!, L = Math.hypot(bx - ax, bz - az);
    if (L < 1.5 || skip?.has(i)) return;
    const ux = (bx - ax) / L, uz = (bz - az) / L, bays = Math.max(1, Math.floor(L / bayWidth(style) + 0.5)), bay = L / bays, half = Math.min(HALF, bay / 2);
    const list: Bare[] = [];
    for (let k = 0; k < bays; k++) {
      if (door?.edge === i && Math.floor(door.at / bay) === k) continue;
      const c = (k + 0.5) * bay, n = Math.round((2 * half) / STEP);
      let on = 0;
      for (let j = 0; j <= n; j++) { const a = c - half + (2 * half * j) / n; if (against(ax + ux * a + uz * s * BEFORE, az + uz * a - ux * s * BEFORE)) on++; }
      if (on > 0 && on <= n) list.push([k * bay, (k + 1) * bay]);
    }
    if (list.length) out.set(i, list);
  });
  return out;
}
