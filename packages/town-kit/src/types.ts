// Shapes of the generated data in town/tiles/<id>/tile.gen.json (written by tools/pipeline).
import type { LowerWall } from './large-buildings.ts';
import type { Openings, WallName } from './seen-walls.ts';
import type { HomeYard } from './villa-yards.ts';
import type { SeenGarden } from './looks-garden.ts';
import type { HomeLook } from './tile-looks.ts';
import type { Sunk } from '../../protocol/src/sunk.ts';

export type XZ = [number, number];

export type GenBuilding = {
  id: string; kind: string; name?: string; address?: string;
  footprint: XZ[]; holes?: XZ[][];
  /** floor level (facade v = 0): highest ground along the footprint; ground: lowest */
  base: number; ground?: number; height: number; levels: number;
  /** `main`: the middle (world x, z) of the part the main roof lies over, where the laser saw it over another than the outline's largest rectangle */
  roof: { shape: string; height: number; ridge?: number; main?: XZ };
  heightSource: 'osm' | 'levels' | 'default' | 'laser';
  colour?: string; roofColour?: string; material?: string;
  rect: number;
  obb: { cx: number; cz: number; angle: number; len: number; wid: number };
  area: number;
  /** houses in a row share one look: the row's id (house-look.ts) */
  row?: string;
  /** a shed that stands one to each home of a row: the row's id, whose look it has (homes-counted.ts) */
  rowShed?: string;
  /** how many homes the outline is, as seen (looks.ts): split-rows.ts cuts it into them; 1: it is one */
  homes?: number;
  /** what each of them has of its own (looks.ts), from the left as seen from the street: split-rows.ts puts it on them */
  each?: readonly HomeLook[];
  /** a home cut out of one outline: the part of it that goes on along the row, from v0 to v1 across (in obb's frame), and
   *  whether the next home's goes on just as it does at either end. The main roof lies over it, unbroken from home to home */
  rowBody?: { v0: number; v1: number; on: [boolean, boolean]; /** how deep the row's homes are, most of them: the roof's height goes by it, one ridge for all */ deep: number };
  /** from the tile's looks.ts (tile-looks.ts): the house's type, its walls, its trim */
  houseType?: 'low' | 'attic' | 'two'; walls?: 'wood' | 'brick' | 'render'; /** somebody saw that they are of brick */ brickSeen?: true; trimColour?: string;
  /** from the tile's looks.ts: the roof's shape as seen (refineBuildings keeps it), whether it has a
   *  chimney, how many dormers, and what is over the front door; left out, the id decides */
  roofSeen?: boolean; chimney?: boolean; dormers?: 0 | 1 | 2; dormer?: 'gabled' | 'frontis' | 'shed'; dormerAt?: SeenDormer; /** all it has, each where it was seen */ dormersSeen?: readonly SeenDormer[];
  porch?: 'gabled' | 'flat' | 'hung' | 'steps' | 'veranda' | 'glazed' | 'balcony';
  /** from the tile's looks.ts: the ridge runs along obb's u as seen; the front (door, porch, dormers)
   *  faces this compass bearing (degrees); the roof is this high over the walls (m) */
  ridgeSeen?: boolean; front?: number; roofHeightSeen?: number;
  /** from the tile's looks.ts: the windows' glazing bars, the front door's colour, lying boards, two chimneys */
  windows?: 'plain' | 'split' | 'cross'; doorColour?: string; boards?: 'standing' | 'lying'; chimneys?: 0 | 1 | 2; /** each where it was seen */ chimneysSeen?: readonly SeenChimney[];
  /** from the tile's looks.ts or its neighbourhood (villa-areas.ts), '' for none: a garage in a wing with a door of this colour, a bay window
   *  beside the front door, gables of painted boards in this colour over walls of brick */
  garageDoor?: string; garageSide?: 'left' | 'right'; bayWindow?: boolean; gableColour?: string;
  /** from the tile's looks.ts: two garage doors or a wide one; a carport at the house's end or in the wing (house-extras.ts); boards
   *  in this colour over the ground floor's brick; roof windows and in which slope; a balcony with a railing of this colour */
  garageDoors?: 1 | 2 | 'wide'; carport?: 'left' | 'right' | 'wing'; /** its sides with a wall of boards, as seen from the street */ carportWalls?: readonly CarportWall[]; upperColour?: string; /** they begin so high over the ground in front (m) */ upperFrom?: number;
  /** from the tile's looks.ts: walls of another colour or material than the rest, and how the boards run in the gables */
  sides?: SeenSides; gableBoards?: 'standing' | 'lying';
  /** from the tile's looks.ts: the colour of the railings at the front door's steps */
  stepRail?: string;
  /** from the tile's looks.ts: solar panels, so many beside each other and above each other, and where */
  solar?: SeenSolar | readonly SeenSolar[];
  roofWindows?: number; roofWindowSide?: 'left' | 'right' | 'back'; balconyColour?: string; balconies?: readonly SeenBalcony[]; glassRooms?: readonly SeenRoom[];
  /** from the tile's looks.ts: the openings of the walls that were seen (seen-walls.ts), battens on the walls and a board along the
   *  eaves in these colours, and the end of the house that has a flat roof, `w` m of it */
  openings?: Openings; casingColour?: string; battens?: string; band?: string | SeenBand | readonly SeenBand[]; flatEnd?: FlatEnd | readonly FlatEnd[];
  /** what the lower part of a hall's walls is of (large-buildings.ts) */
  lower?: LowerWall;
  /** the ground before the front, over the floor (m, mostly below 0), where the floor was laid by it (tile-looks.ts), and how high the plinth shows there */
  foot?: number; plinthSeen?: number;
  /** from the tile's looks.ts: what stands between the house and the street (looks-garden.ts) */
  garden?: SeenGarden;
  /** what stands round the garden of a house nobody has looked at (villa-yards.ts) */
  yard?: HomeYard;
};

