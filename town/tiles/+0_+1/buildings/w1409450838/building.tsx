// Handverksgatan 21 (OSM w1409450838): one of the three 2000s blocks of flats north of Kvarngatan, with
// its street front and entrance on Hantverksgatan (east). The design is shared in ../../estate.tsx;
// here it is mirrored. See refs.md.
import type { GenBuilding } from '@elmhood/town-kit';
import { estateBlock, estateSolid } from '../../estate.tsx';

export const collider = (gen: GenBuilding) => estateSolid(gen, -1);

export default estateBlock({ number: '21', side: -1 });
