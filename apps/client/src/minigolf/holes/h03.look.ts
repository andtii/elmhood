import { look } from '../look.ts';

export default look({
    colours: { felt: '#237585', wall: '#512548', top: '#ffcb75', flag: '#ff483c', sign: '#31234c', accent: '#fdab39', post: '#ee2222', sky: '#25205d' },
    decks: { atlas: { felt: '#68ac85' }, bridge: { felt: '#ffe6ad' }, shelf: { felt: '#337c68' } },
    cuts: [{ on: 'books', for: 2.9, eye: [1, -2, 6], at: [-0.8, 3, 0] }],
    build() {},
});
