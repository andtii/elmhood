// What stands between a house and its street, as seen: a line in looks.ts says it (`garden`), and the gardens' plan
// (apps/client/src/world/gardens/seen.ts) lays it out. Plain data.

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

export type PlantKind = 'fruit' | 'leafy' | 'birch' | 'spruce' | 'pine' | 'thuja' | 'bush' | 'flowers' | 'bins' | 'shed' | 'mailbox' | 'mailboxes' | 'stone';

/** Something that stands there: metres from the house's left corner along its front (as seen from the street), metres out from
 *  its front wall (the farthest out), what, and how high it is (m). */
export type Plant = readonly [along: number, out: number, kind: PlantKind, high?: number];

export type Boundary = { hedge: number } | Fence | { wall: number; colour?: string } | { shrubs: number } | { open: true };

/** A wooden deck: from where to where along the house and out from its front wall, as a plant's; how high it lies over the ground at its outer side (m;
 *  0.15), its colour (grey), and where its steps are (left out: in the middle of the side to the street, when it is over 0.3 m high). */
export type Deck = { along: readonly [from: number, to: number]; out: readonly [from: number, to: number]; h?: number; colour?: string; steps?: readonly [along: number, out: number] };

export type SeenGarden = {
  /** along the street from the left, as seen from it. The lengths are fitted to the plot */
  street?: readonly Stretch[];
  /** along the plot's sides, from the street to the house's back; left out: nothing there */
  left?: Boundary; right?: Boundary;
  /** a walk along the house from the front door to the drive */
  walk?: Paving;
  /** what stands by itself in the garden, straight from one place to another, each `[along, out]` as a plant's: a screen of boards by a terrace or a drive, a
   *  wall round a corner */
  screens?: readonly (Boundary & { from: readonly [along: number, out: number]; to: readonly [along: number, out: number] })[];
  plants?: readonly Plant[];
  /** wooden decks by the house. A screen whose both ends lie on one stands on it, and is as high as is said over the deck */
  decks?: readonly Deck[];
};
