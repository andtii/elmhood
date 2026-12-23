// Pjätteryds kyrkogård, its western half: the church and what is known of it all is in tile -26_+41
// (buildings/w967789157/refs.md there); here refs.md beside this file.
import { churchyard } from '../../../apps/client/src/world/churchyard.tsx';

/** The rows of graves run as the western wall does, the stones facing west. */
const ROW = Math.PI / 2 + 0.072, ASPHALT = '#77777a';

export default churchyard('pjatteryds-kyrkogard-vast', {
    walls: [
        { pts: [[-6545.2, -10426], [-6547.9, -10387.8]], h: 1.1, w: 0.8 }, { pts: [[-6548.2, -10388.1], [-6500, -10385.3]], h: 1.1, w: 0.8 },
        { pts: [[-6544.9, -10430.4], [-6542.1, -10468.9]], h: 1.1, w: 0.8 }, { pts: [[-6541.8, -10468.5], [-6500, -10465.6]], h: 1.1, w: 0.8 },
    ],
    gates: [{ at: [-6545.05, -10428.2], angle: ROW, w: 3.5, h: 1 }],
    benches: [[-6546.8, -10421.6, -Math.PI / 2 + 0.072], [-6545.8, -10434.8, -Math.PI / 2 + 0.072]],
    paths: [
        { pts: [[-6549.4, -10423], [-6548.7, -10432.6]], w: 4, colour: ASPHALT },
        { pts: [[-6547, -10428.2], [-6520.1, -10426.2]], w: 3, colour: ASPHALT },
        { pts: [[-6500, -10437], [-6522.2, -10438.4], [-6524, -10413.7], [-6500, -10411.8]], w: 2.4, colour: ASPHALT },
        { pts: [[-6522.2, -10438.4], [-6520.1, -10467.9]], w: 2 },
        { pts: [[-6524, -10413.7], [-6525.6, -10387.4]], w: 2 },
        { pts: [[-6543.4, -10440], [-6522.2, -10438.4]], w: 2 },
        { pts: [[-6545.2, -10415.2], [-6524, -10413.7]], w: 2 },
    ],
    graves: [
        { at: [-6532.6, -10454.1], angle: ROW, l: 25.5, w: 18, full: 0.55 },
        { at: [-6534.1, -10433.9], angle: ROW, l: 7, w: 18, full: 0.7 },
        { at: [-6535.1, -10419.9], angle: ROW, l: 7, w: 18, full: 0.7 },
        { at: [-6536.4, -10401.7], angle: ROW, l: 21.5, w: 18, full: 0.8 },
        { at: [-6510.7, -10453], angle: ROW, l: 24.5, w: 16, full: 0.55 },
        { at: [-6513, -10399.5], angle: ROW, l: 20.5, w: 19, full: 0.85 },
    ],
    lamps: [[-6521.6, -10429.1], [-6522, -10423.5]],
    poles: [[-6546.6, -10431.6]],
    trees: [
        [-6536, -10466.4, 16.7, 5, 'birch'], [-6513, -10464.6, 16.4, 5.6, 'birch'], [-6561.4, -10463.6, 19.9, 6.2, 'birch'], [-6517, -10387.7, 14.2, 4.5, 'birch'],
        // the young, narrow ones along the western wall
        ...[[-6546, -10389.3], [-6545.6, -10397], [-6545, -10405.3], [-6544.4, -10413.6], [-6543.9, -10422], [-6542.8, -10434.2], [-6542.4, -10442.2], [-6541.9, -10450.2], [-6541.3, -10459]]
            .map(([x, z]) => [x!, z!, 3.6, 0.7, 'linden'] as const),
    ],
});
