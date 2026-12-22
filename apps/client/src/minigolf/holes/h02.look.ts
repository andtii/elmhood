import { look } from '../look.ts';

export default look({
    colours: { felt: '#dab982', top: '#ffffff', wall: '#174d86', accent: '#ffac15', sign: '#123959', flag: '#ef3c56' },
    decks: { pool: { felt: '#109ec2', top: '#ffffff', wall: '#174d86' } },
    rides: { lift: { as: 'none' } },
    cuts: [{ on: 'lift', for: 1.5, eye: [0.85, 1.9, 0.3] }],
    build() {},
});
