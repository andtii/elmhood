// Eriksgatan 22 (OSM w1409450839): one of the three 2000s blocks of flats north of Kvarngatan, with
// its street front and entrance on Eriksgatan (west). The design is shared in ../../estate.tsx.
// See refs.md.
import type { GenBuilding } from '@elmhood/town-kit';
import { estateBlock, estateSolid } from '../../estate.tsx';

export const collider = (gen: GenBuilding) => estateSolid(gen, 1);

export default estateBlock({ number: '22', side: 1 });
