import { look } from '../look.ts';

export default look({
    smooth: true,
    colours: { felt: '#e5c398', wall: '#496779', top: '#ffebca', flag: '#ed4442', sign: '#225c6d', accent: '#0db4bd', sky: '#7c7598' },
    decks: { garden: { felt: '#91d6c6' } },
    teeLift: [1.25, 0.74],
    rides: { one: { as: 'none' }, two: { as: 'none' }, three: { as: 'none' }, sink: { as: 'none' } },
    cuts: [{ on: 'three', eye: [0.49, 1.61, 3.86], for: 3.1 }],
    build() {},
});
