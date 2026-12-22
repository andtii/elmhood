// How Vinbärsvägen's two rows look, as seen in Street View (refs.md says when, what is seen and what is guessed). The laser
// measured two of the sheds; the other heights go by eye. A garden's stretches run from the left as seen from the street.
import type { HomeLook, HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#e6e5e1', TILES = '#85837d', FELT = '#3c3e40';
/** Four homes, the outer two a step nearer the street: white boards, a low slope of grey tiles, and over it a strip of windows high up. */
const ROW = { type: 'attic', homes: 4, walls: 'wood', boards: 'standing', wall: WHITE, trim: WHITE, roof: TILES, roofShape: 'gabled', eaves: 2.9, roofHeight: 3.2, windows: 'plain', door: '#e4e1d6', chimneys: 1, bay: false, gable: false, garage: false, porch: 'steps', plinth: 0.15 } as const satisfies Partial<TileLook>;
/** A home: a window, the door, a wide window; the strip high up is a wide dormer. */
const home = (street: NonNullable<HomeLook['garden']>['street']): HomeLook => ({
  dormerAt: { at: 3.9, w: 5.4, colour: WHITE },
  openings: { front: [{ at: 1.2, w: 1, h: 1.25, y: 0.8 }, { at: 3.75, w: 1, h: 2.1, kind: 'door', colour: '#e4e1d6', main: true }, { at: -1.5, w: 1.6, h: 1.25, y: 0.8 }] },
  garden: { street },
});
/** Lawn beside an asphalt drive, nothing round it. */
const HOME = home([{ open: true, m: 3.4 }, { drive: 'asphalt', m: 4 }]);
/** The southernmost: sheds stand all along its front, so its garden and the way in are the game's own. */
const FIRST: HomeLook = { ...HOME, garden: undefined };
const SHED = { plain: true, walls: 'wood', boards: 'standing', wall: WHITE, trim: WHITE, roof: FELT, plinth: 0.05 } as const satisfies Partial<TileLook>;
/** A shed with an open carport towards the street under the same roof. */
const WITH_CARPORT = { ...SHED, roofShape: 'flat', openings: { front: [{ at: 2.35, w: 4, h: 2.05, kind: 'open', deep: 4.6 }], left: [], right: [], back: [] } } as const satisfies Partial<TileLook>;
const ALONE = { ...SHED, eaves: 2.4, roofShape: 'flat', front: 70, openings: { front: [], left: [], right: [], back: [] } } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  w1427481836: { ...ROW, front: 56, each: [FIRST, HOME, HOME, HOME] },
  w1427481839: { ...ROW, front: 70, each: [HOME, HOME, HOME, HOME] },
  // before the first row
  w1427481830: { ...WITH_CARPORT, front: 58 },
  w1427481829: { ...WITH_CARPORT, front: 57 },
  w1427481838: { ...WITH_CARPORT, eaves: 2.6, front: 54 },
  w1427481851: { ...WITH_CARPORT, eaves: 2.6, front: 57 },
  // before the second
  'lm-8120_-12985': ALONE,
  'lm-8148_-13063': ALONE,
  'lm-8174_-13136': ALONE,
  'lm-8199_-13209': ALONE,
};
