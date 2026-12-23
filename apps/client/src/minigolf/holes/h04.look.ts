import { look } from '../look.ts';

export default look({
    colours: { felt: '#769598', wall: '#17405a', top: '#6bead9', flag: '#ff593b', sign: '#13344a', accent: '#ff9a37', sky: '#6354a0' },
    decks: { jump: { felt: '#ff6935' }, wood: { felt: '#d89750' }, bank: { felt: '#4995bf' } },
    rides: { board: { as: 'none' } },
    cuts: [{ on: 'fly', eye: [1.4, 3.6, 0.98], for: 0.82 }],
    build(k) {
        k.mover(0, (m) => m.oval('#f05323', [0, 0.08, 0], [0.17, 0.08, 0.07]));
        k.still.block('#f0462d', k.at(-0.8, 4.92, 0.53), [0.16, 0.06, 0.26]);
    },
});
