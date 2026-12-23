import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#efeeea';
type Wall = NonNullable<NonNullable<TileLook['openings']>['front']>;
/** Prinsgatan's and Östergatan's long blocks of red brick: over a half cellar, two stairwells under pale strips of sheet metal, all windows the same. */
const LONG = { walls: 'brick', roofShape: 'flat', trim: WHITE, front: 280, plinth: 0.4, porch: 'steps', balconies: [] } as const satisfies Partial<TileLook>;
/** One such front, `L` metres long and so many storeys high: windows of `panes`, the strips and the stairwells' windows and doors. */
const long = (L: number, storeys: 2 | 3, strip: string, panes: number, door: string, sheet: string, cellar: number[]): Wall => {
  const at = (...xs: number[]) => xs.map((x) => (x * L) / 34), up = (...ys: number[]) => ys.slice(0, storeys);
  return [
    { at: at(8.8, 25.7), w: 2.5, h: storeys * 2.75 - 1.05, y: 2.35, kind: 'hatch', colour: strip },
    { at: at(2.6, 5, 12.5, 14.9, 19.5, 22, 29.4, 32), y: up(2, 4.75, 7.5), w: 1.45, h: 1.35, panes },
    { at: at(8.8, 25.7), y: up(3.4, 6).slice(0, storeys - 1), w: 1.3, h: 1.35, panes },
    { at: at(...cellar), y: 0.7, w: 1.4, h: 0.5, panes },
    { at: at(8.2, 25.1), w: 1, h: 2.1, y: 0.2, kind: 'door', colour: door, panes: 1, main: true },
    { at: at(9.4, 26.3), w: 1, h: 2.1, y: 0.2, kind: 'door', colour: sheet },
  ];
};
/** The low terraces between them: render under red tiles, one storey. */
const LOW = { type: 'low', walls: 'render', trim: WHITE, roofShape: 'gabled', chimney: false, dormers: 0, plinth: 0.2, gable: false } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  // Prinsgatan, the west side
  w552878076: { wall: '#e6e7ea', roof: '#3d3f43', trim: '#3a302c', front: 108, plinth: 0.7,
    balconies: [0.8, 3.6].map((y) => ({ wall: 'left' as const, at: 7.4, w: 3, y, deep: 1, colour: '#e6e7ea' })),
    openings: { front: [{ at: [1.75, 9.8], y: [1.75, 4.6], w: 0.55, h: 1.35 }, { at: [2.72, 8.83], y: [1.75, 4.6], w: 1.2, h: 1.35 },
      { at: 5.7, w: 0.95, h: 2.1, y: 0.05, kind: 'door', colour: '#b9b9b4', panes: 1, main: true }, { at: 5.7, w: 0.85, h: 1.4, y: 3.6, bars: true }, { at: [2.5, 9], w: 0.8, h: 0.35, y: 0.15 }],
      left: [{ at: 2.1, y: [1.7, 4.5], w: 1.4, h: 1.35, panes: 2 }],
      right: [{ at: 4.6, y: [2.35, 5.3], w: 0.7, h: 0.7 }, { at: 7, y: [1.75, 4.6], w: 1.2, h: 1.35, panes: 2 }] } },
  w552878077: { wall: '#e3cd9d', roof: '#7a4433', trim: '#3b2a24', front: 109, plinth: 0.6, balconies: [],
    openings: { front: [{ at: [4.8, 11.4], y: [1.65, 4.7], w: 1.4, h: 1.45, panes: 2 }, { at: 8.2, w: 1.4, h: 2, y: 0.3, kind: 'door', colour: '#4a2e22', panes: 2, main: true },
      { at: 8.2, w: 1.35, h: 1.5, y: 3.1, panes: 3, bars: true }, { at: 8.2, w: 1.35, h: 0.75, y: 5.4, panes: 3 }, { at: 11.4, w: 1.35, h: 0.45, y: 0.15 }],
      right: [{ at: 3.3, y: [1.65, 4.7], w: 1.4, h: 1.3, panes: 2 }, { at: 8.9, y: [1.65, 4.7], w: 1.1, h: 1.2, panes: 2 }, { at: 5.6, w: 1, h: 1.1, y: 7.7, panes: 2 }, { at: [3.3, 5.6], w: 0.7, h: 0.4, y: 0.15 }],
      left: [{ at: 8, y: [1.65, 4.7], w: 1.4, h: 1.3, panes: 2 }, { at: 2.8, y: [1.65, 4.7], w: 1, h: 1.2 }, { at: [4.5, 6.8], w: 0.8, h: 1.7, y: 7.4 }] } },
  w552878078: { wall: '#96a07a', roof: '#5b3b34', trim: WHITE, front: 107, plinth: 0.7, balconies: [{ wall: 'right', at: 6.4, w: 3, y: 4.3, colour: '#59645a' }],
    openings: { front: [{ at: 11.1, w: 2.4, h: 3.6, y: 2.9, kind: 'hatch', colour: '#e4e4e0' }, { at: [2.4, 5.8], y: [1.8, 4.6], w: 1.45, h: 1.35, panes: 2 }, { at: 8.7, y: [2.4, 5.2], w: 0.65, h: 0.65 },
      { at: 11.1, w: 2.1, h: 2.1, y: 0.35, kind: 'door', colour: '#3b2a26', panes: 2, main: true }, { at: 11.1, w: 1.2, h: 2.7, y: 3.4 }, { at: 14.7, y: [1.6, 4.4], w: 1.2, h: 1.35, panes: 2 },
      { at: 18.7, y: [0.95, 3.75], w: 1.9, h: 2, panes: 3 }, { at: [22.8, 25.6], y: [1.5, 4.3], w: 1.1, h: 1.3, panes: 2 }, { at: [14.9, 18.7, 25.7], w: 1.1, h: 0.45, y: 0.15, panes: 2 }] } },
  // the east side
  w553348567: { ...LONG, wall: '#a4553b', openings: { front: long(35.1, 3, '#c3c7c8', 2, '#6b4030', '#a9b1b9', [12.5, 29.4, 32]) } },
  // (its two halves, the right one nearer the street)
  w553348566: { ...LONG, wall: '#9c4b38', openings: { front: long(35.7, 3, '#d0d5d3', 1, '#6b3420', '#a5abb8', [12.5, 14.9, 19.5, 22]), front2: long(32.2, 3, '#d0d5d3', 1, '#6b3420', '#a5abb8', [12.5, 14.9]) } },
  // the longest, between the two streets, four stairwells to the car park north of it
  w553348568: { ...LONG, wall: '#a5523a', front: 11, plinth: 0.3,
    balconies: [{ wall: 'right', at: 2.6, w: 3.7, deep: 1.2, colour: '#d2d5d3' }, { wall: 'left', at: -2.6, w: 3.7, deep: 1.2, colour: '#d2d5d3' }],
    openings: { front: [{ at: [5.9, 23.7, 41, 59.8], w: 2.65, h: 7.2, y: 2.05, kind: 'hatch', colour: '#b8bdb8' }, { at: [5.9, 23.7, 41, 59.8], y: [3.25, 5.9], w: 1.3, h: 1.4, panes: 2 },
      { at: [9, 11.4, 14, 18.2, 20.6, 27.6, 30, 34.7, 37.1, 44.7, 47.2, 51.6, 54.2, 56.7], y: [1.8, 4.6, 7.4], w: 1.4, h: 1.4, panes: 2 },
      { at: [5.4, 23.1, 40.5, 59.3], w: 0.9, h: 2, y: 0.05, kind: 'door', colour: '#40302a', panes: 1, main: true }, { at: [6.5, 24.3, 41.6, 60.4], w: 1, h: 2, y: 0.05, kind: 'door', colour: '#8d979f' }],
      right: [{ at: [5.35, 7], y: [2, 4.7, 7.5], w: 1, h: 1.4 }, { at: 9.85, y: [2, 4.7, 7.5], w: 1.4, h: 1.4, panes: 2 }, { at: [2.4, 9.85], w: 1.45, h: 0.6, y: 0.4 }] } },
  // Östergatan
  w553348569: { ...LONG, wall: '#a8583e', front: 100, plinth: 0.3, openings: { front: long(32.9, 2, '#cfd2cc', 2, '#3f2c26', '#a3a9af', [5, 14.9]) } },
  w553348572: { ...LOW, wall: '#d8d0bb', roof: '#a8573f', front: 99, door: '#8f2b2b', garden: { street: [{ hedge: 1, m: 5 }, { path: 'slabs', m: 1.4 }, { hedge: 1, m: 5 }] } },
  w553348573: { ...LOW, wall: '#ddd2b0', roof: '#9c4f3a', front: 101,
    openings: { front: [{ at: [2.2, 5.9], w: 1, h: 1.3, y: 0.9, panes: 2 }], right: [{ at: 3.6, w: 1, h: 2.1, kind: 'door', colour: '#8a2a2c', main: true }, { at: 5.6, w: 0.6, h: 0.6, y: 1.4 }] },
    garden: { street: [{ hedge: 1.2, m: 14 }], screens: [{ fence: 1.7, colour: '#8b8a85', from: [-4, 0.5], to: [-0.2, 0.5] }], plants: [[-1.5, -5, 'leafy', 5]] } },
  w553348574: { ...LOW, wall: '#d6ccb4', roof: '#a5503a', front: 190,
    openings: { front: [], left2: [{ at: 2.3, w: 1.8, h: 2, kind: 'door', colour: WHITE, panes: 2 }, { at: 4.4, w: 0.9, h: 1.2, y: 1 }], left: [{ at: 3, w: 2.4, h: 2, kind: 'door', colour: WHITE, panes: 3 }, { at: 6, w: 1, h: 1.2, y: 1 }] },
    garden: { street: [{ open: true, m: 20 }], screens: [{ fence: 1.7, colour: '#77706a', from: [-2.5, -1], to: [-2.5, -5] }, { fence: 1, colour: '#77706a', from: [-2.5, -5], to: [-2.5, -7] }, { fence: 1.7, colour: '#77706a', from: [-4.2, -10], to: [-4.2, -14] }] } },
  // the garage at the end of a drive on Odengatan: lying boards under a dark band, open in front
  w1409187411: { plain: true, wall: '#e2e2de', roof: '#d8dad8', trim: '#24262a', band: '#24262a', boards: 'lying', walls: 'wood', front: 93, openings: { front: [{ at: 3.7, w: 4.9, h: 2.35, kind: 'open' }], right: [] } },
  // the row of carports off Handverksgatan, its gable to the street: four open bays, then closed stores
  w1409450831: { plain: true, wall: '#687263', roof: '#b0563f', trim: '#d9d9d6', boards: 'lying', walls: 'wood', roofShape: 'gabled', chimneys: 0, front: 281,
    openings: { front: [], left: [{ at: [-1.5, -4.1, -6.7, -9.3], w: 2.3, h: 2.1, kind: 'open', deep: 5 }] } },
};
