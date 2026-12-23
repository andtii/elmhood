// How the houses of Örtvägen's south, Blomstervägen, Västra Ringvägen, Blåbärsvägen and Floragatan look, as seen in Street View (refs.md says when, what is seen and what is guessed).
// Ridges, flat ends and where chimneys stand are read from the laser, also where the pipeline found no roof (refs.md).
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const BLACK = '#1e2022', WHITE = '#efeeea';
/** None of these has any of it, unless its line says so. */
const BARE = { roofShape: 'gabled', dormers: 0, bay: false, chimneys: 0, porch: 'steps', gable: false, garage: false, windows: 'plain', type: 'low', trim: WHITE, boards: 'standing', plinth: 0.2 } as const satisfies Partial<TileLook>;
/** Three alike north of Örtvägen, with the garage in the cellar at the left. The ground before them falls to the left: heights count from its mean, 0.8 m under the lawn. */
const SLOPE = { ...BARE, walls: 'brick', upperFrom: 2, door: WHITE, plinth: 1.1, eaves: 3.5 } as const satisfies Partial<TileLook>;
/** Their openings: the garage's and the cellar door's colour, the front door's. */
const slope = (gate: string, door: string) => ({ left: [], front: [{ at: 2.25, w: 2.6, h: 2.15, y: -1.5, kind: 'garage', colour: gate }, { at: 4.7, w: 0.85, h: 2.1, y: -1.5, kind: 'door', colour: gate },
  { at: [2.4, 5.45], w: 0.9, h: 1.3, y: 2 }, { at: 7.1, w: 0.5, h: 2.05, y: 1.2 }, { at: 8.1, w: 1.05, h: 2.05, y: 1.2, kind: 'door', colour: door, main: true }, { at: 10.1, w: 0.9, h: 1.3, y: 2 }] }) as const;

export const looks: HouseLooks = {
  // Örtvägen, the south side from the east. The front door of both is in the west wall
  w1156921547: { ...BARE, front: 187, ridge: 7, flat: { side: 'left', w: 5.3, h: 2.5 }, walls: 'brick', boards: 'standing', wall: '#5a5856', gable: '#3b4143', trim: '#3a3e40', roof: '#b4babd', door: '#33373a', plinth: 0.15, eaves: 2.4, roofHeight: 2.2,
    chimneys: [{ at: 12, side: 'right', colour: '#b0b5b6', w: 0.6 }, { at: 22, side: 'right', colour: '#b0b5b6', w: 0.6 }], solar: { cols: 5, rows: 2, side: 'right', at: 5, lying: true },
    openings: { front: [{ at: 2.7, w: 5, h: 2.2, kind: 'open', deep: 6 }, { at: 7.6, w: 1.2, h: 0.95, y: 1.4 }],
      left: [{ at: 10.4, w: 2.8, h: 1.3, y: 0.9, panes: 4 }, { at: 13.2, w: 0.95, h: 2.05, y: 0.4, kind: 'door', colour: '#33373a', main: true }, { at: 15.9, w: 1, h: 1.3, y: 1 }, { at: 19, w: 0.9, h: 1.3, y: 1 }], right: [{ at: 6, w: 1.3, h: 1.2, y: 1.1 }] },
    garden: { street: [{ drive: 'blocks', m: 5.5 }, { bed: 1, m: 16.5 }], left: { open: true }, right: { hedge: 2.3 } } },
  w1156921546: { ...BARE, front: 186, ridge: 6, walls: 'brick', boards: 'lying', wall: '#b5553c', gable: '#b0b5b3', trim: BLACK, casings: WHITE, roof: '#4a4e54', door: '#4a2a22', plinth: 0.15, eaves: 2.5,
    chimneys: [{ at: 19, side: 'right', colour: 'metal', w: 0.6 }, { at: 12, side: 'right', colour: 'metal', w: 0.5 }],
    openings: { front: [{ at: 2.2, w: 0.85, h: 0.85, y: 1.25 }], front2: [],
      left: [{ at: 4.3, w: 3.9, h: 1.4, y: 0.8, panes: 4 }, { at: 8.1, w: 1, h: 2.05, y: 0.2, kind: 'door', colour: '#4a2a22', main: true }, { at: 11.2, w: 1.1, h: 1.4, y: 0.9 }, { at: 14.5, w: 0.95, h: 1.4, y: 0.9 }],
      left2: [{ at: 0.9, w: 0.8, h: 2.05, kind: 'door', colour: '#2e2220' }, { at: 1.8, w: 0.8, h: 2, kind: 'door', colour: '#4a4042' }, { at: 3.9, w: 2.2, h: 2.05, kind: 'garage', colour: '#3a2620' }], right: [{ at: 4.5, w: 0.9, h: 0.6, y: 1.7 }] },
    garden: { buildings: [{ is: 'carport', along: [9.1, 12], out: [-9, -20], h: 2.6, wall: '#b9bdb6', roof: '#4a4e54' }], street: [{ open: true, m: 11.5 }], left: { hedge: 1.3 }, right: { open: true }, plants: [[11, 1, 'bush', 2.5], [12, 0.6, 'leafy', 3]] } },
  // its north side: the garage in the cellar at the left, some 2.2 m under the lawn. The ground before them is 0.8 m under the lawn in the mean, and heights count from there
  w1156921511: { ...SLOPE, front: 6, ridge: 96, wall: '#b4533a', upper: '#3d4041', gable: '#3d4041', roof: '#3b3c3b', stepRail: BLACK, chimneys: [{ at: 14, side: 'back', colour: 'metal', w: 1.2 }],
    openings: { ...slope(WHITE, WHITE), right: [] },
    garden: { street: [{ bed: 0.6, m: 1 }, { drive: 'asphalt', m: 6 }, { path: 'slabs', m: 1.5 }, { wall: 0.5, colour: '#8f918f', m: 11.5 }], left: { shrubs: 1 }, right: { fence: 1.6, colour: '#3a3c3e' }, plants: [[-2, 1, 'leafy', 3], [15, 3, 'bush', 1.8]] } },
  w1156921512: { ...SLOPE, front: 6, ridge: 96, wall: '#a8523c', upper: '#2f7cc8', gable: '#2f7cc8', roof: '#5a544e', door: '#2b78b5', chimneys: [{ at: 14.8, colour: '#a4553f', w: 1.1 }],
    openings: slope('#4a8fc0', '#2b78b5'),
    garden: { street: [{ open: true, m: 2 }, { drive: 'gravel', m: 4 }, { path: 'slabs', m: 2 }, { wall: 0.5, colour: '#8f918f', m: 9 }], left: { shrubs: 2 }, right: { open: true }, screens: [{ fence: 1, colour: '#2f7cc8', from: [11.5, 2.5], to: [16, 2.5] }], plants: [[10.5, 2.5, 'bush', 1]] } },
  w1156921513: { ...SLOPE, front: 6, ridge: 96, wall: '#a9513c', upper: '#f2f2ef', gable: '#f2f2ef', roof: '#48464a', door: '#4a4e58', stepRail: BLACK, chimneys: [{ at: 14.1, colour: '#a5553f', w: 1.1 }],
    openings: slope('#474a52', '#4a4e58'),
    garden: { street: [{ drive: 'asphalt', m: 4.5 }, { bed: 1, m: 14 }], left: { open: true }, screens: [{ fence: 1, colour: '#f2f2ef', from: [11, 2.5], to: [17, 2.5] }], plants: [[11, 2, 'bush', 1.5], [13, 3.2, 'bush', 1.6], [17.5, 7.5, 'flagpole', 9.5]] } },
};
