// Södra Esplanaden 23: cream render under a low tiled roof, blue awnings over the upper windows
// to the street. See refs.md.
import { col, detail } from '../../kit.tsx';
import { villa } from '../../villa.ts';

export default detail('Södra Esplanaden 23', (s) => {
    villa(s, { wall: col('#e2cfa6'), roof: col('#4a4b4e'), trim: col('#f0eee6'), foot: col('#8f8c86'), doorColour: col('#6d4a30'), n: 3, awnings: [0, 2], awningColour: col('#2f5fa8'), chimneyAt: -2 });
});
