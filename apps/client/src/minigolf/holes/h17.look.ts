import { look } from '../look.ts';

export default look({
    teeLift: [3.08, 1.28],
    colours: { felt: '#f4c884', wall: '#ab4a1f', top: '#fff5dd', flag: '#e13034', sign: '#853311', accent: '#fa8c17', sky: '#cc8379' },
    rides: { boing: { as: 'none' }, short: { as: 'none' } },
    cuts: [{ on: 'boing', for: 2.7, eye: [-1.4, 0.1, 4.4], at: [0, 3.5, 0.82] }],
    build(k) {
        k.pool(-0.18, 2.2, 0.32, '#ff8033');
    },
});
