// What stands between a house and its street, as seen: a line in looks.ts says it (`garden`), and the gardens' plan
// (apps/client/src/world/gardens/seen.ts) lays it out. Plain data.
import type { TileLook } from './tile-looks.ts';

export type Paving = 'asphalt' | 'gravel' | 'slabs' | 'blocks';

/** A fence, `fence` metres high over the ground with what it stands on. Of pickets one sees between, or closed when it is over 1.4 m; `boards`: closed, though it is lower; `rails`: of a few boards lying, open between them; `iron`: of
 *  upright iron bars; `mesh`: of wire netting on thin posts. `on`: it stands on a low wall or an edge of concrete or stone, so high; `pillars`: between pillars of stone or concrete, in
 *  this colour. */
export type Fence = { fence: number; colour?: string; boards?: true; rails?: true; iron?: true; mesh?: true; on?: { wall: number; colour?: string }; pillars?: string };

/** A gate in the opening of a path, a drive or a piece left open, `h` metres high: of boards, or `iron`; one leaf, before a drive two
 *  (`leaves`). It stands ajar, swung in, and is not solid: nobody is shut out. */
export type Gate = { h: number; colour?: string; iron?: true; leaves?: 1 | 2 };

/** What stands along a street. Heights in metres. */
export type Edging =
  | { hedge: number }
  /** `behind`: a hedge so high right behind it */
  | (Fence & { behind?: number }) | { wall: number; colour?: string; behind?: number } | { stones: number; behind?: number } | { shrubs: number };

/** A stretch along the street, `m` metres long. */
export type Stretch = { m: number } & (
  | Edging
  /** flowers at the street's edge */
  | { bed: number }
  /** paved from the street to the house, or `deep` metres in: a drive, a forecourt. It lies before the garage door when there is one to lie before */
  | { drive: Paving; deep?: number; gate?: Gate }
  /** a path to the front door */
  | { path: Paving; gate?: Gate }
  /** lawn, open to the street */
  | { open: true; gate?: Gate });

export type PlantKind = 'fruit' | 'leafy' | 'birch' | 'spruce' | 'pine' | 'thuja' | 'bush' | 'flowers' | 'bins' | 'shed' | 'mailbox' | 'mailboxes' | 'stone' | 'flagpole';

/** Something that stands there: metres from the house's left corner along its front (as seen from the street), metres out from
 *  its front wall (the farthest out), what, and how high it is (m). */
export type Plant = readonly [along: number, out: number, kind: PlantKind, high?: number];

export type Boundary = { hedge: number } | Fence | { wall: number; colour?: string } | { shrubs: number } | { open: true };

/** A wooden deck: from where to where along the house and out from its front wall, as a plant's; how high it lies over the ground at its outer side (m;
 *  0.15), its colour (grey), and where its steps are (left out: in the middle of the side to the street, when it is over 0.3 m high). */
export type Deck = { along: readonly [from: number, to: number]; out: readonly [from: number, to: number]; h?: number; colour?: string; steps?: readonly [along: number, out: number] };

/** A garage, a carport or a shed of the house's own that stands there in life but is on no map: from where to where along the house and out from its front wall, as
 *  a deck's (below 0: farther back). `h`: how high its walls are over the ground before it (m), or a carport's roof. `faces`: which way its door or its open end looks, as the house's sides are
 *  named (the front); its own openings' walls are named by that. Its roof is flat unless `roofShape` says; `ridge`: which way that runs, out to the street or
 *  along the front (left out: along its longer side). The rest is said as of a garage the map has. */
export type SeenBuilding = Pick<TileLook, 'wall' | 'walls' | 'boards' | 'roof' | 'roofShape' | 'roofHeight' | 'trim' | 'gable' | 'gableBoards' | 'garage' | 'garageDoors' | 'openings' | 'carportWalls' | 'solar'> & {
  is: 'garage' | 'carport' | 'shed'; along: readonly [from: number, to: number]; out: readonly [from: number, to: number]; h?: number; faces?: 'front' | 'left' | 'right' | 'back'; ridge?: 'out' | 'along';
};

export type SeenGarden = {
  /** along the street from the left, as seen from it. The lengths are fitted to the plot */
  street?: readonly Stretch[];
  /** along the plot's sides, from the street to the house's back; left out: nothing there */
  left?: Boundary; right?: Boundary;
  /** at a corner: a drive to the side street, straight out from the garage in the wall on that side, so wide (m); down to it where it is in the cellar */
  aside?: { on: 'left' | 'right'; drive: Paving; m: number };
  /** a walk along the house from the front door to the drive */
  walk?: Paving;
  /** what stands by itself in the garden, straight from one place to another, each `[along, out]` as a plant's: a screen of boards by a terrace or a drive, a
   *  wall round a corner */
  screens?: readonly (Boundary & { from: readonly [along: number, out: number]; to: readonly [along: number, out: number] })[];
  plants?: readonly Plant[];
  /** wooden decks by the house. A screen whose both ends lie on one stands on it, and is as high as is said over the deck */
  decks?: readonly Deck[];
  /** the house's own garages, carports and sheds that are on no map */
  buildings?: readonly SeenBuilding[];
};
