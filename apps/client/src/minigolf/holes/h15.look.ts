import { look } from '../look.ts';

export default look({
    smooth: true, teeLift: [1.18, 0.42],
    colours: { felt: '#313366', wall: '#512582', top: '#73eaff', flag: '#ffac22', sign: '#312073', accent: '#fc5787', sky: '#413f78' },
    rides: { centre: { as: 'none' }, soft: { as: 'none' }, bass: { as: 'none' }, snare: { as: 'none' }, bell: { as: 'none' } },
    cuts: [{ on: 'disco', for: 4.8, eye: [0.6, 2.38, 3.32], at: [-0.45, 5.94, 0.56] }],
    build() {},
});
