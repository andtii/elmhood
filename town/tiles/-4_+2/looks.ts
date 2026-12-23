// How Norregårdsgatan's rows look, as seen in Street View (refs.md says when, what is seen and what is guessed). A garden's stretches
// run from the left as seen from the street, a row's homes too.
import type { HomeLook, HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#f2f2ee', HEDGE = 0.8;
/** One low storey under one roof of red tiles, all in upright boards. */
const ROW = { type: 'low', walls: 'wood', boards: 'standing', trim: WHITE, roof: '#b5654a', roofShape: 'gabled', windows: 'plain', door: WHITE, dormers: 0, chimneys: 0, bay: false, gable: false, porch: 'steps', plinth: 0.15 } as const satisfies Partial<TileLook>;
/** The laser found no roof over this one, but its points lie as high as its neighbours'. */
const UNMEASURED = { eaves: 2.6, roofHeight: 2 } as const;

/** A home of the standard kind, as seen from the street from the left: the door, the corner window, the store, the garage. `mirrored`: from the right.
 *  A hedge along the street, a path of slabs and a drive of asphalt; `screen`: so long (m) a white one of slats, between it and the home on its left. */
const home = (wall: string, { mirrored = false, screen = 2, door = WHITE } = {}): HomeLook => {
  const s = mirrored ? -1 : 1;
  const street = [{ hedge: HEDGE, m: 2 }, { path: 'slabs', m: 1.4 }, { hedge: HEDGE, m: 7.4 }, { drive: 'asphalt', m: 3.6 }] as const;
  return {
    openings: { front: [
      { at: s * 0.8, w: 0.6, h: 0.6, y: 1.55 }, { at: s * 2.8, w: 0.9, h: 2.1, kind: 'door', colour: door, main: true }, { at: s * 4.4, w: 1.6, h: 1.3, y: 1.05, panes: 2 },
      { at: s * 8.9, w: 0.6, h: 0.6, y: 1.55 }, { at: s * -2.7, w: 0.8, h: 1.6, y: 0.1, kind: 'hatch', colour: wall }, { at: s * -1.35, w: 2.3, h: 2.1, kind: 'garage', colour: WHITE },
    ] },
    garden: { street: mirrored ? [...street].reverse() : [...street], ...(screen > 0 && { screens: [{ fence: 1.8, colour: WHITE, from: [0, 0], to: [0, screen] }] }) },
  };
};
const GREIGE = '#c4c0b0', YELLOW = '#e3d08c', PALE = '#e6d490', LIGHT = '#ecdfa8', RED = '#7e2822';
const row = (n: number, wall: string, mirrored = false, screen = 2): HomeLook[] => Array.from({ length: n }, (_, i) => home(wall, { mirrored, screen: i ? screen : 0 }));

/** Open lawn to the court, a block of hedge at its left end; `OPEN` without the hedge, `BEHIND` where a house stands before it: the paving goes to the drive. */
const OPEN = { street: [{ open: true, m: 1.5 }, { path: 'slabs', m: 1.4 }, { open: true, m: 7.6 }, { drive: 'asphalt', m: 4 }] } as const satisfies HomeLook['garden'];
const COURT = { street: [{ hedge: 1, m: 1.5 }, ...OPEN.street.slice(1)] } satisfies HomeLook['garden'], BEHIND = { walk: 'asphalt', street: [{ open: true, m: 10.5 }, { drive: 'asphalt', m: 4 }] } as const satisfies HomeLook['garden'];
/** The red ones of the long row: wide white casings, a glazed side door, no screens between them. */
const red = (door?: string, garden: HomeLook['garden'] = COURT): HomeLook => ({
  openings: { front: [
    { at: 1.1, w: 0.6, h: 0.65, y: 1.4 }, { at: 2.8, w: 0.95, h: 2.1, kind: 'door', main: true, ...(door && { colour: door }) }, { at: 4.6, w: 1.6, h: 1.2, y: 0.85, panes: 2 },
    { at: 7.8, w: 0.6, h: 0.65, y: 1.4 }, { at: -5, w: 0.9, h: 2, kind: 'door', colour: WHITE }, { at: -1.7, w: 2.4, h: 2.05, kind: 'garage', colour: WHITE },
  ] },
  garden,
});

/** The deeper end of the long row: small homes with wide windows and no garage. Some four, drawn as three: the row is cut evenly. */
const small = (door?: string): HomeLook => ({ openings: { front: [{ at: 1.9, w: 0.95, h: 2.1, kind: 'door', main: true, ...(door && { colour: door }) }, { at: 4.4, w: 1.8, h: 1.2, y: 0.9, panes: 2 }, { at: -2, w: 1.8, h: 1.2, y: 0.9, panes: 2 }] }, garden: { street: [{ open: true, m: 1.2 }, { path: 'slabs', m: 1.4 }, { open: true, m: 9 }] } });

export const looks: HouseLooks = {
  w1425233269: { ...ROW, homes: 4, front: 260, wall: GREIGE, each: row(4, GREIGE) },
  w1425229435: { ...ROW, homes: 4, front: 80, wall: GREIGE, each: row(4, GREIGE, true) },
  w1425227392: { ...ROW, homes: 3, front: 233, wall: YELLOW, roof: '#b0624a', each: row(3, YELLOW, false, 1.1) },
  w1425226963: { ...ROW, homes: 3, front: 52, wall: PALE, roof: '#a9583f', each: row(3, PALE, true) },
  w1425227391: { ...ROW, homes: 2, front: 148, wall: LIGHT, roof: '#b9674e', each: row(2, LIGHT, true) },
  w1425226962: { ...ROW, ...UNMEASURED, homes: 14, front: 322, wall: RED, roof: '#a85c42', each: [red('#64799a'), ...[COURT, COURT, COURT, BEHIND, OPEN, COURT, COURT, BEHIND, COURT, COURT].map((g) => red(undefined, g)), small('#2f5876'), small(), small()] },
};
