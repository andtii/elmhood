// The small house of flats: the pale house. See refs.md.
import { flats } from '../../flats.ts';
import { col, detail } from '../../kit.tsx';

export default detail('the small house of flats', (h) => flats(h, { wall: col('#d9d3c3'), roof: col('#6a4337'), rail: col('#7d9080'), doors: 1 }));
