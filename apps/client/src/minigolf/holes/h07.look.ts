import { look } from '../look.ts';

export default look({
    colours: { felt: '#009999', wall: '#174468', top: '#ffce38', flag: '#fb2872', sign: '#174468', accent: '#ff4c94' },
    rides: { wash: { as: 'track', colour: '#fd4893', colour2: '#ffe23c' } },
    build(k) {
        k.post(0, (m) => m.oval('#202631', [0, 0.08, 0], [0.34, 0.11, 0.34]));
        k.mover(0, (m) => m.block('#ee2641', [0, 0.06, 0], [0.6, 0.12, 0.07]));
        k.mover(1, (m) => m.block('#ffaf23', [0, 0.08, 0], [0.44, 0.16, 0.24]));
    },
});
