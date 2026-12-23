import { CylinderGeometry } from 'three';
import { look } from '../look.ts';

export default look({
    colours: { felt: '#009999', wall: '#174468', top: '#ffce38', flag: '#fb2872', sign: '#174468', accent: '#ff4c94' },
    rides: { wash: { as: 'track', colour: '#fd4893', colour2: '#ffe23c' } },
    cuts: [{ on: 'wash', for: 4.7, eye: [0, 0.9, 1.65] }],
    build(k) {
        k.post(0, (m) => m.add(new CylinderGeometry(0.34, 0.34, 0.18, 40), '#202631', [0, 0.09, 0]));
        k.mover(0, (m) => m.block('#ee2641', [0, 0.06, 0], [0.84, 0.12, 0.07]));
        k.mover(1, (m) => m.block('#ffaf23', [0, 0.08, 0], [0.44, 0.16, 0.24]));
    },
});
