// The skatepark by the school's car park (Google Maps' pin at 56.5580 N, 14.1447 E: world 490.6,
// -780.5). OpenStreetMap doesn't map it, so its pieces are laid out from that pin and the room
// between the car park and the drop to the pitch: see refs-skate.md. Plain data, read by
// apps/client/src/skateboard/parks.ts; the client draws it and makes it solid.
import type { Park } from '../../../apps/client/src/skateboard/park.ts';

export const park: Park = {
    id: 'skatepark-+1_+3',
    name: 'Skateparken',
    // 14 × 36 m of concrete, its long side north–south
    slab: [[483, -799], [497, -799], [497, -763], [483, -763]],
    quarters: [
        // the north one faces south over the park, the south one north
        { x: 490, z: -795, yaw: Math.PI, w: 10, h: 1.2, r: 1.8, deck: 1.2 },
        { x: 490, z: -767, yaw: 0, w: 10, h: 1.1, r: 1.7, deck: 1.2 },
    ],
    funboxes: [{ x: 490, z: -781, yaw: 0, w: 5, d: 3, h: 0.5, bank: 1.4 }],
    kickers: [{ x: 494.8, z: -786.5, yaw: 0, w: 1.4, len: 1.3, h: 0.38 }],
    rails: [
        // a flat bar along the west side, a long ledge along the east one
        { kind: 'rail', a: [485.6, -775, 0.42], b: [485.6, -788, 0.42] },
        { kind: 'ledge', a: [495.6, -771, 0.45], b: [495.6, -779.5, 0.45] },
    ],
    // the boards to borrow stand by the west edge, facing the park
    rack: { x: 482.1, z: -770.5, yaw: Math.PI / 2 },
    lamps: [[482.4, -798.4], [497.6, -798.4], [482.4, -764.6], [497.6, -763.6]],
};
