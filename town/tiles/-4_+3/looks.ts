// Rådjursvägen as seen in Street View (June 2011 along the street; May 2026 from Norregårdsgatan, for the
// houses at its east end). refs.md says what was seen and what is guessed. Walls' heights, roofs and
// ridges are the laser's, except where a line says otherwise.
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#efeeea', SLATE = '#45484b', DARK = '#2b2c2e';
/** The street's houses are all of a kind: low, of standing panels, white trim, a low roof of dark tiles, one step up to the door. */
const LOW = { type: 'low', walls: 'wood', boards: 'standing', trim: WHITE, roof: SLATE, windows: 'plain', dormers: 0, bay: false, porch: 'steps' } as const satisfies Partial<TileLook>;
/** Their outbuildings: the house's panels, a white door. */
const SHED = { plain: true, walls: 'wood', boards: 'standing', trim: WHITE, roof: SLATE } as const satisfies Partial<TileLook>;
/** Which way the houses look: those on the street's north-east side, on its south-west side, and at its west end. */
const SW = 241, NE = 61, S = 162;

// What they have in common: windows with their sills at 0.95 m, a bay of white boards beside the front door, a garage door of white panels.
const win = (at: number, w = 1.1, panes = 1) => ({ at, w, h: 1.15, panes });
const bay = (at: number, colour: string = WHITE) => ({ at, w: 2.4, h: 1.15, panes: 2, out: 0.6, from: 0, colour });
const door = (at: number, colour: string = WHITE) => ({ at, w: 0.95, h: 2, kind: 'door', main: true, colour }) as const;
const port = (at: number, w = 2.4) => ({ at, w, h: 2.05, kind: 'garage', colour: WHITE }) as const;
/** The entrance under the end of the gable's roof: a window and the front door in the wall behind. */
const entrance = (w: number) => ({ at: w / 2, w, h: 2.2, kind: 'open', deep: 2, back: w > 2 ? [win(0.75, 0.8), door(w - 0.7)] : [door(w / 2)] }) as const;

