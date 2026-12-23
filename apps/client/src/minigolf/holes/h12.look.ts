import { look } from '../look.ts';

export default look({
    colours: { felt: '#a4d6ef', wall: '#512e29', top: '#cf8646', flag: '#fb4128', sign: '#184968', accent: '#ffbc40' },
    teeLift: [1.55, 0.83],
    rides: {
        drift: { as: 'track', colour: '#bee6ff', colour2: '#528ebf' },
        powder: { as: 'gutter', colour: '#effaff', colour2: '#a8d7f0' },
    },
    cuts: [{ on: 'drift', eye: [0.33, -1.6, 0.88], follow: true, for: 4.7 }],
    build(k) {
        // Powder heaped along the outside of the fork.
        for (let i = 0; i < 5; i++) {
            const { at: [x, h, z] } = k.along('powder', 0.18 + i * 0.056);
            k.still.oval(i % 2 ? '#f5fbff' : '#dbedff', [x, h - 0.189, z], [0.236, 0.143, 0.24], undefined, 1);
        }
    },
});
