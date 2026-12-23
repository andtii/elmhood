// How the houses of Örtvägen's south, Blomstervägen, Västra Ringvägen, Blåbärsvägen and Floragatan look, as seen in Street View (refs.md says when, what is seen and what is guessed).
// Ridges, flat ends and where chimneys stand are read from the laser, also where the pipeline found no roof (refs.md).
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const BLACK = '#1e2022', WHITE = '#efeeea';
/** None of these has any of it, unless its line says so. */
const BARE = { roofShape: 'gabled', dormers: 0, bay: false, chimneys: 0, porch: 'steps', gable: false, garage: false, windows: 'plain', type: 'low', trim: WHITE, boards: 'standing', plinth: 0.2 } as const satisfies Partial<TileLook>;
/** Blomstervägen's row: white brick, a storey and a half, the gable to the street with boards in it and three small windows up there. */
const BLOM = { ...BARE, type: 'attic', walls: 'brick', trim: BLACK, casings: WHITE, eaves: 2.7 } as const satisfies Partial<TileLook>;
/** Three alike north of Örtvägen, with the garage in the cellar at the left. The ground before them falls to the left: heights count from its mean, 0.9 m under the lawn. */
const SLOPE = { ...BARE, walls: 'brick', upperFrom: 2.1, door: WHITE, plinth: 1.2, eaves: 3.6 } as const satisfies Partial<TileLook>;
/** Their openings: the garage's and the cellar door's colour, the front door's. */
const slope = (gate: string, door: string) => ({ left: [], front: [{ at: 2.25, w: 2.6, h: 2.15, y: -1.4, kind: 'garage', colour: gate }, { at: 4.7, w: 0.85, h: 2.1, y: -1.4, kind: 'door', colour: gate },
  { at: [2.4, 5.45], w: 0.9, h: 1.3, y: 2.1 }, { at: 7.1, w: 0.5, h: 2.05, y: 1.3 }, { at: 8.1, w: 1.05, h: 2.05, y: 1.3, kind: 'door', colour: door, main: true }, { at: 10.1, w: 0.9, h: 1.3, y: 2.1 }] }) as const;
