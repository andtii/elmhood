import { look } from '../look.ts';

export default look({
    colours: { felt: '#a4d6ef', wall: '#512e29', top: '#cf8646', flag: '#fb4128', sign: '#184968', accent: '#ffbc40' },
    teeLift: [1.32, 0.52],
    rides: { drift: { as: 'track', colour: '#bee6ff', colour2: '#528ebf' } },
    cuts: [{ on: 'drift', eye: [0.33, -1.6, 0.88], follow: true, for: 4.5 }],
    build() {},
});
