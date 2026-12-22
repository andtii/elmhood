// What a villa has on its walls besides door and windows, as its neighbourhood gives it (villa-areas.ts): a garage in a wing
// that looks the same way as the front door, and a bay window beside the door. A few boxes each, in the house's own mesh.
import { Color } from 'three';
import type { MeshBuilder } from './mesh-builder.ts';
import type { GenBuilding } from './types.ts';
import type { WallFacade } from './massing.ts';
import type { HouseLook } from './house-look.ts';
import type { HouseSite } from './house-details.ts';
import { bayWidth } from './facade.ts';
import { bayAt, wallsOf } from './block-details.ts';

/** A garage door's width and height, and how far its floor may lie over the drive (m). */
const GATE = { w: 2.5, h: 2.1, step: 0.35 };

export function addVillaParts(m: MeshBuilder, solid: MeshBuilder, b: GenBuilding, look: HouseLook, f: WallFacade, site: HouseSite = {}) {
  if (!b.garageDoor && !b.bayWindow) return;
  const walls = wallsOf(m, b), door = walls.find((e) => e.i === f.doorEdge), sp = bayWidth(f.style);
  if (!door) return;
  const free = (e: typeof door, a: number, out: number) => { const [x, , z] = e.w.at(a, 0, out); return !site.taken?.(x, z); };
  if (b.garageDoor) {
    const wing = walls.filter((e) => e !== door && e.L >= GATE.w + 0.8 && e.L < 9 && e.w.n[0] * door.w.n[0] + e.w.n[2] * door.w.n[2] > 0.9 && free(e, e.L / 2, 1) && free(e, e.L / 2, 3))
      .find((e) => { const [x, , z] = e.w.at(e.L / 2, 0, 1), g = (site.groundAt?.(x, z) ?? b.base) - b.base; return g > -GATE.step && g < 0.15; });
    if (wing) {
      const a = bayAt(wing.L, wing.L / 2, sp), col = new Color(b.garageDoor), line = col.clone().multiplyScalar(0.7), y = GATE.h, hw = GATE.w / 2;
      wing.w.block(a - hw - 0.1, a + hw + 0.1, -GATE.step, y + 0.1, 0, 0.05, look.trim);
      wing.w.block(a - hw, a + hw, -GATE.step, y, 0, 0.08, col);
      for (const k of [0.5, 1.03, 1.56]) wing.w.rect(a - hw, a + hw, k, k + 0.03, 0.085, line);
    }
  }
  if (b.bayWindow) {
    const at = bayAt(door.L, door.L * (f.doorAt ?? 0.5), sp), bay = door.L / Math.max(1, Math.floor(door.L / sp + 0.5));
    // the window next but one to the door, so that the porch is clear of it
    const a = [at + 2 * bay, at - 2 * bay].find((q) => q > 1.4 && q < door.L - 1.4 && free(door, q, 1.2) && free(door, q - 1.2, 0.8) && free(door, q + 1.2, 0.8));
    if (a !== undefined) {
      const w = door.w, hw = 1.15, out = 0.55, top = Math.min(2.45, b.height - 0.35);
      for (const s of new Set([m, solid])) w.block(a - hw, a + hw, 0.45, top, 0, out, look.wall, s);
      w.block(a - hw - 0.08, a + hw + 0.08, top, top + 0.1, 0, out + 0.1, look.roof);
      w.block(a - hw - 0.02, a + hw + 0.02, 0.82, 0.9, 0, out + 0.05, look.trim);
      for (const k of [-1, 0, 1]) w.pane(a + k * 0.72 - 0.31, a + k * 0.72 + 0.31, 0.95, top - 0.15, out + 0.015, 0.3 + 0.2 * k);
    }
  }
}
