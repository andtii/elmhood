// The other doors of a made-up shop, office or school: a shop takes its goods in at the back, through a gate and a steel door beside it, and a
// long house where many are has a way out in each of its long walls, of glass with a lamp over it. A guess, from the building's id. Used by block-details.ts.
import { Color } from 'three';
import { FacadeStyle, bayWidth } from './facade.ts';
import { chance } from './house-look.ts';
import type { GenBuilding } from './types.ts';
import { gate, steelDoor, type Around, type WorksWall } from './works-details.ts';

const DARK = new Color('#2c2f31'), LAMP = new Color('#d9d6c8'), LEAF = [new Color('#c9cbca'), new Color('#7d8386'), new Color('#56789a')] as const;
/** So near the ground's height (m) one goes straight in with goods. */
const LEVEL = 0.45;

/** `shop`: whether a place's own front stands at a point; `up`: steps up to a door. */
export function backDoors(b: GenBuilding, style: number, walls: readonly WorksWall[], door: WorksWall | undefined, wall: Color, { free, rise }: Around, up: (e: WorksWall, a: number, hw: number) => void, shop: (x: number, z: number) => boolean) {
  const leaf = LEAF[Math.floor(chance(b.id, 'backc') * 3)]!, sp = bayWidth(style);
  /** The middle of a window bay of `e` where a thing `hw` to each side has its room: the shader's window there goes under it. */
  const spot = (e: WorksWall, hw: number, room: number, ks: readonly number[], off?: number) => {
    const bay = e.L / Math.max(1, Math.floor(e.L / sp + 0.5));
    return ks.map((k) => (Math.floor((e.L * k) / bay) + 0.5) * bay).find((a) => a > hw + 0.3 && a < e.L - hw - 0.3 && (off === undefined || Math.abs(a - off) > hw + 1.9) && [-hw, 0, hw].every((s) => {
      const [x, , z] = e.w.at(a + s, 0, 0.3);
      return free(e, a + s, 1.4) && free(e, a + s, room) && !shop(x, z);
    }));
  };
  const others = walls.filter((e) => e !== door && e.L > 9).sort((p, q) => q.L - p.L);
  if (style === FacadeStyle.Shop) {
    if (b.area < 300 || b.height < 2.5) return;
    for (const e of others) {
      const a = spot(e, 1.4, 6, [0.3, 0.7, 0.5, 0.15, 0.85]), g = a === undefined ? 1 : rise(e, a);
      if (a === undefined || Math.abs(g) > LEVEL) continue;
      gate({ e, a, hw: 1.4, y: Math.min(0, g) + 0.05, h: Math.min(2.8, b.height - 0.75), dock: false }, leaf, chance(b.id, 'gatek'));
      const d = spot(e, 1.25, 1.6, [a / e.L + sp / e.L, a / e.L - sp / e.L, a / e.L + (2 * sp) / e.L, a / e.L - (2 * sp) / e.L], a);
      if (d !== undefined && rise(e, d) > -1.4 && rise(e, d) < 0.25) {
        e.w.block(d - 1.25, d + 1.25, -0.1, Math.min(3.1, b.height - 0.3), 0, 0.04, wall);
        steelDoor(e.w, d, leaf);
        if (rise(e, d) < -0.15) up(e, d, 0.7);
      }
      return;
    }
    return;
  }
  if (b.area < 250 || b.height < 3) return;
  for (const e of others.filter((q) => q.L > 14).slice(0, 3)) {
    const a = spot(e, 1.32, 2, chance(b.id, `exit${e.i}`) < 0.5 ? [0.2, 0.8, 0.5] : [0.8, 0.2, 0.5]), g = a === undefined ? 1 : rise(e, a);
    if (a === undefined || g < -1.4 || g > 0.25) continue;
    const top = Math.min(2.78, b.height - 0.25), w = e.w, side = chance(b.id, `exits${e.i}`) < 0.5 ? 1 : -1, pane = (x0: number, x1: number, y0: number, y1: number, out: number) => w.pane(a + Math.min(side * x0, side * x1), a + Math.max(side * x0, side * x1), y0, y1, out, 0.4);
    w.block(a - 1.32, a + 1.32, -0.1, top, 0, 0.06, DARK);
    w.rect(a + side * 0.7 - 0.52, a + side * 0.7 + 0.52, 0.03, 2.1, 0.07, leaf);
    pane(0.3, 1.1, 0.95, 1.98, 0.08);
    pane(0.08, -1.24, 0.1, top - 0.08, 0.07);
    pane(0.18, 1.24, 2.18, top - 0.08, 0.07);
    w.block(a + side * 0.7 - 0.14, a + side * 0.7 + 0.14, top + 0.04, top + 0.14, 0, 0.18, LAMP);
    if (g < -0.15) up(e, a, 1.32);
  }
}
