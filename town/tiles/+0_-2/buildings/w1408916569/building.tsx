// Södra Esplanaden 21: white render under red tiles, the door on the street. See refs.md.
import { col, detail } from '../../kit.tsx';
import { villa } from '../../villa.ts';

export default detail('Södra Esplanaden 21', (s) => {
    villa(s, { wall: col('#dfdccf'), roof: col('#86483a'), trim: col('#f3f1ea'), foot: col('#8f8c86'), doorColour: col('#3f5a4a'), n: 4, door: 1, chimneyAt: 2 });
});
