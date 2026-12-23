// The lamp by a home's front door and under the canopy of a block's stairwell door: a small glass on the wall, lit in the dark. Which homes have
// one, on which side of the door and whether it is on follow from the house's id: a guess. Drawn in the buildings' own mesh; the light they throw
// goes where the street lamps' does (the client's sky/lamps.ts), so none of them is a light source.
import { Color } from 'three';
import { FacadeStyle, walled } from './facade.ts';
import { gateLamps, stairDoors } from './block-details.ts';
import { frontDoor, type HouseSite } from './house-details.ts';
import { chance, isHouse } from './house-look.ts';
import { LocalFrame, frameBox } from './hand.ts';
import { buildingFacade, type BuildingOptions, type WallFacade } from './massing.ts';
import { MeshBuilder, type V3 } from './mesh-builder.ts';
import { plainStyle } from './seen-facade.ts';
import { garageOpenings, mainDoor, placeOpenings } from './seen-walls.ts';
import type { GenBuilding } from './types.ts';

const GLASS = new Color('#f1e7cf'), IRON = new Color('#2f3234');
/** So many homes have a lamp by the door, and so many of those have it on. */
const HAVE = 0.8, ON = 0.85;
/** Garages and sheds that stand by themselves, fewer; `half`: half their door's width, as the material draws it (building-material.ts). */
const SMALL: Partial<Record<number, { have: number; on: number; half: number }>> = { [FacadeStyle.Garage]: { have: 0.5, on: 0.6, half: 1.25 }, [FacadeStyle.Shed]: { have: 0.25, on: 0.5, half: 0.45 } };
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
  // (a works' are drawn with its gates, works-details.ts)
  if (plainStyle(f.style) === FacadeStyle.Industrial) return gateLamps(b, f, site);
  const small = SMALL[plainStyle(f.style)];
  // (nothing to hang one on; a barn has a gate of its own, wider than this door)
  if (small && (!walled(b) || b.kind === 'barn')) return [];
  const h = chance(b.id, 'door lamp') < (small?.have ?? HAVE) ? small ? byLeaf(b, f, small.half) : byDoor(b, f) : null;
  if (!h) return [];
  const { d, sill } = h, a = lampSide(b, h);
  // (no room beside it: over it, unless a roof is there)
  const over = a === undefined;
  if (over && (b.height < sill + TOP + 0.45 || (b.porch !== undefined && b.porch !== 'steps'))) return [];
  const u = a ?? 0, y = sill + (over ? TOP + 0.2 : UP);
  frameBox(m, d, u - 0.05, u + 0.05, 0, 0.12, y + 0.1, y + 0.16, IRON);
  frameBox(m, d, u - 0.06, u + 0.06, 0.05, 0.17, y - 0.1, y + 0.1, GLASS);
  return chance(b.id, 'lamp on') < (small?.on ?? ON) ? [d.P(u, 0.2, y)] : [];
}

/** A door as what hangs beside it goes by: its frame (along the wall, out from it, over the floor), its threshold, half its width, and whether the wall is free `a` metres
 *  to its side at `up` over the threshold: it goes on there, and no opening that was seen is there. `along`: how far the wall goes on to each side. */
function doorWall(b: GenBuilding, { x, z, nx, nz }: { x: number; z: number; nx: number; nz: number }, sill: number, along: (d: LocalFrame) => readonly [number, number], own: (placed: Placed[]) => Placed | null | undefined, half: number) {
  const d = new LocalFrame(x, z, Math.atan2(nz, nx) - Math.PI / 2, b.base), placed = placeOpenings(new MeshBuilder(), b), main = own(placed), [lo, hi] = along(d);
  const free = (a: number, up: number) => {
    const [ax, , az] = d.P(a, 0, 0);
    return a > 0.15 - lo && a < hi - 0.15 && placed.every((p) => { const [px, , pz] = p.wall.w.at(p.a, 0); return p === main || Math.hypot(px - ax, pz - az) > p.o.w / 2 + 0.2 || p.y + p.o.h < sill + up - 0.2 || p.y > sill + up + 0.2; });
  };
  return { x, z, d, sill, half: main ? main.o.w / 2 : half, free };
}
type Placed = ReturnType<typeof placeOpenings>[number];
/** A home's front door so; null: none, or one in a recess. */
export function byDoor(b: GenBuilding, f: WallFacade) {
  const door = isHouse(b) && !f.recessed ? frontDoor(b, f) : null;
  return door && doorWall(b, door, f.doorY ?? 0.3, () => door.along, (placed) => mainDoor(b, placed), 0.5);
}
/** The door of a garage or a shed so: the one that was seen (looks.ts), else the made-up one. */
function byLeaf(b: GenBuilding, f: WallFacade, half: number) {
  const seen = garageOpenings(new MeshBuilder(), b, f.doorEdge ?? -1).find((p) => p.o.kind === 'garage' || p.o.kind === 'gate' || p.o.kind === 'door');
  if (b.openings && !seen) return null;
  const made = frontDoor(b, f);
  if (!seen) return made && doorWall(b, made, 0, () => made.along, () => null, half);
  const [x, , z] = seen.wall.w.at(seen.a, 0), n = seen.wall.w.n;
  return doorWall(b, { x, z, nx: n[0], nz: n[2] }, seen.y, (d) => { const [ux, , uz] = d.N(1, 0, 0), ends = [0, seen.wall.L].map((a) => { const [px, , pz] = seen.wall.w.at(a, 0); return (px - x) * ux + (pz - z) * uz; }); return [-Math.min(...ends), Math.max(...ends)]; }, (placed) => placed.find((p) => p.wall.i === seen.wall.i && p.a === seen.a), seen.o.w / 2);
}
/** The stairwell doors of a block of flats so. */
export const byStairs = (b: GenBuilding, f: WallFacade, site: HouseSite) => stairDoors(b, f, site).map((s) => ({ ...s, ...doorWall(b, s, s.y, (d) => {
  const [ux, , uz] = d.N(1, 0, 0), ends = [0, 1].map((k) => { const p = b.footprint[(s.edge + k) % b.footprint.length]!; return (p[0] - s.x) * ux + (p[1] - s.z) * uz; });
  return [-Math.min(...ends), Math.max(...ends)];
}, (placed) => (s.seen ? placed.find((p) => p.o.kind === 'door' && p.wall.i === s.edge && p.a === s.a) : null), 0.95) }));
/** How far to the door's side its lamp is, if there is room beside it. */
export const lampSide = (b: GenBuilding, h: NonNullable<ReturnType<typeof byDoor>>) => {
  const s = chance(b.id, 'lamp side') < 0.5 ? 1 : -1;
  return [s, -s].map((q) => q * (h.half + BESIDE)).find((a) => h.free(a, UP));
};
