// How Norregårdsgatan's rows look, as seen in Street View (refs.md says when, what is seen and what is guessed). A garden's stretches
// run from the left as seen from the street, a row's homes too.
import type { HomeLook, HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#f2f2ee', HEDGE = 0.8;
/** One low storey under one roof of red tiles, all in upright boards. */
const ROW = { type: 'low', walls: 'wood', boards: 'standing', trim: WHITE, roof: '#b5654a', roofShape: 'gabled', windows: 'plain', door: WHITE, dormers: 0, chimneys: 0, bay: false, gable: false, porch: 'steps', plinth: 0.15 } as const satisfies Partial<TileLook>;
/** The laser found no roof over these, but their neighbours' are as high. */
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

/** The same home with an awning over its corner window. */
const awning = (h: HomeLook, colour: string): HomeLook => ({ ...h, openings: { front: h.openings!.front!.map((o) => (o.panes === 2 ? { ...o, awning: colour } : o)) } });
/** The lane runs right by the wall here on the map: no room for a hedge. */
const bare = (h: HomeLook): HomeLook => ({ ...h, garden: { street: h.garden!.street!.map((q) => ('hedge' in q ? { open: true, m: q.m } : q)) } });
/** No hedge: slabs all the way in, the garage at the left. */
const PAVED = { street: [{ drive: 'asphalt', m: 3.6 }, { open: true, m: 7.4 }, { path: 'slabs', m: 3.4 }] } as const satisfies HomeLook['garden'];

/** Open lawn to the court, a block of hedge at its left end; `OPEN` without the hedge. (null, in the long row: a neighbour stands between the home and the court, and its garden is made up.) */
const OPEN = { street: [{ open: true, m: 1.5 }, { path: 'slabs', m: 1.4 }, { open: true, m: 7.6 }, { drive: 'asphalt', m: 4 }] } as const satisfies HomeLook['garden'];
const COURT = { street: [{ hedge: 1, m: 1.5 }, ...OPEN.street.slice(1)] } satisfies HomeLook['garden'];
/** The red ones of the long row: wide white casings, a glazed side door, no screens between them. */
const red = (door?: string, garden: HomeLook['garden'] | null = COURT): HomeLook => ({
  openings: { front: [
    { at: 1.1, w: 0.6, h: 0.65, y: 1.4 }, { at: 2.8, w: 0.95, h: 2.1, kind: 'door', main: true, ...(door && { colour: door }) }, { at: 4.6, w: 1.6, h: 1.2, y: 0.85, panes: 2 },
    { at: 7.8, w: 0.6, h: 0.65, y: 1.4 }, { at: -5, w: 0.9, h: 2, kind: 'door', colour: WHITE }, { at: -1.7, w: 2.4, h: 2.05, kind: 'garage', colour: WHITE },
  ] },
  ...(garden && { garden }),
});

/** The deeper end of the long row: small homes with wide windows and no garage. Some four, drawn as three: the row is cut evenly. */
const small = (door?: string, laid = true): HomeLook => ({ openings: { front: [{ at: 1.9, w: 0.95, h: 2.1, kind: 'door', main: true, ...(door && { colour: door }) }, { at: 4.4, w: 1.8, h: 1.2, y: 0.9, panes: 2 }, { at: -2, w: 1.8, h: 1.2, y: 0.9, panes: 2 }] }, ...(laid && { garden: { street: [{ open: true, m: 1.2 }, { path: 'slabs', m: 1.4 }, { open: true, m: 9 }] } }) });

/** Hjortvägen's red pairs: two homes in a row to a court, each with its own garage. The lawn, slabs to the door and asphalt to the garage; to Hjortvägen a hedge. */
const PAIR = { type: 'low', walls: 'wood', boards: 'standing', wall: '#8a2c28', trim: WHITE, roof: '#b2593d', roofShape: 'gabled', windows: 'plain', dormers: 0, chimneys: 0, bay: false, gable: false, porch: 'steps', plinth: 0.25 } as const satisfies Partial<TileLook>;
const corner = (at: number) => ({ at, w: 1.8, h: 1.4, y: 0.9, panes: 2 }), pane = (at: number, y = 0.9) => ({ at, w: 1, h: 1.4, y });
/** The garage at the left, the corner window, the door, a window. */
const garageLeft = (door: string): HomeLook => ({
  openings: { front: [{ at: 1.7, w: 2.5, h: 2.1, kind: 'garage', colour: WHITE }, corner(5.9), { at: 8.4, w: 1, h: 2.1, kind: 'door', colour: door, main: true }, pane(10.4)] },
  garden: { street: [{ drive: 'asphalt', m: 3.4 }, { open: true, m: 4.3 }, { path: 'slabs', m: 1.4 }, { open: true, m: 3 }] },
});
/** The window at the left, the door, the corner window, the garage at the right. */
const garageRight: HomeLook = {
  openings: { front: [pane(1.2), { at: 2.7, w: 1, h: 2.1, kind: 'door', colour: WHITE, main: true }, corner(5.2), { at: -1.7, w: 2.5, h: 2.1, kind: 'garage', colour: WHITE }] },
  garden: { street: [{ open: true, m: 2 }, { path: 'slabs', m: 1.4 }, { open: true, m: 5.3 }, { drive: 'asphalt', m: 3.4 }] },
};

/** Four red houses of two storeys behind the rows, each with a low wing at its south-east end; the wing's height is the laser's. */
const TALL = { type: 'two', walls: 'wood', boards: 'standing', wall: '#842b29', trim: WHITE, roof: '#77564a', roofShape: 'gabled', windows: 'plain', dormers: 0, chimneys: 0, bay: false, plinth: 0.15, flat: { side: 'left', w: 3, h: 3 } } as const satisfies TileLook;
const VILLA = { type: 'low', walls: 'wood', boards: 'standing', dormers: 0, bay: false } as const satisfies Partial<TileLook>;

/** The brick row's homes: a door and a wide window below, a narrow and a wide one above; the two to the right mirrored. */
const brick = (s: 1 | -1, door?: string): HomeLook => ({
  openings: { front: [
    { at: s * 1.5, w: 0.95, h: 2.1, kind: 'door', main: true, ...(door && { colour: door }) }, { at: s * 3.7, w: 1.7, h: 1.3, y: 0.9, panes: 2 },
    { at: s * 1.9, w: 0.6, h: 1.3, y: 3.6 }, { at: s * 4, w: 1.2, h: 1.3, y: 3.6 },
  ] },
  garden: { street: s > 0 ? [{ open: true, m: 0.9 }, { path: 'asphalt', m: 1.1 }, { hedge: 1.4, m: 3.4 }] : [{ hedge: 1.4, m: 3.4 }, { path: 'asphalt', m: 1.1 }, { open: true, m: 0.9 }] },
});

export const looks: HouseLooks = {
  w1425233269: { ...ROW, homes: 4, front: 260, wall: GREIGE, each: row(4, GREIGE) },
  w1425229435: { ...ROW, homes: 4, front: 80, wall: GREIGE, each: row(4, GREIGE, true) },
  w1425227392: { ...ROW, homes: 3, front: 233, wall: YELLOW, roof: '#b0624a', each: row(3, YELLOW, false, 1.1) },
  w1425226963: { ...ROW, homes: 3, front: 52, wall: PALE, roof: '#a9583f', each: row(3, PALE, true) },
  w1425227391: { ...ROW, homes: 2, front: 148, wall: LIGHT, roof: '#b9674e', each: row(2, LIGHT, true) },
  w1425226962: { ...ROW, ...UNMEASURED, homes: 14, front: 322, wall: RED, roof: '#a85c42', each: [red('#64799a'), ...[COURT, COURT, COURT, null, OPEN, COURT, COURT, null, COURT, COURT].map((g) => red(undefined, g)), small('#2f5876'), small(undefined, false), small()] },
  w1425227178: { ...ROW, homes: 4, front: 148, wall: '#d2ccb8', roof: '#c4694a', each: row(4, '#d2ccb8', true).map((h, i) => (i > 1 ? bare(h) : h)) },
  w1425227177: { ...ROW, ...UNMEASURED, homes: 5, front: 145, wall: LIGHT, roof: '#c0694a', each: row(5, LIGHT, true) },
  w1425226961: { ...ROW, ...UNMEASURED, homes: 5, front: 142, wall: LIGHT, roof: '#bf674a', each: row(5, LIGHT, true).map((h, i) => (i === 1 ? { ...h, garden: PAVED } : i === 2 ? awning(h, '#9a3a34') : i === 4 ? bare(h) : h)) },
  w1425227390: { ...ROW, ...UNMEASURED, homes: 6, front: 325, wall: '#dcc778', roof: '#a4604a', each: row(6, '#dcc778') },
  w1425229432: { ...ROW, homes: 3, front: 154, wall: '#eddc9c', roof: '#c56c4c', each: row(3, '#eddc9c', true).map((h, i) => (i ? h : awning(h, '#9a3a34'))) },
  w1425229433: { ...ROW, homes: 3, front: 334, wall: '#e0cc80', roof: '#a5614a', each: row(3, '#e0cc80') },
  w1425229434: { ...ROW, homes: 4, front: 285, wall: '#b9b9a6', roof: '#b8583c', each: row(4, '#b9b9a6').map((h, i) => (i < 2 ? bare(h) : h)) },
  // the house by the car park, no home: a white door between tall panes under a flat canopy
  w1420061102: { type: 'low', walls: 'wood', boards: 'standing', wall: '#4a6070', trim: WHITE, roof: '#7e4334', roofShape: 'hipped', front: 90, chimneys: 1, dormers: 0, bay: false, porch: 'hung', door: WHITE, windows: 'plain', plinth: 0.1,
    openings: { front: [{ at: 1.9, w: 0.8, h: 0.8, y: 1.3 }, { at: 4.5, w: 0.7, h: 2, y: 0.1, panes: 1 }, { at: 5.6, w: 1, h: 2.1, kind: 'door', colour: WHITE, main: true }, { at: 6.7, w: 0.7, h: 2, y: 0.1, panes: 1 }, { at: 9.3, w: 0.8, h: 0.8, y: 1.3 }], right: [{ at: 4, w: 0.5, h: 1.2, y: 1 }, { at: 8, w: 0.9, h: 0.4, y: 2 }] },
    garden: { walk: 'asphalt' } },
  // Hjortvägen's courts
  w1149756644: { ...PAIR, homes: 2, front: 52, each: [garageLeft('#4d6b4a'), garageLeft(WHITE)] },
  w1149756645: { ...PAIR, homes: 2, front: 232, each: [garageRight, garageRight] },
  w1149756649: { ...PAIR, wall: '#cfae7e', walls: 'brick', roof: '#8f5a48', homes: 2, front: 322, each: [
    { openings: { front: [{ at: 1.6, w: 0.5, h: 0.6, y: 1.4 }, { at: 2.9, w: 0.9, h: 2, kind: 'door', colour: '#e9e1c8', main: true }, { at: 5.6, w: 2.1, h: 1.2, y: 0.8, panes: 3 }, { at: 7.6, w: 0.5, h: 0.6, y: 1.4 }] }, garden: { street: [{ hedge: 1, m: 2 }, { path: 'slabs', m: 1.4 }, { hedge: 1, m: 6.6 }] } },
    { openings: { front: [{ at: 0.6, w: 0.5, h: 0.6, y: 1.4 }, { at: 2.9, w: 2.4, h: 1.2, y: 0.8, panes: 3 }, { at: -2.9, w: 0.9, h: 2, kind: 'door', colour: '#e9e1c8', main: true }], right: [] } },
  ] },
  w1149756651: { ...PAIR, type: 'two', wall: '#a4593f', walls: 'brick', upper: '#b8736a', roof: '#9a5b48', homes: 4, front: 232, each: [brick(1, '#6b1f2a'), brick(1, '#c9c9c4'), brick(-1), brick(-1)] },
  // the four between the rows and the wood
  w1086057291: { ...TALL, front: 71 },
  w1086057292: { ...TALL, front: 35, openings: { front: [{ at: 4.2, w: 0.6, h: 1, y: 1.5 }, { at: 5.8, w: 0.6, h: 1, y: 1.5 }, { at: 8, w: 1, h: 2.1, kind: 'door', main: true }, { at: 9.9, w: 1.2, h: 1.4, y: 0.8 }, { at: 5.5, w: 1.2, h: 1.4, y: 3.2 }, { at: 9.9, w: 1.2, h: 1.4, y: 3.2 }] }, garden: { street: [{ open: true, m: 7.3 }, { path: 'gravel', m: 1.4 }, { open: true, m: 5.3 }] } },
  w1086057293: { ...TALL, wall: '#a03a32', front: 36 },
  // Renvägen and Vargstigen
  w1493520009: { ...VILLA, front: 139, wall: '#f2f2ef', trim: WHITE, roof: '#85857f', roofShape: 'gabled', door: WHITE, windows: 'plain', chimneys: [{ at: 7, colour: '#8d8d88' }], porch: 'hung', plinth: 0.2,
    openings: { front: [{ at: 2.3, w: 0.95, h: 1.2, y: 1 }, { at: 6.4, w: 1.75, h: 1.2, y: 1, panes: 2 }, { at: 9.8, w: 1, h: 2.1, kind: 'door', colour: WHITE, main: true }, { at: 12.9, w: 3.4, h: 1.45, y: 1, panes: 3 }, { at: 16.5, w: 0.95, h: 1.2, y: 1 }] },
    garden: { street: [{ wall: 0.75, colour: '#cfc8ba', m: 18.5 }, { drive: 'asphalt', m: 4 }], walk: 'slabs' } },
  w1493520019: { ...VILLA, front: 322, wall: '#dcd8d0', trim: '#dcd8d0', roof: '#46464a', roofShape: 'hipped', door: WHITE, windows: 'cross', chimneys: [{ at: 14, colour: 'metal', w: 0.5 }], porch: 'hung', plinth: 0.2 },
  w1420061485: { ...VILLA, front: 180, wall: '#e6dfcf', trim: '#96362c', roof: '#c4623f', roofShape: 'gabled', door: WHITE, windows: 'plain', chimneys: 0, porch: 'gabled', plinth: 0.3, stepRail: '#9c352b', roofWindows: 1, solar: [{ cols: 4, rows: 2, at: 5 }, { cols: 4, rows: 2, at: 14 }],
    openings: { front: [{ at: 7.7, w: 1.2, h: 1.4, y: 1.1 }, { at: 10.4, w: 0.4, h: 0.9, y: 1.5 }, { at: 11.4, w: 0.4, h: 0.9, y: 1.5 }, { at: 13.1, w: 0.95, h: 2.05, y: 0.3, kind: 'door', colour: WHITE, main: true }, { at: 15.8, w: 2, h: 1.2, y: 1.1, panes: 2 }] },
    garden: { street: [{ fence: 0.9, colour: '#c79a90', rails: true, m: 12.2 }, { path: 'gravel', m: 1.4 }, { fence: 0.9, colour: '#c79a90', rails: true, m: 4 }, { drive: 'gravel', m: 5 }, { open: true, m: 1 }], plants: [[20.3, 0.5, 'leafy', 4]] } },
  w1420055493: { ...VILLA, front: 0, wall: '#e3d6b8', trim: '#96302a', roof: '#7d4a40', roofShape: 'gabled', door: WHITE, windows: 'cross', chimneys: [{ at: 11.5, colour: '#96302a' }], porch: 'gabled', plinth: 0.35, stepRail: '#9c352b', carport: 'right', roofWindows: 1,
    openings: { front: [{ at: 0.9, w: 0.5, h: 0.95, y: 1.7 }, { at: 2.8, w: 0.95, h: 2.05, y: 0.6, kind: 'door', colour: WHITE, main: true }], front2: [{ at: 2.1, w: 1.15, h: 1.35, y: 1.5 }, { at: -2, w: 2.2, h: 1.3, y: 1.4, panes: 2 }] },
    garden: { street: [{ wall: 0.4, colour: '#8f877a', m: 6.2 }, { path: 'slabs', m: 1.4 }, { wall: 0.4, colour: '#8f877a', m: 5.5 }, { drive: 'slabs', m: 4 }], left: { fence: 1, colour: '#9a948a' } } },
};
