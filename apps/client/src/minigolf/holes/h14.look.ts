import * as T from 'three';
import { look } from '../look.ts';

export default look({
    colours: { felt: '#429697', wall: '#24465b', top: '#ffac28', flag: '#fb443d', sign: '#243a44', accent: '#fac52e', sky: '#614479' },
    decks: { pit: { felt: '#394254' }, ramp: { felt: '#80c6ab' } },
    teeLift: [1.25, 0.69],
    rides: { magnet: { as: 'none' }, belt: { as: 'track', colour: '#ffc842', legs: false } },
    cuts: [
        { on: 'magnet', eye: [-0.66, -1.16, 0.48], follow: true, for: 3.65 },
        { on: 'magnet', after: 3.65, eye: [0.2, 4.84, 2.25], at: [0.36, 6.17, 0.62], for: 1.64 },
        { on: 'belt', eye: [0.95, 4.48, 2.43], at: [-0.82, 2.93, 0.41], for: 3.55 },
    ],
    build(k) {
        k.still.add(new T.CylinderGeometry(0.18, 0.18, 0.009, 30), '#ffe03f', k.at(0.64, 2.21, 0.466));
    },
});
