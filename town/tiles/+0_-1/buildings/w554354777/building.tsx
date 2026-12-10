// Knutsgatan 13: the yellow brick house. See refs.md.
import { flats } from '../../flats.ts';
import { col, detail } from '../../kit.tsx';

export default detail('Knutsgatan 13', (h) => flats(h, { wall: col('#c2a468'), brick: true, roof: col('#5b4039'), rail: col('#e2dfd6'), doors: 1 }));
