// How the two wooden houses at Ljungvägen's turning place look, as seen in Street View (refs.md says what is seen and what is guessed).
// The laser got neither roof: their heights are by eye.
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#efeeea', BLACK = '#1e1f21';
/** The gable to the street and a flat-roofed part at its left, in the map's outline, open in front: as Ljungvägen's others. */
const LJUNG = { roofShape: 'gabled', type: 'attic', walls: 'wood', boards: 'standing', gable: false, dormers: 0, bay: false, porch: 'steps', garage: false, windows: 'plain', plinth: 0.2 } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  w1156948498: { ...LJUNG, front: 278, ridge: 98, wall: '#8c2a2a', trim: BLACK, casings: WHITE, band: { colour: BLACK, y: 2.5, h: 0.4 }, roof: '#5e574f', door: WHITE, eaves: 2.6, roofHeight: 4.1, chimneys: 0, flat: { side: 'left', w: 4.5 },
    openings: { front: [{ at: 2.25, w: 4.1, h: 2.35, kind: 'open', deep: 5, back: [{ at: -0.8, w: 0.9, h: 2, y: 0.05, kind: 'door', colour: WHITE, main: true }] }, ...[6.3, 7.2, 9.35, 10.2].map((at) => ({ at, w: 0.78, h: 1.35, y: 1 })), ...[8, 8.9].map((at) => ({ at, w: 0.75, h: 1.4, y: 3.7 }))], right: [{ at: 8.9, w: 3, h: 2.1, y: 0.2, panes: 2 }], left: [] },
    garden: { street: [{ drive: 'blocks', m: 5 }, { hedge: 1.1, m: 17 }, { open: true, m: 5 }], left: { shrubs: 1.5 }, right: { hedge: 1.2 }, decks: [{ along: [12.4, 15.9], out: [-15.5, 0], h: 0.4, colour: '#8a6a4c' }],
      plants: [[9.5, 1.5, 'bush', 1.1], [6.5, 2, 'bush', 0.8], [3.5, 4, 'bush', 1], [11.9, 0.8, 'stone', 0.8], [23.5, 0, 'fruit', 4.5], [-0.8, 2, 'bins']] } },
  w1156948501: { ...LJUNG, front: 10, ridge: 10, wall: '#8a2f2e', trim: BLACK, band: { colour: BLACK, y: 2.5, h: 0.4 }, roof: '#6e5a4e', door: BLACK, eaves: 2.6, roofHeight: 4, chimneys: [{ at: 7.6, colour: 'metal', side: 'right' }], flat: { side: 'left', w: 4.4 },
    openings: { front: [{ at: 2.3, w: 3.7, h: 2.3, kind: 'open', deep: 4, back: [{ at: -0.8, w: 0.9, h: 2, y: 0.05, kind: 'door', colour: BLACK, main: true }] }, ...[6.4, 7.2, 9.25, 10.15].map((at) => ({ at, w: 0.7, h: 1.35, y: 1 })), ...[8, 8.9].map((at) => ({ at, w: 0.65, h: 1.4, y: 3.7 }))], left: [{ at: 0.9, w: 0.8, h: 1, y: 1.2 }, { at: 11.8, w: 0.55, h: 0.45, y: 1.7 }] },
    garden: { right: { shrubs: 2 }, plants: [[-2.5, -6.6, 'fruit', 5.5], [-3, -1.6, 'leafy', 4.5], [-4, -15.6, 'leafy', 5], [-4.5, 2.9, 'bush', 5], [-1, 12.4, 'thuja', 10]] } },
};
