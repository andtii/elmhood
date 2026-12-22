// What stands between a house and its street, as seen: a line in looks.ts says it (`garden`), and the gardens' plan
// (apps/client/src/world/gardens/seen.ts) lays it out. Plain data.

export type Paving = 'asphalt' | 'gravel' | 'slabs' | 'blocks';

/** What stands along a street. Heights in metres. */
export type Edging =
  | { hedge: number }
  /** `rails`: of a few boards lying, open between them; `behind`: a hedge so high right behind it */
  | { fence: number; colour?: string; rails?: true; behind?: number } | { wall: number; colour?: string; behind?: number } | { stones: number; behind?: number } | { shrubs: number };

/** A stretch along the street, `m` metres long. */
export type Stretch = { m: number } & (
  | Edging
  /** flowers at the street's edge */
  | { bed: number }
  /** paved from the street to the house, or `deep` metres in: a drive, a forecourt. It lies before the garage door when there is one to lie before */
  | { drive: Paving; deep?: number }
  /** a path to the front door */
  | { path: Paving }
  /** lawn, open to the street */
  | { open: true });

export type PlantKind = 'fruit' | 'leafy' | 'birch' | 'spruce' | 'pine' | 'thuja' | 'bush' | 'flowers' | 'bins' | 'shed' | 'mailbox' | 'mailboxes' | 'stone';

/** Something that stands there: metres from the house's left corner along its front (as seen from the street), metres out from
 *  its front wall (the farthest out), what, and how high it is (m). */
export type Plant = readonly [along: number, out: number, kind: PlantKind, high?: number];

export type Boundary = { hedge: number } | { fence: number; colour?: string; rails?: true } | { wall: number; colour?: string } | { shrubs: number } | { open: true };

export type SeenGarden = {
  /** along the street from the left, as seen from it. The lengths are fitted to the plot */
  street?: readonly Stretch[];
  /** along the plot's sides, from the street to the house's back; left out: nothing there */
  left?: Boundary; right?: Boundary;
  /** a walk along the house from the front door to the drive */
  walk?: Paving;
  plants?: readonly Plant[];
};
