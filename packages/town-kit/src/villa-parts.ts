// What a villa has on its walls besides door and windows, as its neighbourhood gives it (villa-areas.ts): a garage in a wing
// that looks the same way as the front door, and a bay window beside the door. A few boxes each, in the house's own mesh.
import { Color } from 'three';
import type { MeshBuilder } from './mesh-builder.ts';
import type { GenBuilding } from './types.ts';
import type { WallFacade } from './massing.ts';
import type { HouseLook } from './house-look.ts';
import type { HouseSite } from './house-details.ts';
import { bayWidth, isGarageWall } from './facade.ts';
import { bayAt, wallsOf } from './block-details.ts';
import type { Wall } from './hand.ts';

/** A garage door's width and height, and how far it reaches down past the floor (m). */
const GATE = { w: 2.5, h: 2.1, sill: 0.35 };

/** Where in a wall the window bay nearest its left or right end is, as seen from outside; undefined in a short wall. */
function inFront(w: Wall, len: number, side: 'left' | 'right', sp: number): number | undefined {
  if (len < 9) return undefined;
  const [x0, , z0] = w.at(0, 0), [x1, , z1] = w.at(1, 0);
  // looking at the wall, against its normal, right is (nz, -nx)
  const right = (x1 - x0) * w.n[2] - (z1 - z0) * w.n[0] > 0;
  return bayAt(len, right === (side === 'right') ? len - 0.01 : 0, sp);
}

export function addVillaParts(m: MeshBuilder, solid: MeshBuilder, b: GenBuilding, look: HouseLook, f: WallFacade, site: HouseSite = {}) {
  if (!b.garageDoor && !b.bayWindow) return;
  const walls = wallsOf(m, b), door = walls.find((e) => e.i === f.doorEdge), sp = bayWidth(f.style);
  if (!door) return;
  const free = (e: typeof door, a: number, out: number) => { const [x, , z] = e.w.at(a, 0, out); return !site.taken?.(x, z); };
  const dropAt = (e: typeof door, a: number) => { const [x, , z] = e.w.at(a, 0, 1); return b.base - (site.groundAt?.(x, z) ?? b.base); };
  const doorA = bayAt(door.L, door.L * (f.doorAt ?? 0.5), sp);
  /** where along the front door's wall a garage's door is, when it is there */
  let gate = -Infinity;
  if (b.garageDoor) {
    // in the front wall itself, at the end it was seen at, or else in a wing beside it
    const a = b.garageSide && inFront(door.w, door.L, b.garageSide, sp);
    if (a && Math.abs(a - doorA) > GATE.w / 2 + 0.8 && Math.abs(dropAt(door, a)) < 1.1 && free(door, a, 1) && free(door, a, 3)) gate = a;
    const wing = gate > 0 ? door : b.garageSide ? undefined : walls.filter((e) => e !== door && e.w.n[0] * door.w.n[0] + e.w.n[2] * door.w.n[2] > 0.9 && free(e, e.L / 2, 1) && free(e, e.L / 2, 3))
      .find((e) => isGarageWall(e.L, dropAt(e, e.L / 2)));
    if (wing) {
      const a = gate > 0 ? gate : bayAt(wing.L, wing.L / 2, sp), col = new Color(b.garageDoor), line = col.clone().multiplyScalar(0.7), hw = GATE.w / 2;
      // the garage's floor is at its drive: where the house's lies higher, the door stands lower in the wall
      const down = Math.max(0, dropAt(wing, a) + 0.1 - GATE.sill), y = GATE.h - down;
      wing.w.block(a - hw - 0.1, a + hw + 0.1, -GATE.sill - down, y + 0.1, 0, 0.05, look.trim);
      wing.w.block(a - hw, a + hw, -GATE.sill - down, y, 0, 0.08, col);
      // (the window the facade has there goes on over it)
      if (down > 0) wing.w.block(a - hw - 0.1, a + hw + 0.1, y + 0.1, GATE.h + 0.4, 0, 0.12, look.wall);
      for (const k of [0.5, 1.03, 1.56]) wing.w.rect(a - hw, a + hw, k - down, k - down + 0.03, 0.085, line);
    }
  }
  if (b.bayWindow) {
    const at = doorA, bay = door.L / Math.max(1, Math.floor(door.L / sp + 0.5));
    // the window next but one to the door, so that the porch is clear of it
    const a = [at + 2 * bay, at - 2 * bay].find((q) => q > 1.4 && q < door.L - 1.4 && Math.abs(q - gate) > GATE.w / 2 + 1.4 && free(door, q, 1.2) && free(door, q - 1.2, 0.8) && free(door, q + 1.2, 0.8));
    if (a !== undefined) {
      const w = door.w, hw = 1.15, out = 0.55, top = Math.min(2.45, b.height - 0.35);
      for (const s of new Set([m, solid])) w.block(a - hw, a + hw, 0.45, top, 0, out, look.wall, s);
      w.block(a - hw - 0.08, a + hw + 0.08, top, top + 0.1, 0, out + 0.1, look.roof);
      w.block(a - hw - 0.02, a + hw + 0.02, 0.82, 0.9, 0, out + 0.05, look.trim);
      for (const k of [-1, 0, 1]) w.pane(a + k * 0.72 - 0.31, a + k * 0.72 + 0.31, 0.95, top - 0.15, out + 0.015, 0.3 + 0.2 * k);
    }
  }
}
