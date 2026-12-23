import { look } from '../look.ts';

export default look({
    colours: { felt: '#e5c992', wall: '#913a31', top: '#ffefcb', flag: '#e83333', sign: '#134575', accent: '#37999a', sky: '#545480' },
    teeLift: [1.08, 0.52],
    rides: { gun: { as: 'none' }, west: { as: 'none' }, east: { as: 'none' }, hay: { as: 'none' } },
    cuts: [{ on: 'gun', eye: [1.32, 0.15, 1.95], at: [0.74, 1.77, 0.76], for: 1.5 }],
    build(k) {
        k.still.oval('#36c6e8', k.at(-1.42, 5.56, -0.003), [0.18, 0.006, 0.18]);
        k.still.oval('#e48c18', k.at(1.52, 5.66, -0.003), [0.18, 0.006, 0.18]);
        for (const x of [-0.59, 0.59]) k.still.oval('#30bd76', k.at(x, 5.92, -0.004), [0.115, 0.007, 0.115]);
        k.still.oval('#276172', k.at(0.74, 1.77, 0.51), [0.14, 0.013, 0.14]);
    },
});
