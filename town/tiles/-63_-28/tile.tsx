// Hallaryds kyrkogård, its upper terrace, with the church; the two lower ones are tile -63_-29's. What is known of it all and
// from where is in buildings/w361199972/refs.md.
import { churchyard } from '../../../apps/client/src/world/churchyard.tsx';

/** The rows of graves run across the church, the stones facing west. */
const ROW = Math.PI / 2 + 0.09, TUBE = '#7d8182';

export default churchyard('hallaryds-kyrkogard', {
    walls: [
        { pts: [[-15571, 6943.1], [-15574.1, 6967.5]], top: 103.45, w: 0.8 }, { pts: [[-15575, 6972.1], [-15577.7, 6996.8]], top: 103.15, w: 0.8 },
        { pts: [[-15571.4, 6943.3], [-15505.1, 6949.9]], top: 103.4, w: 0.8 }, { pts: [[-15505.2, 6949.5], [-15508.7, 6985]], top: 103.2, w: 0.8 }, { pts: [[-15508.7, 6985], [-15511.4, 7000]], top: 103.4, w: 0.8 },
        // the terrace's own, down to the middle one
        { pts: [[-15578.1, 6996.4], [-15547.2, 6999.7]], top: 102.95, w: 0.8 },
    ],
    rails: [{ pts: [[-15575.7, 6977], [-15577.7, 6996.4], [-15547.3, 6999.7]], h: 0.95, colour: TUBE, y: 103 }],
    gates: [{ at: [-15574.7, 6969.8], angle: ROW, w: 3.4, h: 1.5, iron: true }],
    graves: [
        { at: [-15554.5, 6953.3], angle: ROW, l: 11, w: 26, row: 3.6, full: 0.55 },
        { at: [-15522, 6956.8], angle: ROW, l: 10, w: 22, row: 3.6, full: 0.55 },
        { at: [-15562, 6990.6], angle: ROW, l: 8.5, w: 24, row: 3.4, full: 0.6 },
        { at: [-15525.5, 6995], angle: ROW, l: 9, w: 26, row: 3.4, full: 0.5 },
    ],
    // the two by the gate are lanterns on its posts in life
    lamps: [[-15572.2, 6967.4], [-15572.9, 6972.3]],
    benches: [[-15552.5, 6977.9, 0.09]],
    // the round ones in a row outside the northern wall
    trees: ([[-15568.2, 6942, 5.6], [-15561.2, 6942.6, 6.2], [-15554.8, 6943.2, 5.5], [-15546.8, 6944, 5.7], [-15540.8, 6944.7, 4.3], [-15534.2, 6945.4, 6.1], [-15527, 6946.2, 5.7], [-15520.2, 6946.8, 7.6], [-15514.5, 6947.5, 6.9]] as const)
        .map(([x, z, h]) => [x, z, h, 2.4, 'linden'] as const),
});
