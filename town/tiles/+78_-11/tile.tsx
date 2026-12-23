// The western part of Härlunda kyrkogård; the church and the rest of it are tile +79_-11's. What is known of it all and from where
// is in that tile's buildings/w217122634/refs.md.
import { churchyard } from '../../../apps/client/src/world/churchyard.tsx';

/** The rows of graves run across the church, the stones facing west. */
const ROW = Math.PI / 2 + 0.194;

export default churchyard('harlunda-kyrkogard-vaster', {
    lamp: { ball: true, post: '#2b2d2f' },
    walls: [
        { pts: [[19715.8, 2502.6], [19710.8, 2524.3]], h: 0.8 }, { pts: [[19711, 2524.8], [19750, 2534.2]], h: 0.8 },
    ],
    rails: [
        { pts: [[19715.8, 2502.4], [19750, 2502.5]], h: 1.35, iron: true, on: { wall: 0.5, colour: '#9c9a94' } },
    ],
    paths: [
        { pts: [[19750, 2518.6], [19718.7, 2511.6]], w: 2.6, colour: '#a89f92' },
    ],
    graves: [
        { at: [19724.2, 2515.4], angle: ROW, l: 22.3, w: 14.4, row: 4.8, full: 0.62 },
        { at: [19740, 2517.4], angle: ROW, l: 26.2, w: 17.2, row: 4.8, full: 0.62 },
    ],
    lamps: [
        [19732.6, 2513.8],
    ],
    trees: [
        [19713.2, 2515.2, 16.4, 5, 'maple'], [19717.2, 2525, 20.4, 6.5, 'maple'], [19731.8, 2528.6, 15, 6.2, 'linden'],
        [19745.8, 2532, 18, 7.8, 'maple'],
    ],
});
