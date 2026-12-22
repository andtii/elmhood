import { look } from '../look.ts';

export default look({
    colours: { felt: '#b9e2dd', top: '#ffffff', wall: '#174d86', accent: '#fd7c22', sign: '#123959', flag: '#ef3c56' },
    decks: { pool: { felt: '#109ec2', top: '#ffffff', wall: '#174d86' } },
    rides: { lift: { as: 'slide', legs: false } },
    cuts: [{ on: 'lift', for: 1.5, eye: [0.85, 1.9, 0.3] }],
    build() {},
});
