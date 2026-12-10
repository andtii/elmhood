// Södra Esplanaden 20: the grey-green house. See refs.md.
import { flats } from '../../flats.ts';
import { col, detail } from '../../kit.tsx';

export default detail('Södra Esplanaden 20', (h) => flats(h, { wall: col('#b3baa6'), roof: col('#5b4039'), rail: col('#e2dfd6'), doors: -1 }));
