// Carport of the brick terraces: see ../../terraces.ts and refs.md.
import type { GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../kit.tsx';
import { carport, carportSolid } from '../../terraces.ts';

/** Open at the front: the walls, posts and roof are solid, and one walks in between them. */
export const collider = (gen: GenBuilding) => carportSolid(gen, -1);

export default detail('Carport of the brick terraces', (s) => carport(s, -1));
