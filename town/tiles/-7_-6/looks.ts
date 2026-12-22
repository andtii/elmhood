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
const SPARV_N = { ...BARE, type: 'attic', walls: 'wood', boards: 'lying', ridge: 9, front: 189, trim: WHITE, windows: 'split', door: WHITE, garage: WHITE } as const satisfies Partial<TileLook>;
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
  w1349806038: { wall: '#25242a', walls: 'wood', trim: WHITE, roof: '#3c3e3b', plain: true },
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
  w1349805988: { ...SPARV_N, wall: '#9c2f2b', trim: BLACK, roof: '#6b5a4a' },
  w1349805987: { ...SPARV_N, wall: '#7f9fc4', roof: '#55504b' },
  w1349805977: { ...SPARV_N, roofHeight: 2.8, wall: '#f1f1ee', roof: '#4f4a47', chimneys: 0 },
};
