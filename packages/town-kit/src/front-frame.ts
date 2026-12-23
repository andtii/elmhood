// A house as seen from the street: to the right along its front, and out towards the street, from its left corner and its foremost
// wall. What stands before or beside it is said in this (looks.ts `garden`). Pure.
import type { GenBuilding, XZ } from './types.ts';

/** `a` to the right along its front, `o` out towards the street. */
export type Front = { at(a: number, o: number): XZ; a(p: XZ): number; o(p: XZ): number; /** how wide the house is */ wide: number; nx: number; nz: number };

export function frontOf(b: Pick<GenBuilding, 'footprint'>, nx: number, nz: number): Front {
  const rx = nz, rz = -nx, as = b.footprint.map(([x, z]) => x * rx + z * rz), os = b.footprint.map(([x, z]) => x * nx + z * nz), a0 = Math.min(...as), o0 = Math.max(...os);
  return {
    at: (a, o) => [rx * (a + a0) + nx * (o + o0), rz * (a + a0) + nz * (o + o0)],
    a: ([x, z]) => x * rx + z * rz - a0, o: ([x, z]) => x * nx + z * nz - o0, wide: Math.max(...as) - a0, nx, nz,
  };
}

/** Of the four ways a house's walls look (`wall`: out of one of them), the one nearest a compass bearing. */
export function towards(bearing: number, wall: { nx: number; nz: number }): { nx: number; nz: number } {
  const t = (bearing * Math.PI) / 180, x = Math.sin(t), z = -Math.cos(t), { nx, nz } = wall;
  return [{ nx, nz }, { nx: -nz, nz: nx }, { nx: nz, nz: -nx }, { nx: -nx, nz: -nz }].reduce((p, q) => (q.nx * x + q.nz * z > p.nx * x + p.nz * z + 1e-6 ? q : p));
}
