// What stands in the yards and along the streets of tile +0_-2: where, as plain data. What is taken
// from the street photos and what is made up is in refs.md.
import type { Barrier } from '../../../apps/client/src/world/nature/barriers.ts';
import type { ThingKind } from '../../../apps/client/src/world/gardens/plan.ts';
import type { ModelKind } from './models.ts';

type XZ = [number, number];
/** Something that stands at x, z with its front towards `yaw` ((sin, cos) on the ground); `v`: 0..1, its colouring; `s`: its size. */
export type Placed<K> = { kind: K; x: number; z: number; yaw: number; v: number; s: number };

/** The yaw of something facing along (nx, nz). */
const face = (nx: number, nz: number) => Math.atan2(nx, nz);
const S = face(-0.16, 0.99), N = face(0.16, -0.99), E = face(0.99, 0.16), W = face(-0.99, -0.16);

const put = <K>(kind: K, x: number, z: number, yaw = 0, v = 0.5, s = 1): Placed<K> => ({ kind, x, z, yaw, v, s });
const fence = (kind: 'hedge' | 'fence' | 'wall', h: number, pts: XZ[], seed = 'hand'): Barrier => ({ id: 'hand', seed, kind, h, pts });
const WHITE = 'f3';

export const barriers: Barrier[] = [
    // Elmiersgården's corner: hedges above the low wall
    fence('hedge', 1.7, [[110.9, 410.6], [128.5, 414.0]]),
    fence('hedge', 1.7, [[109.5, 403.4], [112.8, 393.8], [119.2, 380.4]]),
    // no. 11: a low hedge along the cycle path
    fence('hedge', 0.9, [[174.9, 261.5], [172.9, 273.5]]),
    // nos. 21 and 23: hedges
    fence('hedge', 1.4, [[87.3, 484.6], [86.3, 499.4]]),
    fence('hedge', 1.5, [[93, 451.4], [104, 453.6], [122, 456.0]]),
    // between the terraces' gardens and the paths
    fence('hedge', 0.9, [[30.2, 431.2], [51.5, 435.2]]),
    fence('hedge', 0.9, [[21.2, 475.2], [28.2, 474.5], [42.5, 477.4]]),
    fence('fence', 1, [[58.6, 456.2], [72.6, 458.5]], WHITE),
];

/** Walls of fieldstone and brick and brown picket fences (tile.tsx draws them): no. 28's corner with its gate,
 * Elmiersgården's corner, nos. 21 and 23 (openings for the door and the drive), the terraces' garden walls. */
export const walls: { kind: 'brick' | 'stone' | 'pickets'; h: number; pts: XZ[] }[] = [
    { kind: 'stone', h: 0.8, pts: [[109.5, 412.8], [130, 416.6], [150.5, 420.4]] },
    { kind: 'stone', h: 0.6, pts: [[91.6, 455.2], [90.5, 460.4]] },
    { kind: 'stone', h: 0.6, pts: [[89.8, 464.4], [87.8, 477.6]] },
    { kind: 'brick', h: 1.8, pts: [[70.2, 475.4], [68.5, 484.0]] },
    { kind: 'brick', h: 1.8, pts: [[71.8, 466.0], [72.3, 463.0]] },
    { kind: 'brick', h: 1.8, pts: [[74.4, 458.6], [75.9, 452.2]] },
    { kind: 'pickets', h: 1.1, pts: [[95.4, 391.4], [93.4, 397.9], [89.6, 407.4]] },
    { kind: 'pickets', h: 1.1, pts: [[88.4, 408.6], [74.1, 406.0]] },
    { kind: 'pickets', h: 1.1, pts: [[71.2, 405.5], [65.2, 404.4]] },
    { kind: 'pickets', h: 1.2, pts: [[92.2, 455.2], [91.1, 460.4]] },
    { kind: 'pickets', h: 1.2, pts: [[90.4, 464.4], [88.4, 477.6]] },
];

