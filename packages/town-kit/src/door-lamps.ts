// The lamp by a home's front door and under the canopy of a block's stairwell door: a small glass on the wall, lit in the dark. Which homes have
// one, on which side of the door and whether it is on follow from the house's id: a guess. Drawn in the buildings' own mesh; the light they throw
// goes where the street lamps' does (the client's sky/lamps.ts), so none of them is a light source.
import { Color } from 'three';
import { FacadeStyle } from './facade.ts';
import { stairDoors } from './block-details.ts';
import { frontDoor, type HouseSite } from './house-details.ts';
import { chance, isHouse } from './house-look.ts';
import { LocalFrame, frameBox } from './hand.ts';
import { buildingFacade, type BuildingOptions, type WallFacade } from './massing.ts';
import { MeshBuilder, type V3 } from './mesh-builder.ts';
import { plainStyle } from './seen-facade.ts';
import { mainDoor, placeOpenings } from './seen-walls.ts';
import type { GenBuilding } from './types.ts';

const GLASS = new Color('#f1e7cf'), IRON = new Color('#2f3234');
/** So many homes have a lamp by the door, and so many of those have it on. */
const HAVE = 0.8, ON = 0.85;
/** The lamp's middle over the door's threshold, and from the door's frame (m); so far over the threshold the frame's top is. */
const UP = 1.85, BESIDE = 0.3, TOP = 2.25;
/** Under a stairwell door's canopy: so far out from the wall (m). */
const OUT = 0.6;

/** Draws the lamps by the doors of `b` in `m`; where those that are on shine from (world). */
export function doorLamps(m: MeshBuilder, b: GenBuilding, opts: BuildingOptions, site: HouseSite): V3[] {
  const f = buildingFacade(b, opts);
  if (!f) return [];
  if (plainStyle(f.style) === FacadeStyle.Apartments) return stairDoors(b, f, site).flatMap(({ x, z, nx, nz, roof }): V3[] => {
    if (roof === undefined) return [];
    const d = new LocalFrame(x, z, Math.atan2(nz, nx) - Math.PI / 2, b.base);
    frameBox(m, d, -0.16, 0.16, OUT - 0.16, OUT + 0.16, roof - 0.04, roof + 0.08, GLASS);
    return [d.P(0, OUT, roof - 0.08)];
  });
  const h = chance(b.id, 'door lamp') < HAVE ? byDoor(b, f) : null;
  if (!h) return [];
  const { d, sill } = h, a = lampSide(b, h);
  // (no room beside it: over it, unless a roof is there)
  const over = a === undefined;
  if (over && (b.height < sill + TOP + 0.45 || (b.porch !== undefined && b.porch !== 'steps'))) return [];
  const u = a ?? 0, y = sill + (over ? TOP + 0.2 : UP);
  frameBox(m, d, u - 0.05, u + 0.05, 0, 0.12, y + 0.1, y + 0.16, IRON);
  frameBox(m, d, u - 0.06, u + 0.06, 0.05, 0.17, y - 0.1, y + 0.1, GLASS);
  return chance(b.id, 'lamp on') < ON ? [d.P(u, 0.2, y)] : [];
}

/** A home's front door as what hangs beside it goes by: its frame (along the wall, out from it, over the floor), its threshold, half its width, and whether the wall is
 *  free `a` metres to its side at `up` over the threshold: it goes on there, and no opening that was seen is there. Null: none, or one in a recess. */
export function byDoor(b: GenBuilding, f: WallFacade) {
  const door = isHouse(b) && !f.recessed ? frontDoor(b, f) : null;
  if (!door) return null;
  const d = new LocalFrame(door.x, door.z, Math.atan2(door.nz, door.nx) - Math.PI / 2, b.base), sill = f.doorY ?? 0.3;
  const placed = placeOpenings(new MeshBuilder(), b), main = mainDoor(b, placed), half = (main?.o.w ?? 1) / 2;
  const free = (a: number, up: number) => {
    const [lo, hi] = door.along, [x, , z] = d.P(a, 0, 0);
    return a > 0.15 - lo && a < hi - 0.15 && placed.every((p) => { const [px, , pz] = p.wall.w.at(p.a, 0); return p === main || Math.hypot(px - x, pz - z) > p.o.w / 2 + 0.2 || p.y + p.o.h < sill + up - 0.2 || p.y > sill + up + 0.2; });
  };
  return { x: door.x, z: door.z, d, sill, half, free };
}
/** How far to the door's side its lamp is, if there is room beside it. */
export const lampSide = (b: GenBuilding, h: NonNullable<ReturnType<typeof byDoor>>) => {
  const s = chance(b.id, 'lamp side') < 0.5 ? 1 : -1;
  return [s, -s].map((q) => q * (h.half + BESIDE)).find((a) => h.free(a, UP));
};
