// Virestads kyrkogård: what is known of it and from where is in buildings/w376894943/refs.md.
import { churchyard } from '../../../apps/client/src/world/churchyard.tsx';

/** One row of graves running from north to south at `x`, the stones facing west. */
const row = (x: number, z0: number, z1: number) => ({ at: [x, (z0 + z1) / 2] as const, angle: Math.PI / 2, l: z1 - z0, w: 3, gap: 1.5, full: 0.85 });

/** The hedges north of the church. */
const NORTH = [12552, 12560, 12568, 12576, 12584, 12592];

export default churchyard('virestads-kyrkogard', {
    // all round, as the laser has it, each height the wall's own over the ground there
    walls: [
        // along the western road, the main gate opposite the tower and a small opening in the south
        { pts: [[12534, -8195.7], [12537.8, -8132.6]], h: 0.8, w: 0.9 }, { pts: [[12538.2, -8128.6], [12541.8, -8070.8]], h: 0.8, w: 0.9 }, { pts: [[12542, -8068.3], [12543.4, -8043.6]], h: 0.8, w: 0.9 },
        // the northern road
        { pts: [[12533.7, -8195.7], [12539.7, -8196]], h: 0.9, w: 0.9 }, { pts: [[12541.2, -8196], [12611.8, -8199.1]], h: 0.9, w: 0.9 },
        // the eastern side, a little out round the sacristy (OSM's church lies nearer the wall than the laser's), open at the path to it; two sheds stand in the wall
        { pts: [[12611.5, -8199], [12613.4, -8150], [12615.2, -8141], [12615.5, -8129.5], [12614.7, -8124]], h: 1, w: 0.9 },
        { pts: [[12614.9, -8116], [12617.9, -8072.4]], h: 1.1, w: 0.9 }, { pts: [[12618.5, -8066], [12619.6, -8043.8]], h: 1, w: 0.9 },
        // the southern side
        { pts: [[12543, -8043.7], [12549.8, -8043.7]], h: 0.9, w: 0.9 }, { pts: [[12551.8, -8043.7], [12598.6, -8043.9]], h: 1, w: 0.9 }, { pts: [[12602.6, -8043.9], [12619.9, -8044]], h: 0.9, w: 0.9 },
    ],
    gates: [{ at: [12538, -8130.6], angle: Math.PI / 2 - 0.05, w: 2.8, h: 1.25, iron: true }],
    benches: [[12536.7, -8136.4, -Math.PI / 2], [12536.9, -8126.2, -Math.PI / 2]],
    paths: [
        { pts: [[12563, -8132.4], [12532.5, -8131.2]], w: 3, colour: '#8f8c87' },
        { pts: [[12569, -8146], [12558, -8142], [12555.6, -8132], [12558, -8122.6], [12568, -8120]], w: 4.4, colour: '#77777a' },
        { pts: [[12567, -8120.2], [12609.5, -8122.4]], w: 2 },
        { pts: [[12589.2, -8122], [12591.6, -8108], [12591.6, -8067]], w: 1.8 },
        { pts: [[12609.6, -8126], [12607.4, -8110], [12607, -8067]], w: 2.2 },
        { pts: [[12548, -8066], [12614, -8068]], w: 1.6 },
    ],
    graves: [row(12604, -8112, -8056), row(12598.8, -8112, -8069), row(12594.4, -8112, -8056), row(12589, -8112, -8056), row(12584.4, -8114, -8056), row(12579.8, -8114, -8056), row(12575.2, -8114, -8069), row(12570.6, -8114, -8069),
        // north of the church, each row along its hedge
        ...NORTH.map((x) => row(x + 1.4, -8190, -8154))],
    hedges: [
        ...[[12573, 12579], [12581, 12587.6], [12590.8, 12594], [12595, 12598.4]].map(([a, b]) => ({ pts: [[a!, -8117.4], [b!, -8117.6]] as [number, number][], w: 0.8, h: 0.8 })),
        { pts: [[12597.2, -8055], [12597.4, -8065.6]], w: 0.9, h: 1.2 },
        ...NORTH.map((x) => ({ pts: [[x, -8190], [x, -8154]] as [number, number][], w: 0.6, h: 0.6 })),
    ],
    lamp: { ball: true },
    lamps: [[12620.2, -8108], [12620.6, -8084]],
    trees: [
        [12537.6, -8184.2, 16.2, 6.4, 'linden'], [12536.6, -8169.6, 17.8, 5.6, 'linden'], [12538.4, -8154.2, 18, 6.4, 'linden'], [12540.6, -8145.8, 17, 5.4, 'linden'], [12540, -8129.2, 19.9, 8.2, 'linden'],
        [12542, -8113.2, 17.2, 6.4, 'linden'], [12541.6, -8100.2, 15, 6, 'linden'], [12543.6, -8078.2, 15.8, 6.4, 'linden'],
        [12545, -8045.3, 18, 5.8, 'maple'], [12559.7, -8045.2, 21, 7, 'maple'], [12574.5, -8045.6, 20, 7.6, 'maple'], [12596.6, -8045.8, 17, 5.2, 'maple'],
        [12611, -8191, 18.2, 7, 'linden'], [12611.1, -8178.2, 15.6, 4.8, 'linden'], [12611.5, -8168.6, 19.2, 6.4, 'linden'], [12611.6, -8159.2, 15.5, 4.8, 'linden'], [12611.6, -8150.2, 16.7, 5.4, 'linden'],
        // the pollarded ones along the northern wall, and six small ones outside the southern
        ...[[12535.8, -8194.6], [12542.8, -8194.9], [12548.5, -8195.2], [12555.2, -8195.5], [12563.2, -8195.8], [12569.8, -8196.1], [12577.5, -8196.5], [12584.2, -8196.7], [12590.5, -8197.0], [12597.8, -8197.3], [12609.8, -8197.6]]
            .map(([x, z]) => [x!, z!, 4.3, 1.5, 'linden'] as const),
        ...[12548.8, 12561.6, 12570.3, 12578.9, 12584, 12589.4].map((x) => [x, -8042.3, 3.2, 1.5, 'linden'] as const),
    ],
});
