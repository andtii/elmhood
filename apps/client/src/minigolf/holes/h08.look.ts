import { look } from '../look.ts';

export default look({
    colours: { felt: '#269e9a', wall: '#114863', top: '#ffead2', flag: '#da2242', sign: '#822638', accent: '#ffc344' },
    decks: { counter: { sand: '#fff3de' }, board: { felt: '#bf713c' }, stack: { felt: '#efab52', sand: '#cf324a' } },
    rides: { flip: { as: 'none' } },
    build(k) {
        k.still.oval('#252637', k.at(-0.99, 4, 0), [0.37, 0.014, 0.37]);
        k.glow.oval('#ffbb50', k.at(-0.99, 4, 0.015), [0.112, 0.005, 0.112]);
        k.still.oval('#c82044', k.at(0.1, 3, -0.02), [0.27, 0.29, 0.27]);
        k.pool(-0.99, 4, 0.48, '#ff6121');
    },
});