/** All year. */
export const things: Placed<ThingKind>[] = [
    // the terraces' gardens
    put('dryer', 33, 474.0, 0.4, 0.3), put('beds', 38.6, 475.0, S, 0.2), put('grill', 43.4, 475.6, S, 0.9),
    put('bush', 20.4, 471.0, 0, 0.8), put('flowers', 21.6, 472.6, S, 0.4),
    put('trampoline', 60.8, 478.0, 0, 0.3), put('bush', 66.5, 478.6, 0, 0.6), put('flowers', 55, 476.6, S, 0.7),
    put('dryer', 66.2, 454.6, 0.2, 0.6), put('beds', 60, 453.6, S, 0.6), put('bush', 72.6, 455.4, 0, 0.9),
    put('flowers', 33.2, 429.8, S, 0.1), put('grill', 47.6, 432.3, S, 0.2), put('woodpile', 36.6, 430.4, S, 0.4), put('bush', 51.4, 432.6, 0, 0.7),
    put('dryer', 24.6, 494, 0.3, 0.8), put('bush', 22.6, 486, 0, 0.3), put('beds', 27.2, 483.6, W, 0.4), put('trampoline', 26.6, 489.6, 0, 0.8),
    // the yard by the wash house: for the children
    put('swing', 45.2, 447.4, E, 0.8), put('sandbox', 42.6, 451.4, 0.2, 0.5), put('playhouse', 46.4, 452.4, N, 0.6),
    // the yard of the blocks on Oxtorget
    put('sandbox', 52.2, 293.8, 0.2, 0.5), put('dryer', 44.6, 291.6, 0.5, 0.4), put('playhouse', 73.4, 294.6, S, 0.2), put('flowers', 64, 290.0, S, 0.9), put('bins', 41.2, 287.2, E, 0.5),
    put('swing', 60, 338.6, S, 0.2), put('sandbox', 54.2, 345.6, 0.1, 0.5), put('dryer', 45, 329.4, 0.4, 0.5), put('dryer', 50.2, 330.6, 0.1, 0.9), put('beds', 41.2, 341, E, 0.3),
    // no. 28
    put('woodpile', 85.4, 392.2, S, 0.7), put('dryer', 67, 392.0, 0.3, 0.2), put('beds', 69.2, 400.4, W, 0.6), put('flowers', 78, 406.2, S, 0.2), put('bush', 90.6, 400.4, 0, 0.4), put('mailbox', 74.6, 407.2, S, 0.1),
    // Elmiersgården's court
    put('beds', 135.6, 408.2, S, 0.4), put('flowers', 139.6, 393.6, S, 0.7), put('bush', 133.5, 412.6, 0, 0.5), put('bush', 130, 404.8, 0, 0.2), put('bush', 144.4, 411.6, 0, 0.8),
    // Nicklagården's courts
    put('beds', 193.6, 371.6, E, 0.2), put('beds', 196.8, 371.9, E, 0.7), put('greenhouse', 198.8, 384.6, W, 0.5), put('flowers', 190.6, 377.6, E, 0.4),
    put('beds', 225.2, 394.6, E, 0.5), put('beds', 228.6, 395.1, E, 0.9), put('flowers', 226, 383.0, S, 0.8), put('bush', 234, 386.4, 0, 0.3), put('bush', 218.8, 384.4, 0, 0.6), put('bins', 240.3, 329.6, S, 0.5),
    // nos. 21 and 23, behind the houses
    put('shed', 119.2, 471.6, W, 0.1), put('trampoline', 118.4, 466.0, 0, 0.5), put('greenhouse', 116.2, 477.2, W, 0.5), put('dryer', 106.6, 477.2, 0.2, 0.3),
    put('swing', 117.6, 497.0, W, 0.4), put('beds', 112.4, 487.4, E, 0.8), put('mailbox', 88.9, 482.9, W, 0.6), put('mailbox', 89.2, 463.6, W, 0.9), put('bush', 96.2, 459.6, 0, 0.7), put('bush', 94.4, 472.6, 0, 0.2), put('flowers', 99.0, 467.6, W, 0.3),
    // Sofia hotel
    put('flowers', 106.6, 439.8, W, 0.5), put('flowers', 107.9, 435.2, W, 0.1), put('grill', 123.6, 449, E, 0.3), put('bush', 104.6, 447.6, 0, 0.5),
];

/** Out from May to September. */
export const summerThings: Placed<ThingKind>[] = [
    put('table', 25.0, 473.6, S, 0.6, 0.8), put('table', 57.4, 455.2, S, 0.3, 0.8), put('table', 58, 477.2 - 0.6, S, 0.2, 0.7), put('table', 42.6, 432.2, S, 0.8, 0.8), put('table', 28.6, 494, W, 0.5, 0.8),
    put('table', 57.4, 333.8, S, 0.7), put('table', 63.6, 293.2, S, 0.9),
    put('table', 137.6, 401.6, 0.4, 0.95), put('table', 140.2, 406.2, 0.4, 0.6),
    put('table', 194, 365.6, E, 0.9), put('table', 197, 378.4, E, 0.6), put('table', 222.6, 387.2, E, 0.95), put('table', 229.4, 388.4, E, 0.7),
    put('table', 125.2, 441.4, E, 0.9), put('table', 125.8, 446.2, E, 0.9), put('table', 81, 391.4, S, 0.3, 0.8), put('table', 116.6, 461.6, W, 0.6, 0.9), put('table', 112.4, 493.4, E, 0.8, 0.9),
];

