// The front doors of the homes and the stairwell doors of the flats, for whoever opens them (the client's townsfolk/homeDoors.ts): where each
// is, how large, its colour, and at which side its handle is, as the building's shader or its openings have it drawn. Pure.
import { Color } from 'three';
import { FacadeStyle, buildingSeed } from './facade.ts';
import { stairDoors } from './block-details.ts';
import { frontDoor, type HouseSite } from './house-details.ts';
import { isHouse } from './house-look.ts';
import { buildingFacade, type BuildingOptions } from './massing.ts';
import { MeshBuilder } from './mesh-builder.ts';
import { DOOR_PALETTE, nearest, plainStyle } from './seen-facade.ts';
import { mainDoor, placeOpenings } from './seen-walls.ts';
import type { GenBuilding } from './types.ts';

/** A door: the middle of its threshold on the wall, the way out, its size (m), its colour (0..1, linear); `glass`: two leaves of glass, a stairwell's;
 *  `right`: its handle is to the right as seen from outside; `out`: so far out from the wall what is drawn of it reaches. */
export type HomeDoor = { x: number; y: number; z: number; nx: number; nz: number; w: number; h: number; r: number; g: number; b: number; glass: boolean; right: boolean; out: number };

const NOTHING = new MeshBuilder();
/** The colours the shader paints a door that nobody has seen in, each up to so much of the draw (building-material.ts, the same numbers). */
const PAINTS = [[0.25, 0.025, 0.06, 0.035], [0.5, 0.07, 0.035, 0.018], [0.7, 0.08, 0.11, 0.15], [0.85, 0.17, 0.025, 0.018], [1, 0.7, 0.68, 0.62]] as const;
const fract = (v: number) => v - Math.floor(v);

/** Those of `b`; none of one in a recess (its door is not in the wall). */
export function homeDoors(b: GenBuilding, opts: BuildingOptions, site: HouseSite): HomeDoor[] {
  const f = buildingFacade(b, opts);
  if (!f) return [];
  if (plainStyle(f.style) === FacadeStyle.Apartments) return stairDoors(b, f, site).map(({ x, z, nx, nz, y, w, h }) => ({ x, y: b.base + y, z, nx, nz, w, h, r: 0.05, g: 0.042, b: 0.035, glass: true, right: true, out: 0.1 }));
  const d = isHouse(b) && !f.recessed ? frontDoor(b, f) : null;
  if (!d) return [];
  const at = { x: d.x, y: b.base + (f.doorY ?? 0.3), z: d.z, nx: d.nx, nz: d.nz, glass: false };
  /** Whether going (dx, dz) along the wall is to the right, as seen from outside. */
  const right = (dx: number, dz: number) => dx * d.nz - dz * d.nx > 0;
  const seen = b.openings && mainDoor(b, placeOpenings(NOTHING, b));
  if (seen) {
    const c = new Color(seen.o.colour ?? '#4a4038'), [px, , pz] = seen.wall.w.at(0, 0), [qx, , qz] = seen.wall.w.at(1, 0);
    return [{ ...at, w: seen.o.w, h: seen.o.h, r: c.r, g: c.g, b: c.b, right: right(qx - px, qz - pz), out: 0.1 }];
  }
  const seed = buildingSeed(b.rowShed ?? b.id), i = f.doorEdge!, [p, q] = [b.footprint[i]!, b.footprint[(i + 1) % b.footprint.length]!], said = nearest(DOOR_PALETTE, b.doorColour), c = said ? new Color(DOOR_PALETTE[said - 1]) : null;
  const [, r, g, bl] = PAINTS.find(([to]) => fract(seed * 13.7) < to) ?? PAINTS[4], hand = fract(seed * 29.3) < 0.5 ? -1 : 1;
  return [{ ...at, w: 1, h: Math.min(2.1, f.wallTop - 0.2 - (f.doorY ?? 0.3)), r: c?.r ?? r, g: c?.g ?? g, b: c?.b ?? bl, right: right((q[0] - p[0]) * hand, (q[1] - p[1]) * hand), out: 0.02 }];
}

const EACH = 13;
/** The doors as numbers, for a worker to hand over; and back. */
export const packDoors = (doors: readonly HomeDoor[]): Float32Array => Float32Array.from(doors.flatMap((d) => [d.x, d.y, d.z, d.nx, d.nz, d.w, d.h, d.r, d.g, d.b, +d.glass, +d.right, d.out]));
export const unpackDoors = (n: Float32Array): HomeDoor[] => Array.from({ length: n.length / EACH }, (_, i) => {
  const [x, y, z, nx, nz, w, h, r, g, b, glass, right, out] = n.subarray(i * EACH, (i + 1) * EACH) as unknown as [number, number, number, number, number, number, number, number, number, number, number, number, number];
  return { x, y, z, nx, nz, w, h, r, g, b, glass: !!glass, right: !!right, out };
});
