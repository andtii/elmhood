// How the houses of Rödhakestigen, Blåmesstigen and Sparvgatan look, as seen in Street View (refs.md says what is seen and what is guessed).
// Heights, pitches and ridges are the laser's (heightSource 'laser') where it could measure; a line gives a roof's height
// only where it got nothing, by the look of it.
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const BLACK = '#1e1f21', WHITE = '#efeeea';
/** None of these has any of it, unless its line says so. */
const BARE = { roofShape: 'gabled', dormers: 0, bay: false, chimneys: 1, porch: 'steps', gable: false, garage: false, windows: 'plain' } as const satisfies Partial<TileLook>;
/** Rödhakestigen: the west side looks east, the east side west. */
const ROD_W = { ...BARE, walls: 'brick', trim: WHITE, front: 99 } as const satisfies Partial<TileLook>;
const ROD_E = { ...ROD_W, front: 279 } as const;
/** the east side in the south: the gable to the street, white or yellow brick below and boards above */
const ROD_GABLE = { ...ROD_E, ridge: 99, type: 'attic', chimneys: 0 } as const satisfies Partial<TileLook>;
/** Blåmesstigen: the west side looks east, the east side west. */
const BLA_W = { ...BARE, trim: WHITE, front: 98 } as const satisfies Partial<TileLook>;
const BLA_E = { ...BLA_W, front: 278 } as const;
/** Sparvgatan's north side: wooden houses of one kind, the gable to the street and a garage in a wing beside it. */
const SPARV_N = { ...BARE, eaves: 2.8, plinth: 0.2, type: 'attic', walls: 'wood', boards: 'lying', ridge: 9, front: 189, trim: WHITE, windows: 'split', door: WHITE, garage: WHITE } as const satisfies Partial<TileLook>;
/** the south side: the same houses seen from the north, red and black */
const SPARV_S = { ...SPARV_N, front: 9, trim: BLACK, band: BLACK, door: BLACK } as const satisfies Partial<TileLook>;
/** and two brick houses with a high gable of boards to the street, the door in the side wall */
const SPARV_B = { ...BARE, type: 'attic', walls: 'brick', ridge: 9, front: 9, trim: WHITE, door: WHITE, eaves: 2.7, plinth: 0.2 } as const satisfies Partial<TileLook>;
const FLAT_CARPORT = { plain: 'carport', roofShape: 'flat' } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  // Rödhakestigen, the west side from the north
  w1349805982: { ...ROD_W, front: 189, roofShape: 'hipped', roofHeight: 2.6, ridge: 99, type: 'low', wall: '#a3503a', trim: BLACK, roof: '#2b2e33', door: BLACK, windows: 'split', plinth: 0.4, garage: BLACK, garageDoors: 2, garageSide: 'right' },
  w1349805984: { ...ROD_W, roofShape: 'hipped', type: 'low', wall: '#80654f', trim: BLACK, roof: '#2d2f33', door: BLACK, plinth: 0.5, garage: '#4a4c4e', garageSide: 'right' },
  w1349805983: { ...FLAT_CARPORT, wall: '#3a3532', trim: BLACK },
  w1349805986: { ...ROD_W, ridge: 9, type: 'low', wall: '#a8503c', trim: BLACK, roof: '#34373b', door: '#8a8c8c', plinth: 0.6 },
  w1349805985: { wall: '#3a3532', trim: BLACK, roof: '#34373b', plain: true },
  w1349806018: { ...FLAT_CARPORT, wall: '#35332f', trim: BLACK },
  w1349806020: { ...ROD_W, ridge: 9, type: 'attic', wall: '#c2a469', gable: '#b9bdbd', roof: '#85867f', door: WHITE, chimneys: 0, roofWindows: 1 },
  w1349806019: { wall: '#e6e8e6', walls: 'wood', boards: 'lying', trim: WHITE, plain: true },
  w1349806022: { ...ROD_W, ridge: 99, type: 'low', wall: '#c9ae7a', gable: '#96928f', roof: '#3a3b3d', plinth: 0.5 },
  w1349806021: { wall: '#8e8c89', walls: 'wood', trim: WHITE, plain: true },
  w1349806024: { ...ROD_W, ridge: 99, type: 'low', wall: '#c4ab78', gable: '#eeeeec', roof: '#2f3338', porch: 'gabled', plinth: 0.5 },
  w1349806023: { wall: '#e8e8e6', walls: 'wood', trim: WHITE, plain: true },
  w1349806025: { ...ROD_W, ridge: 9, type: 'attic', walls: 'wood', wall: '#8b9bb0', roof: '#2d3035', windows: 'cross', dormers: 1, dormer: 'shed' },
  // the east side from the north
  w1349805981: { ...ROD_E, roofShape: 'hipped', ridge: 9, type: 'low', wall: '#573a35', trim: BLACK, roof: '#2e3236', door: '#5a3a28', windows: 'split', plinth: 0.4, garage: BLACK, garageSide: 'right' },
  w1349805980: { ...ROD_E, ridge: 9, type: 'low', wall: '#4a3a35', gable: '#e8e8e4', trim: BLACK, roof: '#37302e', door: WHITE, garage: WHITE, garageSide: 'left' },
  w1349805979: { ...ROD_E, roofHeight: 4, ridge: 9, type: 'attic', wall: '#5a3530', trim: BLACK, roof: '#2b2d31', door: '#26402f', windows: 'split', roofWindows: 1 },
  w1349806039: { ...ROD_GABLE, wall: '#b8935a', gable: '#25242a', roof: '#3c3e3b', door: WHITE, windows: 'cross', porch: 'hung' },
  w1349806038: { front: 9, ridge: 99, eaves: 2.4, wall: '#2b2723', walls: 'wood', boards: 'standing', trim: '#b9b9b5', roof: '#5f544b', plain: true,
    openings: { front: [{ at: 1.2, w: 0.8, h: 0.35, y: 1.45 }, { at: 3.2, w: 0.8, h: 0.35, y: 1.45 }, { at: 5.1, w: 0.8, h: 0.35, y: 1.45 }, { at: 7, w: 0.8, h: 0.35, y: 1.45 }], left: [], right: [{ at: 2.9, w: 2.5, h: 2.1, kind: 'garage', colour: '#3a2c22' }] } },
  w1349806034: { ...ROD_GABLE, wall: '#ecebe7', gable: '#dddad0', trim: '#6f7d88', roof: '#45434a', door: WHITE },
  w1349806033: { ...FLAT_CARPORT, wall: '#e8e8e6', trim: WHITE },
  w1349806032: { ...ROD_GABLE, wall: '#eceae6', gable: '#6b757c', roof: '#45433f', door: WHITE },
  w1349806031: { ...FLAT_CARPORT, wall: '#8d8f8e', trim: WHITE },
  w1349806030: { ...ROD_GABLE, wall: '#a08a55', gable: '#2b2826', roof: '#3b3a38', windows: 'split' },
  w1349806029: { ...FLAT_CARPORT, wall: '#2b2826', trim: BLACK },
  // Blåmesstigen, the west side from the north
  w1349805995: { ...BLA_W, front: 189, ridge: 9, type: 'attic', walls: 'wood', boards: 'lying', wall: '#6e3029', trim: '#3b2a25', roof: '#a58b78', door: '#5a3a28', plinth: 0.3, chimneys: 0, balcony: '#3b2a25' },
  w1349805994: { wall: '#6e3029', walls: 'wood', trim: '#3b2a25', roof: '#a58b78', plain: true },
  w1349805996: { ...BLA_W, ridge: 9, type: 'attic', walls: 'brick', wall: '#b9bbbd', gable: '#25262a', trim: BLACK, roof: '#25272b', door: '#66696b', chimneys: 0, dormers: 1, dormer: 'shed', garage: '#2b2d2f', garageSide: 'right' },
  w1349805997: { ...BLA_W, roofShape: 'hipped', roofHeight: 2.4, type: 'low', walls: 'brick', wall: '#ecebe7', trim: '#3a2e2a', roof: '#6a5f57', door: '#3a2e2a', garage: '#4b3428' },
  w1349805998: { ...BLA_W, ridge: 98, type: 'attic', walls: 'brick', wall: '#f0f0ee', gable: '#dfe1e1', roof: '#5c6066', door: WHITE, porch: 'veranda' },
  w1349805999: { wall: '#dfe1e1', walls: 'wood', trim: WHITE, roof: '#5c6066', plain: true },
  w1349806001: { ...BLA_W, ridge: 9, type: 'low', walls: 'brick', wall: '#a4482f', roof: '#2d2e30', door: WHITE, plinth: 0.3 },
  w1349806000: { wall: '#ecebe6', walls: 'wood', trim: WHITE, plain: true },
  w1349806003: { ...BLA_W, ridge: 9, type: 'low', walls: 'brick', wall: '#b0523a', gable: '#d6d5cf', roof: '#8b7d70', door: '#c4c6c5', chimneys: 2, plinth: 0.3 },
  w1349806002: { wall: '#d6d5cf', walls: 'wood', trim: WHITE, plain: true },
  w1349806005: { ...BLA_W, roofHeight: 4, ridge: 98, type: 'attic', walls: 'brick', wall: '#7a4a3c', gable: '#efefec', roof: '#2b2d31', door: WHITE, windows: 'cross', plinth: 0.3 },
  w1349806004: { wall: '#7a4a3c', walls: 'brick', trim: BLACK, plain: true },
  // the east side from the north
  w1349805993: { ...BLA_E, ridge: 7, type: 'low', walls: 'brick', wall: '#d5d1c8', gable: '#7b8a94', roof: '#6f6e6c', door: '#8a8c8c', plinth: 0.5 },
  w1349805992: { wall: '#7b8a94', walls: 'wood', boards: 'standing', trim: WHITE, plain: true },
  w1349805991: { ...BLA_E, ridge: 9, type: 'attic', walls: 'brick', wall: '#dcdad4', gable: '#ecebe6', roof: '#26282a', door: WHITE, plinth: 0.3, roofWindows: 1 },
  w1349805990: { wall: '#e9e9e6', walls: 'wood', boards: 'lying', trim: WHITE, plain: true },
  w1349805989: { ...BLA_E, ridge: 99, type: 'attic', walls: 'brick', wall: '#e6e2d8', gable: '#25262a', roof: '#7a6654', chimneys: 2, garage: '#2b2d2f' },
  w1349806013: { ...BLA_E, front: 9, ridge: 99, type: 'low', walls: 'brick', wall: '#4b3c34', gable: '#26302f', trim: BLACK, roof: '#4b4e50', door: BLACK, chimneys: 2, plinth: 0.5 },
  w1349806010: { ...BLA_E, ridge: 99, type: 'attic', walls: 'brick', wall: '#84503f', gable: '#35433f', roof: '#453b37', door: WHITE, windows: 'cross', plinth: 0.3, roofWindows: 2, roofWindowSide: 'left' },
  w1349806011: { wall: '#35433f', walls: 'wood', trim: WHITE, roof: '#453b37', plain: true },
  w1349806008: { ...BLA_E, ridge: 8, type: 'low', walls: 'brick', wall: '#4a3a35', roof: '#4a4b50', door: WHITE, plinth: 0.4, garage: WHITE, garageSide: 'right' },
  w1349806007: { ...BLA_E, front: 8, ridge: 98, type: 'attic', walls: 'wood', boards: 'standing', wall: '#2c2622', trim: '#c9c4bb', roof: '#3f3835', door: '#6b3020', windows: 'cross', plinth: 0.4, roofWindows: 1 },
  w1349806006: { ...FLAT_CARPORT, wall: '#2c2622', trim: BLACK },
  // Sparvgatan, the north side from the west
  w1349805988: { ...SPARV_N, wall: '#9a3630', trim: BLACK, battens: '#9a3630', band: BLACK, roof: '#6f6151',
    openings: { front: [{ at: 4.45, w: 2.5, h: 2.1, kind: 'garage', colour: WHITE }], front2: [{ at: 2.5, w: 1.65, h: 1.2, y: 0.9, panes: 2 }, { at: 3.6, w: 1.4, h: 1.15, y: 3.05, panes: 2 }, { at: -0.8, w: 0.95, h: 2.05, kind: 'door', colour: '#dcdedc', main: true }],
      left2: [{ at: 2.6, w: 0.9, h: 2, kind: 'door', colour: WHITE }], right: [{ at: 6.6, w: 0.6, h: 1.4, y: 0.9 }, { at: 8.4, w: 1.3, h: 1.2, y: 1, panes: 2 }, { at: 10.4, w: 0.6, h: 0.9, y: 1.3 }] },
    garden: { street: [{ hedge: 1.2, m: 12 }, { drive: 'asphalt', m: 6.5 }, { open: true, m: 3.5 }], right: { hedge: 1.5 }, walk: 'asphalt',
      plants: [[0.5, -1, 'leafy', 9], [2, 2, 'fruit', 4], [1.2, -4.8, 'bush', 1.4], [2.9, -4.8, 'bush', 1.4], [-1.3, -5, 'bush', 3], [3.4, -0.6, 'bins'], [16, 3.5, 'mailboxes']] } },
  w1349805987: { ...SPARV_N, wall: '#7d9cc0', battens: '#7d9cc0', band: WHITE, roof: '#544b46',
    openings: { front: [{ at: 4.6, w: 2.6, h: 2.1, kind: 'garage', colour: WHITE }], front2: [{ at: 3.6, w: 1.4, h: 1.1, y: 3.05, panes: 2 }, { at: -1.8, w: 0.5, h: 1.3, y: 0.9 }, { at: -0.8, w: 0.95, h: 2.05, y: 0.35, kind: 'door', colour: WHITE, panes: 1, main: true }],
      left2: [{ at: 2.6, w: 0.9, h: 2, kind: 'door', colour: WHITE }], right: [] },
    garden: { street: [{ hedge: 1.6, m: 11 }, { open: true, m: 0.8 }, { shrubs: 1.6, m: 3 }, { drive: 'asphalt', m: 7 }, { open: true, m: 4 }], right: { hedge: 1.5 }, walk: 'asphalt',
      plants: [[0.8, 0, 'bush', 2.5], [-2, -1, 'leafy', 4], [3.5, 0.5, 'bush', 2.4], [3.6, -2, 'bush', 1.2], [16.8, 2.5, 'birch', 9], [14.5, -6, 'spruce', 7.5], [14.7, -10, 'spruce', 8], [5, -19, 'birch', 12], [13, -0.8, 'bins']] } },
  w1349805977: { ...SPARV_N, roofHeight: 2.8, wall: '#f0f0ec', battens: WHITE, band: WHITE, roof: '#5f564e',
    openings: { front: [{ at: -1.6, w: 2.5, h: 2.1, kind: 'gate', colour: WHITE }], front2: [{ at: 5, w: 2.05, h: 1.1, y: 1.05, panes: 3 }, { at: -0.6, w: 0.95, h: 2.05, kind: 'door', colour: WHITE, panes: 3, main: true }],
      right: [{ at: 6.4, w: 0.5, h: 1.4, y: 0.9 }, { at: 8.1, w: 1.1, h: 1.4, y: 0.9, panes: 2 }, { at: 9.8, w: 0.5, h: 1.4, y: 0.9 }] },
    garden: { street: [{ shrubs: 1.2, m: 10 }, { wall: 0.4, colour: '#8f8b82', m: 9 }, { drive: 'blocks', m: 8.5 }, { open: true, m: 11 }], right: { hedge: 0.7 }, walk: 'blocks',
      plants: [[-4, 1.5, 'fruit', 4], [-0.5, 1.5, 'bush', 2.5], [3, 1.2, 'bush', 2], [1, -2.5, 'thuja', 7], [-3, -4, 'leafy', 11], [6, -22, 'birch', 12], [17.8, -2.7, 'bins']] } },
  w1349805978: { wall: '#45403a', walls: 'wood', boards: 'standing', trim: '#45403a', roof: '#75695c', plain: true },
  // the south side from the west
  w1349806014: { front: 9, wall: '#8f342e', walls: 'wood', boards: 'lying', trim: BLACK, battens: '#8f342e', plain: true, openings: { front: [{ at: 2.1, w: 2.5, h: 2, kind: 'gate', colour: '#232a27' }], right: [] } },
  w1349806015: { ...SPARV_S, wall: '#8f342e', battens: '#8f342e', roof: '#574c44',
    openings: { front: [{ at: 0.6, w: 0.8, h: 2.1, kind: 'door', colour: BLACK }, { at: 4.5, w: 2.4, h: 2.1, kind: 'gate', colour: '#232a27' }], front2: [{ at: 2.5, w: 1.4, h: 1.1, y: 1, panes: 2 }, { at: 3.6, w: 1.3, h: 1.1, y: 3.05, panes: 2 }, { at: -0.9, w: 0.95, h: 2.05, kind: 'door', colour: '#232a27', main: true }],
      left2: [{ at: 2.6, w: 0.9, h: 2, kind: 'door', colour: BLACK }] },
    garden: { street: [{ open: true, m: 14 }, { drive: 'asphalt', m: 13 }], left: { shrubs: 0.9 }, right: { fence: 0.5, colour: BLACK, rails: true }, walk: 'gravel',
      plants: [[4.2, 2.2, 'bush', 1], [2.6, 2.4, 'bush', 0.7], [2.5, -4.6, 'bush', 1.3], [-0.8, -4.6, 'bush', 3.5], [-5, 3.5, 'bins'], [-2, -13, 'pine', 15]] } },
  w1349806016: { ...SPARV_S, wall: '#97342f', battens: '#97342f', roof: '#3f4246',
    openings: { front: [{ at: 0.6, w: 0.8, h: 2, kind: 'door', colour: BLACK }, { at: 4.6, w: 2.6, h: 2.1, kind: 'garage', colour: BLACK }], front2: [{ at: 2.2, w: 1.4, h: 1.1, y: 1, panes: 2 }, { at: 3.6, w: 1.3, h: 1.1, y: 3.05, panes: 2 }, { at: -0.9, w: 0.95, h: 2.05, y: 0.4, kind: 'door', colour: BLACK, main: true }],
      left2: [{ at: 2.6, w: 0.9, h: 2, kind: 'door', colour: BLACK }], right: [{ at: 8.5, w: 0.5, h: 1.2, y: 1 }, { at: 10.5, w: 0.5, h: 1.2, y: 1 }] },
    garden: { street: [{ open: true, m: 14 }, { drive: 'asphalt', m: 7 }, { open: true, m: 8 }], walk: 'asphalt',
      plants: [[0.4, -2.8, 'bush', 3.2], [3.4, -4.4, 'bush', 1.6], [1, 3, 'bush', 1], [-1.5, 3.2, 'bush', 1.2], [-3, -14, 'birch', 11], [3, -20, 'pine', 15]] } },
  w1349806017: { ...SPARV_S, ridge: 99, walls: 'brick', boards: undefined, wall: '#a8916a', gable: '#2e2a27', trim: '#4a4038', band: undefined, roof: '#4e4744', roofWindows: 2, chimneys: 0, eaves: 2.7, plinth: 0.3,
    openings: { front: [{ at: 1.3, w: 1.1, h: 1.2, y: 1, panes: 3, bars: true }, { at: 3.5, w: 1.1, h: 1.2, y: 1, panes: 3, bars: true }, { at: 6.2, w: 0.95, h: 2.05, y: 0.4, kind: 'door', colour: '#3a2c22', main: true }, { at: 9.6, w: 1.3, h: 1.2, y: 1, panes: 3, bars: true }, { at: 12.4, w: 1.4, h: 1.2, y: 1, panes: 3, bars: true }] },
    garden: { street: [{ drive: 'blocks', m: 5 }, { open: true, m: 24 }], walk: 'slabs',
      plants: [[0.5, 4.5, 'bush', 2.8], [8, 1.5, 'bush', 2.6], [2.4, 2.1, 'thuja', 1.8], [16, -3, 'fruit', 4.5], [-0.6, 6, 'mailbox']] } },
  w1349806040: { ...FLAT_CARPORT, wall: '#25211e', trim: BLACK },
  w1349806041: { ...SPARV_B, wall: '#b08d55', gable: '#dcdacb', roof: '#74777a',
    openings: { front: [{ at: 2.9, w: 2, h: 1.3, y: 0.95, panes: 2 }, { at: 5.9, w: 2, h: 1.3, y: 0.95, panes: 2 }, { at: 3.5, w: 0.9, h: 1.2, y: 3.7 }, { at: 5.4, w: 0.9, h: 1.2, y: 3.7 }], left: [{ at: 7.5, w: 0.95, h: 2.05, kind: 'door', colour: WHITE, main: true }, { at: 9.6, w: 0.6, h: 0.6, y: 1.5 }] },
    garden: { street: [{ hedge: 1.2, m: 1 }, { drive: 'asphalt', m: 7 }, { hedge: 1.45, m: 13 }],
      plants: [[3.3, 1.1, 'bush', 1.6], [10.2, -3, 'bush', 2.4], [10.4, -6, 'bush', 2.8], [11, -9, 'leafy', 6]] } },
  w1349806043: { ...SPARV_B, wall: '#c2a266', gable: '#5e2028', roof: '#4a4d50',
    openings: { front: [{ at: 2.9, w: 2.2, h: 1.25, y: 0.9, panes: 4, bars: true }, { at: 6, w: 2.2, h: 1.25, y: 0.9, panes: 4, bars: true }, { at: 3.4, w: 1, h: 1.3, y: 3.6, panes: 2, bars: true }, { at: 5.4, w: 1, h: 1.3, y: 3.6, panes: 2, bars: true }],
      left: [{ at: -5.5, w: 0.95, h: 2.05, kind: 'door', colour: WHITE, panes: 2, main: true }, { at: -7.3, w: 0.6, h: 0.6, y: 1.5 }, { at: -10, w: 1.1, h: 1.1 }] },
    garden: { street: [{ hedge: 1.2, m: 4.5 }, { drive: 'asphalt', m: 5 }, { open: true, m: 2.2 }, { hedge: 1.2, m: 10.5 }], left: { hedge: 1.2 }, right: { hedge: 1.5 },
      plants: [[-6.5, 3, 'bush', 2.8], [-8, -11, 'bush', 3], [0.8, 3.5, 'bins']] } },
};
