// Hallaryds kyrkogård, its two lower terraces; the upper one and the church are tile -63_-28's, and what is known of it all is in
// its buildings/w361199972/refs.md. Here refs.md beside this file.
import { churchyard } from '../../../apps/client/src/world/churchyard.tsx';

/** The rows of graves run as the western and the eastern wall do, the stones facing west. */
const ROW = 1.695, TUBE = '#7d8182';

export default churchyard('hallaryds-kyrkogard-nedre', {
    walls: [
        // the upper terrace's, down to the middle one, and the middle one's
        { pts: [[-15541, 7000.4], [-15511.8, 7005]], top: 102.95, w: 0.8 },
        { pts: [[-15579.4, 7004.8], [-15547.4, 7008.2]], top: 100.75, w: 0.8 }, { pts: [[-15542.6, 7008.8], [-15520, 7011.2], [-15518.6, 7014.6], [-15513.6, 7017.2]], top: 100.75, w: 0.8 },
        // all round, clockwise from the hill in the east
        { pts: [[-15511.4, 7000], [-15512.4, 7006], [-15514, 7021.6]], top: 103.6, w: 0.8 }, { pts: [[-15516.6, 7024.6], [-15521.2, 7056], [-15525.3, 7085.6]], h: 0.85, w: 0.8 },
        { pts: [[-15525, 7085.5], [-15528, 7085.1]], h: 0.8, w: 0.8 }, { pts: [[-15531.5, 7084.6], [-15552.9, 7081.6]], h: 0.8, w: 0.8 },
        { pts: [[-15556.6, 7081.4], [-15582, 7078.2], [-15584.8, 7076.6], [-15586.6, 7073.4], [-15583, 7043.2]], h: 0.85, w: 0.8 },
        { pts: [[-15582.4, 7039.4], [-15578.2, 7006.1], [-15577.7, 7000]], h: 1, w: 0.8 },
    ],
    rails: [{ pts: [[-15541, 7000.4], [-15512.6, 7004.9]], h: 0.95, colour: TUBE, y: 103 }, { pts: [[-15579, 7004.8], [-15547.4, 7008.2]], h: 0.95, colour: TUBE, y: 100.8 }, { pts: [[-15542.6, 7008.8], [-15520.4, 7011.2]], h: 0.95, colour: TUBE, y: 100.8 }],
    steps: [{ lo: [-15544.2, 7003.4], hi: [-15543.2, 6995.4, 102.8], w: 4.6, rail: TUBE }, { lo: [-15545.4, 7011.4], hi: [-15544.6, 7006.2, 100.5], w: 4.2, rail: TUBE }],
    graves: [
        { at: [-15562.5, 7003.1], angle: ROW, l: 3.8, w: 27, row: 3.4, full: 0.7 }, { at: [-15528, 7006.6], angle: ROW, l: 3.8, w: 24, row: 3.4, full: 0.6 },
        { at: [-15563.3, 7025], angle: ROW, l: 26, w: 30, row: 3.6, gap: 2.1, full: 0.65 }, { at: [-15532.5, 7029], angle: ROW, l: 30, w: 22, row: 3.6, gap: 2.1, full: 0.65 },
        { at: [-15567.3, 7061.6], angle: ROW, l: 29, w: 28, row: 3.6, gap: 2.1, full: 0.6 }, { at: [-15537.4, 7067], angle: ROW, l: 28, w: 22, row: 3.6, gap: 2.1, full: 0.65 },
    ],
    lamp: { ball: true },
    lamps: [[-15551.4, 7044.6], [-15546.4, 7014], [-15528.2, 7051.7]],
    trees: [
        [-15585, 7039.8, 21.8, 6.2, 'maple'], [-15581.3, 7021.8, 19.6, 4.5, 'maple'],
        // a weeping one, broader than it is high
        [-15574.8, 7047.7, 4.2, 2.6, 'linden'], [-15574, 7013.5, 4.4, 1.6, 'linden'],
        // young ones along the road, outside the wall
        [-15586.4, 7054, 5, 1.1, 'maple'], [-15587.6, 7064, 5, 1.1, 'maple'],
    ],
});