/** Our own models (models.ts). */
export const models: Placed<ModelKind>[] = [
    put('carpetRack', 30, 450.4, S), put('carpetRack', 70.4, 296.4, S),
    put('noticeBoard', 139.2, 296.6, face(0.9, 0.44)), put('antiqueSign', 104.6, 368.9, face(0.92, -0.38)), put('hotelSign', 96.8, 434.6, face(-0.95, -0.3)),
    put('pot', 136.6, 298.2, 0, 0.1), put('pot', 135.4, 301.2, 0, 0.5),
    put('pot', 108.4, 435.9, 0, 0.8), put('pot', 107.5, 439.0, 0, 0.3), put('pot', 150.9, 375.6, 0, 0.6), put('pot', 146.3, 373.8, 0, 0.2),
    put('pot', 189.4, 300.2, 0, 0.9), put('pot', 194.4, 301.0, 0, 0.4), put('pot', 200.5, 370.2, 0, 0.1),
    put('binHouse', 79.2, 424.6, W), put('binHouse', 236.4, 344.4, N),
];
export const summerModels: Placed<ModelKind>[] = [
    // what the antique shop has on the grass by its drive
    put('wheel', 91.2, 362.8, 0.4), put('chair', 92.8, 363.0, 0.2, 0.2), put('chair', 93.8, 363.2, -0.3, 0.7), put('crates', 95.2, 364.3, 0.4), put('milkCans', 90.0, 362.2, 0),
];

/** Slabs in the grass from a door to a path. */
export const slabs: XZ[][] = [
    [[107.2, 437.4], [101.5, 435.6], [95.2, 433.8]], [[101.0, 461.9], [89.6, 462.4]], [[102.2, 483.8], [97, 482.6], [87.6, 481.6]],
    [[73.2, 395.8], [72.6, 399.2], [72.6, 405.2]], [[122.2, 293.9], [118.6, 292.4]],
];
/** Split rail fences: posts and two rails. */
export const rails: XZ[][] = [[[106.4, 366.4], [110.9, 356.9], [117.2, 344.2], [124.6, 329.4]]];

/** Small conifers: x, z, size. */
export const conifers: [number, number, number][] = [[91.3, 396.6, 0.2], [89.0, 402.6, 0.17], [87.0, 405.6, 0.22], [93.0, 468.6, 0.2], [141.0, 416.4, 0.22]];

type Prop = { kind: string; p: XZ; a: number };
/** Benches, litter bins and bicycle stands, as the pipeline places them. */
export const props: Prop[] = [
    { kind: 'bench', p: [134.95, 302.9], a: face(0.9, 0.44) },
    { kind: 'bench', p: [131.8, 348.4], a: face(-0.89, -0.45) }, { kind: 'waste_basket', p: [130.6, 350.7], a: 0 },
    { kind: 'bench', p: [186.4, 299.6], a: N }, { kind: 'bench', p: [152.8, 376.4], a: face(0.37, -0.93) }, { kind: 'waste_basket', p: [154.6, 377.2], a: 0 },
    { kind: 'bench', p: [41.4, 447.0], a: E }, { kind: 'bench', p: [56.4, 291.6], a: S }, { kind: 'bench', p: [64, 342.4], a: N },
    { kind: 'bench', p: [142.2, 400.4], a: face(-0.93, -0.37) }, { kind: 'bench', p: [190.2, 386], a: E }, { kind: 'bench', p: [219.4, 393.2], a: E }, { kind: 'bench', p: [233.0, 345.4], a: N },
    { kind: 'bicycle_parking', p: [40.1, 441.6], a: E }, { kind: 'bicycle_parking', p: [61, 287.4], a: S }, { kind: 'bicycle_parking', p: [121, 268.9], a: face(-0.17, 0.98) },
    { kind: 'bicycle_parking', p: [196.9, 300.4], a: N }, { kind: 'bicycle_parking', p: [142.4, 371.7], a: face(0.37, -0.93) }, { kind: 'bicycle_parking', p: [107.3, 433.2], a: face(-0.96, -0.28) },
    { kind: 'waste_basket', p: [118.4, 268.6], a: 0 }, { kind: 'waste_basket', p: [188.4, 299.8], a: 0 },
];
