// The big gate of a barn nobody has said more of: two leaves of boards with white frames and braces, in a gable or in the middle of a long
// wall, where one can drive up to it, and a second one in a long barn. All from the building's id. Used by block-details.ts.
import { Color } from 'three';
import type { GenBuilding } from './types.ts';
import { chance } from './house-look.ts';
import type { Around, WorksWall } from './works-details.ts';

const WHITE = new Color('#e6e4dc'), DARK = new Color('#2c2f31');
/** So much room (m) there is before one, and so far its ground lies from the floor at most: under it a ramp goes up. */
const ROOM = 7, DOWN = 1.5, UP = 0.35;

export type BarnGate = { e: WorksWall; a: number; hw: number; h: number };

/** Where its gates are: clear of its small door, `at` along wall `door`. */
export function barnGates(b: GenBuilding, walls: readonly WorksWall[], door: WorksWall | undefined, at: number, { free, rise }: Around): BarnGate[] {
  if (b.area < 100 || b.height < 2.6) return [];
  const hw = b.area < 220 ? 1.4 : 1.8, h = Math.min(hw * 2, b.height - 0.35), out: BarnGate[] = [], gables = chance(b.id, 'gategable') < 0.5;
  const place = (e: WorksWall) => {
    const a = [0.5, 0.36, 0.64, 0.22, 0.78].map((k) => e.L * k).find((q) => q > hw + 0.4 && q < e.L - hw - 0.4 && (e !== door || Math.abs(q - at) > hw + 0.9) && [-hw, 0, hw].every((s) => free(e, q + s, 1.5) && free(e, q + s, ROOM / 2) && free(e, q + s, ROOM)));
    const g = a === undefined ? 0 : rise(e, a);
    return a === undefined || g < -DOWN || g > UP ? undefined : { e, a, hw, h };
  };
  for (const e of walls.filter((q) => q.L > 5).sort((p, q) => (gables ? 1 : -1) * (p.L - q.L))) {
    if (out.length && (b.area < 450 || out.length > 1 || out[0]!.e.L > 12 === e.L > 12)) continue;
    const g = place(e);
    if (g) out.push(g);
  }
  return out;
}

/** One gate drawn, flat but for its frame; its foot where the ground is higher than the floor. */
export function barnGate({ e: { w }, a, hw, h }: BarnGate, g: number, wall: Color) {
  const y = Math.max(0.02, g + 0.03), leaf = wall.clone().multiplyScalar(0.8), o = 0.1;
  w.block(a - hw, a + hw, y, h, 0, 0.06, leaf);
  // (the rail they slide on, a little longer than they are wide)
  w.block(a - hw - 0.9, a + hw + 0.5, h, h + 0.12, 0, 0.14, DARK);
  for (const s of [-1, 1]) {
    const [x0, x1] = s < 0 ? [a - hw, a - 0.02] : [a + 0.02, a + hw];
    for (const x of [x0, x1 - 0.13]) w.rect(x, x + 0.13, y, h, o, WHITE);
    for (const v of [y, (y + h) / 2 - 0.065, h - 0.13]) w.rect(x0, x1, v, v + 0.13, o - 0.005, WHITE);
    // a brace in its lower half, up towards the middle
    const [p, q] = s < 0 ? [x0, x1] : [x1, x0], mid = (y + h) / 2;
    w.m.quad(w.at(p, y + 0.04, o - 0.01), w.at(p, y + 0.22, o - 0.01), w.at(q, mid + 0.02, o - 0.01), w.at(q, mid - 0.16, o - 0.01), WHITE, w.n);
  }
}
