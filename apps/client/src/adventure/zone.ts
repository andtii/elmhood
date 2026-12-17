// Where Liatorp Adventures is played: Liatorp's own box in town/region.json (the town's full tiles).
import region from '../../../../town/region.json';

const L = region.towns.find((t) => t.name === 'Liatorp')!;

/** Liatorp's box, world metres. */
export const LIATORP = { minX: L.minX, maxX: L.maxX, minZ: L.minZ, maxZ: L.maxZ, x: L.x, z: L.z };

/** Is (x, z) inside Liatorp? `margin` metres in from the edge (negative: out past it). */
export const inLiatorp = (x: number, z: number, margin = 0) =>
    x >= LIATORP.minX + margin && x <= LIATORP.maxX - margin && z >= LIATORP.minZ + margin && z <= LIATORP.maxZ - margin;