/** A board or a stripe round a house (looks.ts): its lower edge so high over the ground in front (m), and how high it is (0.3). Over the eaves it is in the gables alone. */
export type SeenBand = { colour: string; y: number; h?: number };

/** So many metres of a house, at that end as seen from the street, at its back or along its front, have a flat roof (looks.ts); `h`: that end is lower than the
 *  house, its roof so high over the ground in front (m); `rise`: that roof slopes, so much higher at the house than at its outer end, where `h` is. */
export type FlatEnd = { side: 'left' | 'right' | 'back' | 'front'; w: number; h?: number; rise?: number };

/** A shed dormer as it was seen (looks.ts): its middle from the front's left corner as seen from the street, its width (m), its boards' colour. */
export type SeenDormer = {
  at: number; w: number; colour?: string;
  /** in a list of them: the slope, as `roofWindowSide` says it (the one to the street left out); where the gable stands towards the street `at` goes
   *  from that gable in. And what this one is (as the line's `dormer` left out, or a gabled one) */
  side?: 'left' | 'right' | 'back'; kind?: 'gabled' | 'frontis' | 'shed';
};

/** Walls that differ from the rest as they were seen (looks.ts): every wall that looks that way, up into its gable; `front2` and the like: those set
 *  back, if they differ from the foremost. Boards said of the gables or the upper storey aren't on them; `gable`: boards of this colour in this one's
 *  own gable, over the wall. */
export type SeenSides = Partial<Record<WallName, { wall: string; walls?: 'wood' | 'brick' | 'render'; gable?: string }>>;

/** A side of a carport with a wall of boards (looks.ts), up to the roof or so high over the ground (m). */
export type CarportWall = CarportSide | { side: CarportSide; h: number };
type CarportSide = 'front' | 'left' | 'right' | 'back';

/** A balcony as it was seen (looks.ts): on which wall (the front left out), its middle from that wall's left corner (as an opening's; the wall's middle
 *  left out), its width (3 m), its floor over the ground in front (the upper storey's left out) and how far it stands out (1.3 m), in metres; its
 *  railing's colour, with upright bars or whole panels; and on posts to the ground. It has a glazed door out to it unless `openings` says what is
 *  in that wall. */
export type SeenBalcony = { wall?: WallName; at?: number; w?: number; y?: number; deep?: number; colour: string; bars?: boolean; posts?: boolean };

/** A room of glass built onto a wall, outside the map's outline, as it was seen (looks.ts): on which wall, its middle from that wall's left corner (as an
 *  opening's; the wall's middle left out), how wide (3.5 m) and how far out (2.5 m), how high its outer wall is (2.4 m) and its sill (0.7 m) over the
 *  ground before the house; the colour of the boards under the panes (the walls' left out) and of its roof (dark felt). */
