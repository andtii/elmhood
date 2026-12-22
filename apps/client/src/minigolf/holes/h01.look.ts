import { look } from '../look.ts';

export default look({
    colours: { felt: '#269775', wall: '#174668', top: '#ffcb56', flag: '#ef3734', sign: '#123555', accent: '#e32e24' },
    rides: { express: { as: 'rails', colour: '#495262', colour2: '#af6239' } },
    cuts: [{ on: 'express', eye: [0.2, 1.65, 1.55], for: 5.9 }],
    build(k) {
        k.mover(2, (m, _glow, train) => {
            m.block('#163244', [0, 0.04, 0], [2 * train.len, 0.065, 2 * train.r]);
            m.block('#de452c', [-0.16, 0.15, 0], [0.27, 0.16, 0.19]);
        });
    },
});
