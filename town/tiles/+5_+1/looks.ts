// How Stenhuggarevägen's rows look, as seen in Street View (refs.md says when, what is seen and what is guessed). Walls' heights,
// roofs' pitches and ridges are the laser's. A garden's stretches run from the left as seen from the street.
import type { HomeLook, HouseLooks, TileLook } from '@elmhood/town-kit';

const RED = '#8f2c20', EDGE = '#d9dad7', FELT = '#3b3e43';
/** Three homes under one low roof, all of a kind: red boards, white edges, the front with the red doors to the street behind the sheds. */
const ROW = { type: 'low', homes: 3, walls: 'wood', boards: 'standing', wall: RED, trim: EDGE, roof: FELT, roofShape: 'gabled', windows: 'plain', door: '#8e2620', dormers: 0, chimneys: 0, bay: false, gable: false, garage: false, porch: 'steps', plinth: 0.1 } as const satisfies Partial<TileLook>;
/** A shed out before the homes: a low roof. Its door, which looks to the homes, isn't drawn: too low a wall for one. */
const SHED = { plain: true, walls: 'wood', boards: 'standing', wall: RED, trim: EDGE, roof: FELT, roofShape: 'flat', eaves: 2.4, plinth: 0.1, openings: { front: [], left: [], right: [], back: [] } } as const satisfies Partial<TileLook>;

/** A home: a window, the door, the window beside it; `mirrored`: from the right. Its drive goes in beside the shed. */
const home = (garden: HomeLook['garden'], mirrored = false): HomeLook => {
  const s = mirrored ? -1 : 1;
  return { garden, openings: { front: [{ at: s * 1.8, w: 0.9, h: 1.4, y: 0.75 }, { at: s * 3.9, w: 1, h: 2.1, kind: 'door', colour: '#8e2620', main: true }, { at: s * 5.85, w: 0.85, h: 1.2, y: 0.9 }] } };
};
/** Its drive of concrete setts by the shed that stands on its left or its right, and the hedge to the next home. */
const shedLeft = { left: { hedge: 1 }, walk: 'blocks', street: [{ hedge: 1, m: 3.2 }, { drive: 'blocks', m: 4 }] } as const satisfies HomeLook['garden'];
const shedRight = { left: { hedge: 1 }, walk: 'blocks', street: [{ drive: 'blocks', m: 4 }, { hedge: 1, m: 3.2 }] } as const satisfies HomeLook['garden'];

export const looks: HouseLooks = {
  w509679754: { ...ROW, front: 171, each: [home(shedLeft), home(shedRight), home(shedLeft, true)] },
  w509679756: { ...ROW, front: 162, each: [home(shedRight), home(shedLeft), home(shedRight, true)] },
  w509679758: { ...ROW, front: 162, each: [home(shedRight), home(shedLeft), home(shedRight, true)] },
  w1422334435: { ...SHED, front: 351 },
  w1422334434: { ...SHED, front: 351 },
  w1422334433: { ...SHED, front: 162 },
  w1422334432: { ...SHED, front: 342 },
  w1422334431: { ...SHED, front: 342 },
  w1422334430: { ...SHED, front: 342 },
};
