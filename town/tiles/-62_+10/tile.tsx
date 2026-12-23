// Göteryds kyrkogård north of the tile's edge; the church and the rest of it are tile -62_+9's. What is known of it all and from
// where is in that tile's buildings/w1192365341/refs.md.
import { churchyard } from '../../../apps/client/src/world/churchyard.tsx';

/** The hedges run along the church, a row of headstones on each side of one, their backs to it. */
const WEST = 1.889, EAST = WEST + Math.PI;

export default churchyard('goteryds-kyrkogard-norr', {
    lamp: { ball: true, post: '#2b2d2f' },
    walls: [
        { pts: [[-15476.6, -2541.7], [-15408.2, -2514.8]], h: 0.65 }, { pts: [[-15403.7, -2511.6], [-15374.6, -2500]], h: 0.65 },
        { pts: [[-15478, -2542.6], [-15494.8, -2500]], h: 0.6 },
    ],
    paths: [
        { pts: [[-15410.1, -2500], [-15405.7, -2513.4]], w: 2, colour: '#a58a76' },
        { pts: [[-15423.2, -2503.4], [-15424.3, -2500]], w: 1.8, colour: '#a58a76' },
        { pts: [[-15423, -2504], [-15410.8, -2500]], w: 1.8, colour: '#a58a76' },
    ],
    hedges: [
        { pts: [[-15482.9, -2500], [-15478.7, -2512.1]], w: 0.9, h: 0.9 }, { pts: [[-15475.6, -2500], [-15464.5, -2529.1]], w: 0.9, h: 0.9 },
        { pts: [[-15451.6, -2523.8], [-15459.4, -2500]], w: 0.9, h: 0.9 }, { pts: [[-15448.9, -2509.2], [-15451.9, -2500]], w: 0.9, h: 0.9 },
        { pts: [[-15443.1, -2505.2], [-15444.8, -2500]], w: 0.9, h: 0.9 }, { pts: [[-15434.9, -2507.7], [-15437.5, -2500]], w: 0.9, h: 0.9 },
    ],
    graves: [
        { at: [-15482.3, -2506.3], angle: WEST, l: 13.0, w: 1, row: 1, full: 0.6 },
        { at: [-15479.3, -2505.8], angle: EAST, l: 11.9, w: 1, row: 1, full: 0.45 },
        { at: [-15471.7, -2514.9], angle: WEST, l: 31.0, w: 1, row: 1, full: 0.6 },
        { at: [-15468.6, -2514.4], angle: EAST, l: 30.0, w: 1, row: 1, full: 0.45 },
        { at: [-15457, -2512.1], angle: WEST, l: 25.1, w: 1, row: 1, full: 0.6 },
        { at: [-15454, -2511.7], angle: EAST, l: 24.1, w: 1, row: 1, full: 0.45 },
        { at: [-15451.9, -2504.8], angle: WEST, l: 9.8, w: 1, row: 1, full: 0.6 },
        { at: [-15448.9, -2504.3], angle: EAST, l: 8.7, w: 1, row: 1, full: 0.45 },
        { at: [-15445.4, -2502.8], angle: WEST, l: 5.5, w: 1, row: 1, full: 0.6 },
        { at: [-15442.4, -2502.3], angle: EAST, l: 4.6, w: 1, row: 1, full: 0.45 },
        { at: [-15437.8, -2504.1], angle: WEST, l: 8.2, w: 1, row: 1, full: 0.6 },
        { at: [-15434.8, -2503.7], angle: EAST, l: 7.3, w: 1, row: 1, full: 0.45 },
    ],
    lamps: [
        [-15425.1, -2502.9], [-15410.1, -2505.9],
    ],
    trees: [
        [-15485.8, -2518.6, 16.6, 6.5, 'maple'], [-15487.8, -2510.6, 15.7, 4.5, 'birch'], [-15482.2, -2525.2, 14.2, 5.2, 'birch'],
        [-15483.2, -2533.6, 10.1, 4.5, 'birch'], [-15436.8, -2546.2, 25.1, 8, 'birch'], [-15463.8, -2548.2, 22.7, 6.2, 'birch'],
        [-15373.2, -2544.6, 21.5, 4.2, 'birch'],
    ],
});