export type SeenRoom = { wall: WallName; at?: number; w?: number; deep?: number; h?: number; sill?: number; colour?: string; roof?: string;
  /** where it stands, worked out as the tile loads (glass-room.ts `roomsFit`), never written in looks.ts: along the wall `edge`, heights over the floor */
  stands?: { edge: number; a0: number; a1: number; deep: number; ring: XZ[]; foot: number; zero: number; low: number } };

/** A chimney as it was seen (looks.ts `chimneys`): metres from the front's left corner along the ridge, or from the gable to the street, to its middle (left out:
 *  somewhere there); its colour ('#rrggbb', or 'metal': clad in black sheet metal, as most are; left out: of brick); how wide it is along the ridge; and the slope it stands in, just under the ridge. */
export type SeenChimney = { at?: number; colour?: string; w?: number; side?: 'front' | 'left' | 'right' | 'back' };

/** Solar panels in one slope of the main roof as they were seen (looks.ts): `cols` beside each other (each 1.05 m wide) and `rows` of them up the
 *  slope (1.75 m each; 2); `lying`: they lie on their long side, 1.75 m wide and 1.05 up. `side`: the slope as `roofWindowSide` says it. `at`: the field's middle, metres from the front's left corner, or
 *  where the gable stands towards the street from that gable (left out: the middle of the roof). */
export type SeenSolar = { cols: number; rows?: number; lying?: true; side?: 'left' | 'right' | 'back'; at?: number };

export type GenTile = {
  id: string; tx: number; ty: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  terrain: { step: number; n: number; origin: XZ; heights: number[]; /** what is dug out of it (protocol's sunk.ts), set as the tile is made */ sunk?: readonly Sunk[] }[];
  /** platforms only: top = the surface height at each ring corner (rail top + 0.5); land[k] = the edge
   *  from corner k to k+1 is the town side (away from the tracks) */
  areas: { id: string; kind: string; ring: XZ[]; holes?: XZ[][]; top?: number[]; land?: boolean[]; /** paved: 'sett' = cobbled, not slabs */ surface?: string; /** grass that is a lawn wherever it lies: a park, a green (set as its tile is loaded) */ mown?: true }[];
  roads: { edge: string; kind: string; width: number; pts: XZ[]; layer?: number; bridge?: boolean; tunnel?: boolean; surface?: string; name?: string;
    /** a path that wears out into the grass at its first point, at its last: set as its tile is loaded (protocol pathsOn.ts) */ worn?: readonly [boolean, boolean] }[];
  rails: { way: string; kind: string; pts: XZ[] }[];
  buildings: GenBuilding[];
  /** [x, z, scale, hint]; hint = species mix: f/fb/fn forest, t/tb/tn mapped tree, g garden, p park */
  trees: [number, number, number, string?, { high: number; crown: number; sp: 'linden' | 'maple' | 'birch' | 'spruce' | 'pine' | 'oak' }?][];
  /** the houses in it and right past its edges, as open-ground.ts has them (`Homes`): where the lawn ends and the field begins */
  homes?: readonly number[];
  /** a = yaw the front faces (atan2(dx, dz)), h = height (lamps) */
  /** y: the height it stands at, where that isn't the ground (a lamp on a bridge); top: the street
   *  surface it stands on where that is over the terrain (a pavement), set where the tile is made
   *  (apps/client/src/world/tileWork.ts), not in the file */
  props: { id: string; kind: string; p: XZ; a?: number; h?: number; y?: number; top?: number }[];
  /** bays we have laid ourselves in the works' yards as it was loaded (world/worksLand.ts), painted and parked in as its streets' own */
  yardBays?: { id: string; kind: 'perpendicular'; w: number; l: number; use?: 'work'; no?: number[]; at: [number, number, number][] }[];
  /** what we have put on its railway platforms as it was loaded (world/platformThings.ts), drawn with its streets' own things and signs */
  onPlatform?: { things: { k: 'shelter'; p: XZ; a: number; y: number }[]; signs: { p: XZ; y: number; names: { n: string; a: number; h?: number }[] }[] };
  /** hedge / fence / wall / retaining_wall / guard_rail polylines, h = height in metres */
  barriers?: { id: string; kind: string; h: number; pts: XZ[]; type?: string; material?: string; /** as seen, else by its id */ colour?: string }[];
};
