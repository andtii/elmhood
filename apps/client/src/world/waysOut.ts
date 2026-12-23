// What nothing may stand before: the gates, docks, doors and offices of the works, as their tile draws them. Pure.
import { buildingFacade, gatesOf, type GenBuilding, type WayOut } from '@elmhood/town-kit';
import type { Site } from './site.ts';

/** The way out of a works' gates and doors, as tile `site` draws them. */
export function waysOut(b: GenBuilding, site: Site): WayOut[] { const how = site.door(b), f = buildingFacade(b, how); return f ? gatesOf(b, f, how) : []; }

/** Is something `r` round at (x, z) before one of `out`? */
export const before = (out: readonly WayOut[], x: number, z: number, r: number) => out.some((q) => { const dx = x - q.x, dz = z - q.z, o = dx * q.nx + dz * q.nz; return o > -1 && o < q.deep + r && Math.abs(dx * q.nz - dz * q.nx) < q.wide + r; });
