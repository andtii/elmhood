// The flats above Knutsgatan: the rose house. See refs.md.
import { flats } from '../../flats.ts';
import { col, detail } from '../../kit.tsx';

export default detail('the flats above Knutsgatan', (h) => flats(h, { wall: col('#c99a82'), roof: col('#4a4442'), rail: col('#dcd8cf'), doors: 1, every: 4 }));
