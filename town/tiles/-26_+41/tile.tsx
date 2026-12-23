// Pjätteryds kyrkogård, its eastern half, with the church; the western is tile -27_+41's. What is known of it and from where
// is in buildings/w967789157/refs.md.
import { churchyard } from '../../../apps/client/src/world/churchyard.tsx';

/** The rows of graves run across the church, the stones facing west. */
const ROW = Math.PI / 2 + 0.072;

export default churchyard('pjatteryds-kyrkogard', {
    walls: [
        { pts: [[-6500, -10385.3], [-6448.7, -10382.3]], h: 1.1, w: 0.8 }, { pts: [[-6449, -10382], [-6446.1, -10430.3]], h: 1.1, w: 0.8 },
        { pts: [[-6445.7, -10437], [-6443.8, -10462.3]], h: 1.1, w: 0.8 }, { pts: [[-6443.5, -10461.9], [-6500, -10465.6]], h: 1.1, w: 0.8 },
    ],
    gates: [{ at: [-6445.9, -10433.7], angle: ROW, w: 5, h: 1 }],
    paths: [
        { pts: [[-6500, -10411.8], [-6465.2, -10409.4], [-6463.4, -10434.2], [-6500, -10437]], w: 2.4, colour: '#77777a' },
        { pts: [[-6465.2, -10409.4], [-6466.9, -10384]], w: 2 },
        { pts: [[-6463.4, -10434.2], [-6461.4, -10462]], w: 2 },
        { pts: [[-6465.2, -10409.4], [-6448.2, -10408.2]], w: 2 },
        { pts: [[-6463.4, -10434.2], [-6443.5, -10432.8]], w: 2 },
    ],
    graves: [
        { at: [-6480.7, -10450.8], angle: ROW, l: 24.5, w: 32, full: 0.5 },
        { at: [-6483.6, -10397.4], angle: ROW, l: 20.5, w: 30, full: 0.85 },
        { at: [-6453.3, -10448.8], angle: ROW, l: 24.5, w: 13, full: 0.4 },
        { at: [-6455.3, -10421.2], angle: ROW, l: 19, w: 13, full: 0.5 },
        { at: [-6457.2, -10395.5], angle: ROW, l: 20.5, w: 13, full: 0.7 },
    ],
    trees: [
        [-6483, -10462.6, 12.5, 4.2, 'birch'], [-6473, -10461.8, 16, 5.5, 'birch'], [-6458.4, -10460.8, 14.6, 5.5, 'birch'], [-6450.4, -10460.2, 18.4, 5.8, 'birch'],
        [-6447.4, -10440.6, 17.1, 4.8, 'birch'], [-6449, -10419.2, 18.1, 4.5, 'birch'], [-6449, -10411.6, 18.7, 4.5, 'birch'],
        [-6485, -10386.6, 15, 5, 'birch'], [-6479, -10386, 18.5, 5.5, 'birch'], [-6462, -10385, 15, 5, 'birch'], [-6454.4, -10384.6, 20.1, 5.5, 'birch'],
    ],
});