export const looks: HouseLooks = {
  // the east end, its gable to the street, seen in 2026: white, one narrow window, a glazed railing round the terrace, a picket fence
  w1149756619: {
    ...LOW, wall: WHITE, front: 143,
    openings: { front: [{ at: 6, w: 0.6, h: 1.4, y: 0.95 }], front2: [win(1.4, 1.4, 2), door(3.7)] },
    garden: {
      street: [{ fence: 0.9, colour: WHITE, m: 20 }],
      decks: [{ along: [11.9, 16.6], out: [-5.4, -1.2], h: 0.2 }], screens: [{ fence: 0.9, colour: '#b7c2c4', boards: true, from: [12, -1.3], to: [16.5, -1.3] }],
      plants: [[15.5, 2, 'birch', 6], [-1.4, -1, 'bush', 1.6]],
    },
  },
  // blue, a bay beside the door, the garage set back at the left end; clipped thujas along the path
  w1149756620: {
    ...LOW, wall: '#5d7f9b', gable: '#5d7f9b', front: SW,
    openings: { front: [win(2.6, 1.9, 2), bay(5.9), door(8.1), win(10.4)], front2: [port(2.3)] },
    garden: {
      street: [{ open: true, m: 1.5 }, { drive: 'asphalt', m: 3.4 }, { open: true, m: 8 }, { path: 'slabs', m: 1.4 }, { open: true, m: 5 }], left: { hedge: 1.5 }, right: { hedge: 1.4 },
      plants: [[5.2, 2.6, 'thuja', 4.6], [2.2, 0.8, 'bush', 0.8], [9.6, 2.2, 'thuja', 2.1], [11, 1.7, 'thuja', 2], [12.3, 2.5, 'thuja', 2.1]],
    },
  },
  // light grey, its garage at the left end under a lower roof; the laser didn't measure it, and the
  // map's hipped roof is a gabled one, as low as its neighbours'
  w1149756621: {
    ...LOW, wall: '#c9cbc9', roofShape: 'gabled', roofHeight: 1.6, front: SW, chimneys: [{ at: 11, colour: 'metal', w: 0.5 }],
    openings: { front: [{ ...win(2.8, 1.9, 2), awning: '#5a5c5e' }, bay(5.9, '#d9dad8'), door(8.5, '#84888a'), { ...win(10.7, 0.9), awning: '#5a5c5e' }], front2: [port(1.9), { at: 4.4, w: 0.9, h: 2, kind: 'door', colour: '#84888a' }, win(6.6, 0.6)] },
    garden: { street: [{ open: true, m: 1 }, { drive: 'blocks', m: 6 }, { open: true, m: 13 }], left: { hedge: 1.7 }, right: { hedge: 1.4 }, walk: 'blocks', plants: [[7.6, 6, 'mailbox']] },
  },
  // its neighbour's shed, of that house's dark panels, a white door
  w1149756622: { ...SHED, wall: '#45443f', front: 193, openings: { front: [{ at: 2.8, w: 0.95, h: 2, kind: 'door', colour: WHITE }] } },
  // dark grey-brown panels; in the gable to the street a small window and the garage, the entrance under its left end
  w1149756623: {
    ...LOW, wall: '#45443f', front: 193,
    openings: { front: [entrance(1.6), win(3.2, 0.95), port(6.4, 2.6)], front2: [] },
    garden: { street: [{ open: true, m: 9 }, { drive: 'blocks', m: 4 }, { open: true, m: 5 }], left: { hedge: 1.7 }, right: { hedge: 1.8 }, plants: [[5, 3.6, 'leafy', 4.2], [8, 2.6, 'bush', 1.8], [10.3, 0.9, 'bush', 1.1]] },
  },
  // white, a terrace with a dark railing in the corner, shrubs and a wall of boulders to the street, a flagpole
  w1149756624: {
    ...LOW, wall: WHITE, front: S,
    openings: { front: [entrance(2.4), port(7.6)], front2: [win(5, 2.4, 3)] },
    garden: {
      street: [{ shrubs: 1.5, m: 6 }, { stones: 0.7, m: 10 }, { drive: 'blocks', m: 4 }],
      decks: [{ along: [3, 7.1], out: [-3.7, -0.4], h: 0.2, colour: '#5a4c42' }], screens: [{ fence: 0.9, colour: '#4a403a', rails: true, from: [3.1, -0.5], to: [7, -0.5] }],
      plants: [[1.2, 3, 'flagpole', 9], [-1.5, 1, 'fruit', 4], [11.4, 1.2, 'fruit', 3.6]],
    },
  },
  // blue-grey, the same house: a small door, a window and the garage in the gable, the entrance under its left end
  w1149756625: {
    ...LOW, wall: '#7f93a6', gable: '#7f93a6', front: S,
    openings: { front: [entrance(2.9), { at: 3.55, w: 0.85, h: 1.95, kind: 'door', colour: '#dfe3e4' }, win(4.8, 0.85), port(7.4, 2.2)], front2: [{ at: 5, w: 1.8, h: 2.05, kind: 'door', panes: 2, colour: WHITE, awning: '#b0505a' }] },
    garden: { street: [{ stones: 0.55, m: 9 }, { open: true, m: 4 }, { drive: 'asphalt', m: 3.6 }, { open: true, m: 2 }], plants: [[2.4, -2.4, 'bush', 1.9], [7, 0.8, 'bush', 2], [-1, 3.5, 'fruit', 3]] },
  },
  // Falu red, a white bay beside the white door; a white picket fence to the street with a path of slabs through it
  w1149756629: {
    ...LOW, wall: '#8e2f25', front: NE,
    openings: { front: [win(2.2, 1.15), door(4.4), bay(7.2), win(10.5, 1.8, 2)], front2: [port(2.6)] },
    garden: {
      street: [{ fence: 0.9, colour: WHITE, m: 12 }, { path: 'slabs', m: 1.6 }, { fence: 0.9, colour: WHITE, m: 9 }, { drive: 'asphalt', m: 3.6 }], left: { hedge: 1.9 },
      plants: [[0.3, 2.2, 'bush', 2], [10.6, 2.2, 'bush', 2.4]],
    },
  },
  // grey-green, the same house: a white door and bay, a brown roof with a chimney; a hedge to the street and the drive at its right
  w1149756630: {
    ...LOW, wall: '#64786c', roof: '#4a3b33', front: NE, chimneys: [{ at: 7, colour: 'metal', w: 0.6 }],
    openings: { front: [win(2.2, 1.2), door(4.5), bay(7.3), win(10.5, 1.8, 2)], front2: [port(2.6)] },
    garden: { street: [{ hedge: 1.3, m: 14 }, { drive: 'asphalt', m: 3.8 }, { open: true, m: 2 }], left: { hedge: 1.6 }, right: { hedge: 1.5 }, plants: [[10.4, 2.2, 'leafy', 3.6], [9, 1.8, 'bush', 2]] },
  },
  // very light grey, one window longer; the garage set back at the right end, a dark fence of three rails
  w1149756631: {
    ...LOW, wall: '#dcdedc', front: NE, chimneys: [{ at: 11.5, colour: 'metal', w: 0.5 }],
    openings: { front: [win(2.1, 1.8, 2), win(5.5), door(7.6), bay(10.1), win(13.1, 1.7, 2)], front2: [port(2.5)] },
    garden: { street: [{ path: 'slabs', m: 1.5 }, { fence: 1, colour: DARK, rails: true, m: 13 }, { drive: 'asphalt', m: 3.8 }, { open: true, m: 1.5 }], right: { hedge: 1.7 }, plants: [[10.4, 2.4, 'bush', 2.1], [1, 1.6, 'bush', 1.3]] },
  },
  // white under a red tiled roof; a small window and the garage in the gable, the entrance under its left end
  w1149756632: {
    ...LOW, wall: WHITE, roof: '#a5533a', front: 140,
    openings: { front: [entrance(2.4), win(4.3, 0.85), port(7.2)], front2: [win(5.9, 0.9)] },
    garden: { street: [{ open: true, m: 9 }, { drive: 'asphalt', m: 4 }, { open: true, m: 6 }], right: { hedge: 2.2 } },
  },
  // dark grey, its gable to the turning circle, seen from a distance over its hedge
  w1149756633: { ...LOW, wall: '#5f605e', gable: '#5f605e', front: 143, garden: { street: [{ hedge: 1.4, m: 12 }, { drive: 'asphalt', m: 4 }], right: { hedge: 1.5 } } },
  // its neighbour's garage, white, a white door
  w1149756636: { ...SHED, wall: WHITE, front: 325, openings: { front: [port(2.6)] } },
  // white, its gable to the street: a grey door, a wide window by the terrace; a clipped hedge to the street
  w1149756637: {
    ...LOW, wall: WHITE, front: 325,
    openings: { front: [door(3.4, '#6f767e'), win(7, 2, 2)] },
    garden: { street: [{ hedge: 1.1, m: 13 }, { drive: 'blocks', m: 4 }], left: { hedge: 1.6 } },
  },
  // dark blue, its gable to the street; a fence of three rails, a fruit tree, and the garage beside it with a carport built on
  w1149756638: {
    ...LOW, wall: '#3a506c', gable: '#3a506c', front: 323,
    openings: { front: [win(-1.3, 1.1)], front2: [door(2.5)] },
    garden: {
      street: [{ fence: 0.9, colour: '#a08c72', rails: true, m: 20 }, { open: true, m: 5 }], right: { hedge: 1.7 }, plants: [[5.5, 3, 'fruit', 3.6]],
      buildings: [{ is: 'carport', along: [15.2, 18], out: [1, -5.5], h: 2.5, wall: '#3a506c', trim: WHITE }],
    },
  },
  // the garage: gabled, a white door (the laser took its low roof and the carport's for one)
  w1149756639: { ...SHED, wall: '#3a506c', gable: '#3a506c', front: 323, openings: { front: [port(2.35, 2.5)] } },
  // the garage of w1149756641, made a room of: a white door and no garage door
  w1149756640: { ...SHED, wall: WHITE, front: 319, openings: { front: [{ at: 3.2, w: 1, h: 2, kind: 'door', colour: WHITE }], left: [{ at: -0.9, w: 0.9, h: 1.9, kind: 'door', colour: '#dcdcd8' }] } },
  // white, its gable to the street: a white door, one low wide window; paving before it, a clipped hedge to the street
  w1149756641: {
    ...LOW, wall: WHITE, front: 319,
    openings: { front: [door(3.1), { at: 6.6, w: 2.2, h: 0.9, y: 1.25 }] },
    garden: { street: [{ hedge: 1.2, m: 12 }, { drive: 'blocks', m: 5 }], left: { hedge: 1.6 }, walk: 'blocks', plants: [[-1.8, 1.4, 'bush', 1.3]] },
  },
  // black panels under a dark roof (2026)
  w1425233282: { ...LOW, wall: '#2a2b2b', trim: '#2a2b2b' },
};
