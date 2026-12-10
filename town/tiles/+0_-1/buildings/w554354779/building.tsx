// The flats along the slope: the long red brick house. See refs.md.
import { flats } from '../../flats.ts';
import { col, detail } from '../../kit.tsx';

export default detail('the flats along the slope', (h) => flats(h, { wall: col('#96584a'), brick: true, roof: col('#4d4a49'), rail: col('#3a4046'), doors: -1 }));