/** Västra Ringvägen's three: a storey and a half with the long side to the street, brick to the window sills and boards over it. */
const RING = { ...BARE, front: 286, ridge: 16, type: 'attic', walls: 'brick', upperFrom: 1, trim: BLACK, casings: WHITE, eaves: 2.4 } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  // Örtvägen, the south side from the east. The front door of both is in the west wall
  // (the ground by its long west wall is a metre over the gable's: heights count from the gable's)
  w1156921547: { ...BARE, front: 187, ridge: 7, flat: { side: 'left', w: 5.3, h: 3.4 }, walls: 'brick', boards: 'standing', wall: '#5a5856', gable: '#3b4143', trim: '#3a3e40', roof: '#b4babd', door: '#33373a', plinth: 0.9, eaves: 3.4, roofHeight: 2.2,
    chimneys: [{ at: 12, side: 'right', colour: '#b0b5b6', w: 0.6 }, { at: 22, side: 'right', colour: '#b0b5b6', w: 0.6 }], solar: { cols: 5, rows: 2, side: 'right', at: 5, lying: true },
    openings: { front: [{ at: 2.7, w: 5, h: 2.9, kind: 'open', deep: 6 }, { at: 7.6, w: 1.2, h: 0.95, y: 2.2 }],
      left: [{ at: 10.4, w: 2.8, h: 1.3, y: 1.9, panes: 4 }, { at: 13.2, w: 0.95, h: 2.05, y: 1.3, kind: 'door', colour: '#33373a', main: true }, { at: 15.9, w: 1, h: 1.2, y: 2 }, { at: 19, w: 0.9, h: 1.2, y: 2 }], right: [{ at: 6, w: 1.3, h: 1.2, y: 2.1 }] },
    garden: { street: [{ drive: 'blocks', m: 5.5 }, { bed: 1, m: 16.5 }], left: { open: true }, right: { hedge: 2.3 } } },
  w1156921546: { ...BARE, front: 186, ridge: 6, walls: 'brick', boards: 'lying', wall: '#b5553c', gable: '#b0b5b3', trim: BLACK, casings: WHITE, roof: '#4a4e54', door: '#4a2a22', plinth: 0.15, eaves: 2.5,
    chimneys: [{ at: 19, side: 'right', colour: 'metal', w: 0.6 }, { at: 12, side: 'right', colour: 'metal', w: 0.5 }],
    openings: { front: [{ at: 2.2, w: 0.85, h: 0.85, y: 1.25 }], front2: [],
      left: [{ at: 4.3, w: 3.9, h: 1.4, y: 0.8, panes: 4 }, { at: 8.1, w: 1, h: 2.05, y: 0.2, kind: 'door', colour: '#4a2a22', main: true }, { at: 11.2, w: 1.1, h: 1.4, y: 0.9 }, { at: 14.5, w: 0.95, h: 1.4, y: 0.9 }],
      left2: [{ at: 0.9, w: 0.8, h: 2.05, kind: 'door', colour: '#2e2220' }, { at: 1.8, w: 0.8, h: 2, kind: 'door', colour: '#4a4042' }, { at: 3.9, w: 2.2, h: 2.05, kind: 'garage', colour: '#3a2620' }], right: [{ at: 4.5, w: 0.9, h: 0.6, y: 1.7 }] },
    garden: { buildings: [{ is: 'carport', along: [9.1, 12], out: [-9, -20], h: 2.6, wall: '#b9bdb6', roof: '#4a4e54' }], street: [{ open: true, m: 11.5 }], left: { hedge: 1.3 }, right: { open: true }, plants: [[11, 1, 'bush', 2.5], [12, 0.6, 'leafy', 3]] } },
  // its north side: the garage in the cellar at the left, some 2.2 m under the lawn. The ground before them is 0.9 m under the lawn in the mean, and heights count from there
  w1156921511: { ...SLOPE, front: 6, ridge: 96, wall: '#b4533a', upper: '#3d4041', gable: '#3d4041', roof: '#3b3c3b', stepRail: BLACK, chimneys: [{ at: 14, side: 'back', colour: 'metal', w: 1.2 }],
    openings: { ...slope(WHITE, WHITE), right: [] },
    garden: { street: [{ bed: 0.6, m: 1 }, { drive: 'asphalt', m: 6 }, { path: 'slabs', m: 1.5 }, { wall: 0.5, colour: '#8f918f', m: 11.5 }], left: { shrubs: 1 }, right: { fence: 1.6, colour: '#3a3c3e' }, plants: [[-2, 1, 'leafy', 3], [15, 3, 'bush', 1.8]] } },
  w1156921512: { ...SLOPE, front: 6, ridge: 96, wall: '#a8523c', upper: '#2f7cc8', gable: '#2f7cc8', roof: '#5a544e', door: '#2b78b5', chimneys: [{ at: 14.8, colour: '#a4553f', w: 1.1 }],
    openings: slope('#4a8fc0', '#2b78b5'),
    garden: { street: [{ open: true, m: 2 }, { drive: 'gravel', m: 4 }, { path: 'slabs', m: 2 }, { wall: 0.5, colour: '#8f918f', m: 9 }], left: { shrubs: 2 }, right: { open: true }, screens: [{ fence: 1, colour: '#2f7cc8', from: [11.5, 2.5], to: [16, 2.5] }], plants: [[10.5, 2.5, 'bush', 1]] } },
  w1156921513: { ...SLOPE, front: 6, ridge: 96, wall: '#a9513c', upper: '#f2f2ef', gable: '#f2f2ef', roof: '#48464a', door: '#4a4e58', stepRail: BLACK, chimneys: [{ at: 14.1, colour: '#a5553f', w: 1.1 }],
    openings: slope('#474a52', '#4a4e58'),
    garden: { street: [{ drive: 'asphalt', m: 4.5 }, { bed: 1, m: 14 }], left: { open: true }, screens: [{ fence: 1, colour: '#f2f2ef', from: [11, 2.5], to: [17, 2.5] }], plants: [[11, 2, 'bush', 1.5], [13, 3.2, 'bush', 1.6], [17.5, 7.5, 'flagpole', 9.5]] } },
  // …514 is blurred in Street View and has no line (refs.md).
  // the bend, west and south
  w1156921545: { ...BARE, front: 276, ridge: 6, walls: 'brick', wall: '#8a4030', gable: '#cfc9a4', trim: '#2f5a45', casings: '#1f3a30', roof: '#3c4744', door: '#7a4a2a', stepRail: BLACK, plinth: 0.3, eaves: 2.7, chimneys: [{ at: 1.2, side: 'back', colour: '#2f3a3c', w: 0.7 }],
    openings: { front: [{ at: 8.1, w: 13.6, y: 1.4, h: 1.2, kind: 'hatch', walls: 'wood', colour: '#d3d3ba' }, { at: 3, w: 3.4, h: 1.4, y: 1.15, panes: 4 }, { at: 6.45, w: 1.1, h: 2.05, y: 0.55, kind: 'door', colour: '#7a4a2a', main: true }, { at: 7.2, w: 0.3, h: 2.05, y: 0.55 }, { at: [9.4, 12.9], w: 1.15, h: 1.15, y: 1.4 }],
      front2: [{ at: 2.8, w: 1, h: 2.05, kind: 'door', colour: '#23282a' }, { at: 4.9, w: 2.5, h: 2.1, kind: 'garage', colour: '#6b4428' }], left: [], right2: [] },
    garden: { street: [{ hedge: 1.1, m: 6.3 }, { path: 'gravel', m: 1.1 }, { hedge: 1.1, m: 11.6 }, { drive: 'asphalt', m: 3.5 }], left: { hedge: 1.4 }, right: { hedge: 1.1 },
      plants: [[1, 0.8, 'bush', 1], [2.5, 0.8, 'bush', 0.9], [4, 0.8, 'bush', 0.9], [9, 0.8, 'bush', 1.1], [12.5, 0.8, 'bush', 1.1], [0, 3, 'bush', 1.2], [23, 0, 'leafy', 4.8]] } },
  w1156921544: { ...BARE, front: 277, ridge: 7, walls: 'brick', wall: '#8a3f2e', gable: '#2b2421', roof: '#4c4d49', door: '#5a3222', plinth: 0.3, eaves: 2.7, chimneys: [{ at: 17, side: 'front', colour: '#2a2c2e', w: 0.3 }],
    openings: { front: [{ at: 11.6, w: 7, y: 1.35, h: 1.25, kind: 'hatch', walls: 'wood', colour: '#2b2421' }, { at: 3.5, w: 3.7, h: 1.5, y: 1.05, panes: 4 }, { at: 7.15, w: 1.2, h: 2.1, y: 0.5, kind: 'door', colour: '#5a3222', main: true }, { at: 7.95, w: 0.3, h: 2.1, y: 0.5 }, { at: [10.2, 13.7], w: 1.1, h: 1.2, y: 1.35 }],
      front2: [{ at: 1.1, w: 0.8, h: 2.05, kind: 'door', colour: '#4a2c1c' }, { at: 2.1, w: 0.8, h: 2.05, kind: 'door', colour: '#2a2220' }, { at: 3.9, w: 2.2, h: 2.1, kind: 'garage', colour: '#2e2421' }], right: [{ at: 2.4, w: 1.1, h: 1.2, y: 1.1 }], right2: [] },
    garden: { street: [{ wall: 0.45, colour: '#857d72', m: 18 }, { drive: 'asphalt', m: 3 }, { wall: 0.4, colour: '#857d72', behind: 1.1, m: 3 }], left: { shrubs: 2 }, right: { hedge: 1.4 },
      plants: [[5.5, 1, 'bush', 1.9], [8.8, 1, 'bush', 1.9], [16.5, 1, 'bush', 1.6], [-3, -0.5, 'thuja', 5], [-3, 3, 'bush', 2.5]] } },
  // (its ground floor stands behind pines: the windows and the door there are made up, the eaves by eye)
  w1156921542: { ...BARE, front: 277, ridge: 7, type: 'attic', walls: 'brick', wall: '#7a3a30', gable: '#33231d', upper: '#33231d', upperFrom: 2.4, trim: '#8a7868', roof: '#57544d', eaves: 2.6, roofHeight: 3.8, chimneys: [{ at: 7.5, colour: 'metal', w: 0.4 }], dormerAt: [{ at: 5.2, w: 6.7, kind: 'shed', colour: '#33231d' }], balconies: [{ wall: 'right', at: 4.2, w: 5.5, y: 2.5, deep: 0.8, colour: '#8a7868' }],
    openings: { right: [{ at: 4.2, w: 2.2, h: 1.7, y: 2.6, panes: 3 }, { at: 6.8, w: 0.95, h: 2.05, kind: 'door', colour: '#33231d', main: true }] },
    garden: { street: [{ open: true, m: 13 }, { drive: 'asphalt', m: 6 }], left: { open: true }, right: { shrubs: 2 }, plants: [[1, 5, 'spruce', 3.5], [4, 6, 'spruce', 4], [7, 5, 'spruce', 3.5], [10, 6, 'spruce', 3.5], [21, 1.5, 'thuja', 6]] } },
  w1156921543: { plain: 'garage', front: 277, ridge: 97, roofShape: 'gabled', walls: 'brick', wall: '#7a3a30', gable: '#2e2320', trim: '#8a7868', roof: '#6d675c',
    openings: { front: [{ at: 0.55, w: 0.6, h: 2.1, kind: 'door', colour: '#2e2320' }, { at: 3, w: 1.15, h: 2.2, kind: 'door', colour: '#2e2320' }, { at: 4.7, w: 2, h: 2.2, kind: 'open', deep: 5 }] } },
  w1156921541: { ...BARE, front: 188, ridge: 98, type: 'attic', walls: 'brick', wall: '#7a5645', gable: '#dedbcb', trim: '#b0353c', casings: '#9a2f35', roof: '#6a5e50', door: '#b03a44', eaves: 2.7, roofHeight: 4, roofWindows: 1, chimneys: [{ at: 7.5, side: 'front', colour: '#b5593a', w: 0.75 }],
    openings: { front: [{ at: 2.4, w: 3.4, y: 1.2, h: 1.35, kind: 'hatch', walls: 'wood', boards: 'lying', colour: '#d6d4c4' }, { at: 8.9, w: 4.6, y: 1.2, h: 1.35, kind: 'hatch', walls: 'wood', boards: 'lying', colour: '#d6d4c4' }, { at: 2.1, w: 1.3, h: 1.2, y: 1.2 }, { at: 5.35, w: 1, h: 2.15, y: 0.4, kind: 'door', colour: '#b03a44', main: true }, { at: 6.05, w: 0.3, h: 2.15, y: 0.4 }, { at: 8, w: 0.45, h: 1, y: 1.5 }, { at: 9.55, w: 0.95, h: 1, y: 1.5 }],
      right: [{ at: 1.15, w: 0.75, h: 2.05, y: 0.35, kind: 'door', colour: '#b03a44' }, { at: 3.3, w: 1.2, h: 1.3, y: 1.15, panes: 2 }],
      front2: [{ at: 1.5, w: 0.9, h: 2.1, kind: 'door', colour: WHITE }, { at: 3.4, w: 2.6, h: 2.1, kind: 'garage', colour: WHITE }] },
    garden: { buildings: [{ is: 'carport', along: [-4.6, -0.2], out: [-1, -11], h: 2.6, wall: '#d6d4c4', roof: '#3a3c3e' }], street: [{ drive: 'asphalt', m: 4.4 }, { bed: 0.5, m: 10.9 }, { drive: 'asphalt', m: 2.7 }, { open: true, m: 3.5 }], left: { hedge: 3 }, right: { open: true }, plants: [[0.5, 0.7, 'bush', 0.7], [2, 0.7, 'bush', 0.7], [-1.5, 7, 'bins']] } },
  // Blomstervägen, the south side: white brick, the gable to the street. The front doors are in the left wall, by the drive
  w1156921548: { ...BLOM, front: 17, ridge: 17, wall: '#dcdcd8', roof: '#4a4241', gable: '#17191d', casings: WHITE, plinth: 0.15, eaves: 2.8,
    openings: { front: [{ at: [2.5, 5.4, 8.3], w: 1.5, h: 1.3, y: 1.2, panes: 2 }, { at: [4.1, 5.3, 6.5], w: 0.95, h: 1.2, y: 3.95 }], left: [{ at: 6, w: 1, h: 2.05, y: 0.3, kind: 'door', colour: BLACK, main: true }] },
    garden: { street: [{ stones: 0.8, m: 2 }, { drive: 'asphalt', m: 5 }, { stones: 0.7, behind: 1.3, m: 15 }], left: { shrubs: 1.3 }, right: { shrubs: 2 },
      plants: [[1.5, 4.5, 'leafy', 5], [4.5, 4, 'leafy', 4], [10.7, 4, 'thuja', 7], [12.2, 5, 'thuja', 7.5], [13.7, 4, 'thuja', 7], [-6.8, 5, 'bins']] } },
  'lm-11187_5562': { plain: 'garage', front: 17, ridge: 17, roofShape: 'gabled', walls: 'wood', wall: '#1a1b1e', trim: BLACK, roof: '#2c2d30', openings: { front: [{ at: 2.4, w: 2.6, h: 2.05, kind: 'garage', colour: BLACK }] } },
  w1156921549: { ...BLOM, front: 13, ridge: 13, wall: '#dedfdc', roof: '#2c2f35', gable: '#28303a', door: '#8a5a3c', eaves: 2.8,
    openings: { front: [{ at: [2.7, 5.7, 8.7], w: 1.5, h: 1.3, y: 1.2, panes: 2 }, { at: [4.4, 5.6, 6.9], w: 1, h: 1.25, y: 3.95 }], left: [{ at: 6, w: 1, h: 2.05, y: 0.3, kind: 'door', colour: '#8a5a3c', main: true }], right: [{ at: 7.7, w: 1.4, h: 1.2, y: 1.3, panes: 2 }] },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { wall: 0.65, colour: '#a39c8f', behind: 2, m: 19 }, { wall: 0.5, colour: '#a39c8f', m: 5 }], left: { shrubs: 2 }, right: { open: true },
      screens: [{ fence: 1.8, colour: '#1c1d20', boards: true, from: [-1.2, -6], to: [-0.1, -6] }], plants: [[-0.7, 0.5, 'bush', 1.8], [18.5, 2, 'fruit', 5.5], [18.3, 7, 'spruce', 4], [-5.6, 5, 'bins'], [0.8, 8.5, 'mailboxes']] } },
  'lm-11391_5516': { plain: 'garage', front: 13, ridge: 13, roofShape: 'gabled', walls: 'wood', wall: '#1c1d20', trim: BLACK, roof: '#2c2d30', openings: { front: [{ at: 2.25, w: 2.6, h: 2.05, kind: 'garage', colour: BLACK }] } },
  w1156921550: { ...BLOM, front: 14, ridge: 14, wall: '#dcdddb', roof: '#3d3e41', gable: '#7a2428', door: '#6a4630', plinth: 0.15, chimneys: [{ at: 5.2, side: 'left', colour: 'metal', w: 0.7 }],
    openings: { front: [{ at: [2.75, 5.5, 8.2], w: 1.5, h: 1.3, y: 1.15, panes: 2 }, { at: [4.4, 5.55, 6.7], w: 0.95, h: 1.25, y: 3.9 }], left: [{ at: 5.5, w: 1, h: 2.05, y: 0.3, kind: 'door', colour: '#6a4630', main: true }], right: [{ at: 7.5, w: 1.3, h: 1.2, y: 1.3, panes: 2 }] },
    garden: { street: [{ drive: 'blocks', m: 4.5 }, { wall: 0.8, colour: '#6b645a', m: 25.5 }], left: { shrubs: 2 }, right: { fence: 0.95, colour: '#4c463f' },
      plants: [[-0.7, 2, 'leafy', 2], [1.5, 5, 'bush', 0.8], [9, 6.5, 'leafy', 3.5], [18.5, 6, 'bush', 1.7], [24, 7, 'spruce', 4.5]],
      buildings: [{ is: 'shed', along: [0.5, 10.2], out: [-12.9, -15.8], h: 2.4, wall: '#dcdddb', walls: 'wood', roof: '#3d3e41' }] } },
  'lm-11626_5398': { plain: 'garage', front: 14, ridge: 14, roofShape: 'gabled', walls: 'wood', wall: '#7a2428', trim: BLACK, roof: '#3d3e41', openings: { front: [{ at: 2.5, w: 3.5, h: 2.1, kind: 'garage', colour: BLACK }] } },
  w1156921551: { ...BLOM, front: 7, ridge: 7, wall: '#dfe0de', roof: '#55554f', gable: '#3c4652', trim: WHITE, door: '#eeeeec', eaves: 2.75, chimneys: [{ at: 6, side: 'left', colour: 'metal', w: 0.8 }, { at: 9, side: 'left', colour: 'metal', w: 0.5 }],
    openings: { front: [{ at: [2.7, 5.5, 8.2], w: 1.4, h: 1.25, y: 1.15, panes: 2 }, { at: [4.3, 5.4, 6.6], w: 0.95, h: 1.25, y: 3.9 }], left: [{ at: 8.5, w: 1.4, h: 2.05, y: 0.3, kind: 'door', colour: '#eeeeec', main: true }, { at: 4.7, w: 0.8, h: 0.4, y: 1.9 }] },
    garden: { street: [{ hedge: 1.3, m: 2 }, { drive: 'blocks', m: 5 }, { wall: 0.75, colour: '#8a8580', behind: 1.4, m: 23 }], left: { hedge: 1.3 }, right: { shrubs: 1.5 },
      screens: [{ fence: 1.9, colour: '#2a2f36', from: [-1.2, -6.5], to: [-0.1, -6.5] }], plants: [[7, 2, 'bush', 2.4], [11.6, -3, 'bush', 2.5], [15, -8, 'fruit', 2.5], [17.4, 2, 'birch', 9.5], [-8.8, 6, 'bins']],
      buildings: [{ is: 'shed', along: [0.5, 10.4], out: [-14.1, -17], h: 2.6, wall: '#dfe0de', walls: 'wood', roof: '#55554f' }] } },
  'lm-11926_5153': { plain: 'garage', front: 7, ridge: 7, roofShape: 'gabled', walls: 'wood', wall: '#38414b', trim: BLACK, roof: '#3a3c3f', openings: { front: [{ at: 2.15, w: 2.6, h: 2.05, kind: 'garage', colour: WHITE }] } },
  // …553's garage (the house is in tile -6_-3)
  'lm-12449_5257': { plain: 'garage', front: 9, ridge: 9, roofShape: 'gabled', walls: 'wood', wall: '#7a2430', trim: BLACK, roof: '#2b2d33', openings: { front: [{ at: 1.95, w: 3, h: 2.1, kind: 'garage', colour: BLACK }] } },
  w1156921552: { ...BLOM, front: 9, ridge: 9, wall: '#d9d7d2', roof: '#4a4340', gable: '#6b1f26', door: BLACK, eaves: 2.4, chimneys: [{ at: 8, side: 'left', colour: 'metal', w: 0.6 }],
    openings: { front: [{ at: [2.9, 6.1, 9.3], w: 1.4, h: 1.25, y: 0.9, panes: 2 }, { at: [4.6, 6, 7.4], w: 0.85, h: 1.2, y: 3.4 }], left: [{ at: 6, w: 1, h: 2.05, y: 0.2, kind: 'door', colour: BLACK, main: true }], right: [{ at: 6.7, w: 1.3, h: 1.15, y: 0.95, panes: 2 }] },
    garden: { street: [{ drive: 'gravel', m: 9 }, { hedge: 1.7, m: 15.3 }, { shrubs: 2.5, m: 1 }], left: { shrubs: 2.5 }, right: { open: true },
      screens: [{ fence: 1.8, colour: '#7a2226', boards: true, from: [-1.5, -6.2], to: [-0.1, -6.2] }], plants: [[5.9, 4.8, 'fruit', 5.5], [-7, 8, 'leafy', 9], [-8, 7, 'bins'], [3, 7, 'mailboxes'], [16.5, -2, 'thuja', 3]],
      buildings: [{ is: 'shed', along: [1.5, 11.8], out: [-13.9, -16.8], h: 2.6, wall: '#e4e3df', walls: 'wood', roof: '#4a4340', openings: { right: [{ at: 1.4, w: 1.7, h: 0.6, y: 1.5, panes: 3 }] } }] } },
  'lm-12187_5191': { plain: 'garage', front: 9, ridge: 9, roofShape: 'gabled', walls: 'wood', wall: '#7a2226', trim: BLACK, roof: '#4a4340', openings: { front: [{ at: 1.95, w: 3.2, h: 2, kind: 'garage', colour: '#1d1c1f' }] } },
  // its north side
  w1156921574: { ...BLOM, front: 187, ridge: 7, wall: '#d9d4ca', roof: '#3a3634', gable: '#232127', door: WHITE, eaves: 2.4, plinth: 0.15, roofWindows: 1, roofWindowSide: 'right', chimneys: [{ at: 8.4, side: 'left', colour: '#cfcac0', w: 1.4 }], dormerAt: [{ side: 'left', at: 9, w: 3, kind: 'shed', colour: '#232127' }],
    openings: { front: [{ at: 4, w: 7.9, y: 0.1, h: 2.2, kind: 'hatch', walls: 'wood', colour: '#232127' }], front2: [], right2: [{ at: 1.5, w: 2.3, h: 2.05, kind: 'garage', colour: WHITE }], right: [{ at: 5, w: 1, h: 2.05, y: 0.2, kind: 'door', colour: WHITE, main: true }] },
    garden: { street: [{ hedge: 1.3, m: 20.3 }, { drive: 'asphalt', m: 4 }, { fence: 1.1, colour: '#8d8f8e', m: 2 }], left: { shrubs: 1.6 }, right: { hedge: 2 }, plants: [[10, 3.3, 'birch', 6], [-5, 3, 'fruit', 3.5]] } },
  w1156921573: { ...BARE, front: 187, ridge: 97, type: 'attic', walls: 'brick', wall: '#dedacb', gable: '#d8d3c2', trim: '#d8d3c2', roof: '#66716a', door: '#ddd8c8', porch: 'gabled', plinth: 0.3, eaves: 2.5, chimneys: [{ at: 12.2, side: 'front', colour: '#aeb6b8', w: 0.7 }],
    openings: { front: [{ at: 8.85, w: 17.5, y: 1.25, h: 1.15, kind: 'hatch', walls: 'wood', colour: '#d8d3c2' }, { at: 2.55, w: 1.65, h: 1.05, y: 1.25, panes: 2 }, { at: 6.8, w: 0.9, h: 2.05, y: 0.4, kind: 'door', colour: '#ddd8c8', main: true }, { at: 10.25, w: 0.6, h: 1.05, y: 1.25 }, { at: [13.2, 15.75], w: 1.55, h: 1.05, y: 1.25, panes: 2 }],
      front2: [{ at: 1.5, w: 2.4, h: 2.1, kind: 'gate', colour: '#a9b3ac' }], left: [], right: [{ at: 4.7, w: 1.4, h: 1.4, y: 3.4, panes: 2 }] },
    garden: { street: [{ drive: 'asphalt', m: 5.8 }, { open: true, m: 9.8 }, { shrubs: 1.8, m: 12 }], left: { hedge: 2 }, right: { shrubs: 1.8 }, plants: [[4.8, 4.2, 'spruce', 3], [6.2, 4.2, 'spruce', 3.7], [13.5, 9, 'thuja', 4.7], [14.6, 10, 'thuja', 4.7], [-4, 6, 'bins']] } },
  // Västra Ringvägen's east side, from the north: a storey and a half, brown brick to the window sills and boards over it, the garage in the house's left end
  w1156883042: { ...RING, wall: '#86654f', upper: '#8e2a2c', gable: '#8e2a2c', roof: '#3b3934', door: '#eeeeea', roofWindows: 2, chimneys: [{ at: 17.4, side: 'front', colour: 'metal', w: 0.3 }],
    openings: { front: [{ at: 1.5, w: 2.9, h: 2.1, kind: 'garage', colour: '#8a2527' }, { at: [5.2, 7.8, 10.7, 15.9], w: 1.7, h: 1.2, y: 1.05, panes: 2 }, { at: 13, w: 0.95, h: 2.1, y: 0.15, kind: 'door', colour: '#eeeeea', main: true }, { at: 13.8, w: 0.45, h: 2, y: 0.2 }],
      left: [{ at: 4.3, w: 1.7, h: 1.25, y: 3.55, panes: 2 }, { at: 8.2, w: 0.35, h: 0.9, y: 0.95 }], right: [{ at: 4.4, w: 1.6, h: 1.2, y: 3.6, panes: 2 }, { at: 5, w: 2.8, h: 1.3, y: 1, panes: 3 }] },
    garden: { street: [{ open: true, m: 3.4 }, { drive: 'asphalt', m: 3.5 }, { hedge: 1.4, m: 18.8 }], left: { shrubs: 1 }, right: { open: true }, walk: 'slabs',
      screens: [{ fence: 1.4, colour: '#a9bfc4', boards: true, from: [18.2, -9.2], to: [18.2, -11.2] }], plants: [[-4, 5, 'bush', 2], [21, -10, 'fruit', 4]],
      buildings: [{ is: 'carport', along: [9.5, 18], out: [-8.9, -11.4], h: 2.4, wall: WHITE, roof: '#c9ccca' }] } },
  w1156883043: { ...RING, wall: '#7d4a3a', upper: '#e6e5e0', gable: '#e6e5e0', roof: '#5b5048', door: '#a3282b', chimneys: 0,
    openings: { front: [{ at: 1.55, w: 2.5, h: 2.15, kind: 'garage', colour: '#ecebe6' }, { at: [5.1, 7.7, 10.6, 15.5], w: 1.6, h: 1.1, y: 1.1, panes: 2, bars: true }, { at: 12.7, w: 0.9, h: 2.05, y: 0.2, kind: 'door', colour: '#a3282b', main: true }, { at: 13.6, w: 0.5, h: 1.4, y: 0.75 }],
      left: [{ at: [0.8, 3.1], w: 0.95, h: 2, y: 0.1, kind: 'door', colour: '#e6e5e0' }, { at: 4.4, w: 1.8, h: 1.25, y: 3.6, panes: 2 }, { at: 8.3, w: 0.35, h: 0.9, y: 0.9 }], right: [{ at: 4.45, w: 1.8, h: 1.3, y: 3.6, panes: 2, bars: true }, { at: 4.9, w: 2.7, h: 1.1, y: 1.1, panes: 3, bars: true }] },
    garden: { street: [{ hedge: 1.6, m: 4.7 }, { drive: 'blocks', m: 3 }, { hedge: 1.7, m: 9.2 }, { path: 'blocks', m: 1.2 }, { hedge: 1.6, m: 8.4 }], left: { open: true }, right: { open: true },
      screens: [{ fence: 1.3, colour: WHITE, boards: true, from: [17.8, -9.5], to: [17.8, -11.5] }], plants: [[-2, -2, 'bush', 1.5], [14.8, 0.5, 'bush', 1.8], [10, 0.7, 'bush', 1.6], [18, -13, 'bush', 2], [-6, 7, 'mailboxes']],
      buildings: [{ is: 'carport', along: [12, 17.8], out: [-9.2, -12.2], h: 2.3, wall: WHITE, roof: '#c9ccca' }] } },
};
