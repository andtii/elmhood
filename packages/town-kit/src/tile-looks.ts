// What a tile says about how its ordinary houses look: town/tiles/<id>/looks.ts, plain data, one
// line a house, instead of a building.tsx each. Applied where the tile's data is loaded, before
// refineBuildings (house-look.ts), so the drawing, the gardens, the colliders and the far view all
// agree. What a line doesn't give stays as the building's id makes it. Pure, tested.
import type { CarportWall, FlatEnd, GenBuilding, GenTile, SeenBalcony, SeenBand, SeenChimney, SeenRoom, SeenDormer, SeenSides, SeenSolar } from './types.ts';
import { sampleGrid } from '../../protocol/src/pastEdge.ts';
import type { HouseType } from './house-look.ts';
import { FacadeStyle, facadeStyle } from './facade.ts';
import { OVER_HOME, OVER_SMALL, roofParts } from './wings.ts';
import { r2 } from '../../protocol/src/num.ts';
import { spreadOpenings, type OpeningsSaid } from './seen-walls.ts';
import type { SeenGarden } from './looks-garden.ts';

export type HouseWalls = 'wood' | 'brick' | 'render';

export type TileLook = {
  /** the walls' colour, '#rrggbb' */
  wall?: string;
  /** how many homes this one outline is (a row, a semi-detached house): it is drawn as so many; 1: it is one, whatever its outline looks like */
  homes?: number;
  /** what each home of a row has of its own (its door's colour, its garden, painted walls), from the left as seen from the street
   *  (`front`), over what the line says of them all; `{}`: nothing. Not what the row is built as: its roof, floor and storeys */
  each?: readonly HomeLook[];
  roof?: string;
  /** bargeboards, gutters, porch posts */
  trim?: string;
  /** the casings of the windows and doors in `openings`, where they are of another colour than the corner boards */
  casings?: string;
  /** low: one storey; attic: a storey and a half; two: two storeys */
  type?: HouseType;
  walls?: HouseWalls;
  /** a shed, garage or barn: no chimney, porch or garden of its own (true: a garage from 24 m² on, else a shed; or which it is);
   *  'carport': a roof on posts, flat or as `roofShape` says */
  plain?: boolean | 'carport' | 'garage' | 'shed';
  /** a block of flats the map has only as a building: stairwell doors, balconies and a block's roof, not a home's */
  flats?: true;
  /** the roof as seen: gable ends, hipped on all four sides, flat, or broken (brutet tak: steep to a
   *  knee, then low). With `type: 'attic'` or `plain` a measured house keeps its ridge and gets one storey's walls */
  roofShape?: 'gabled' | 'hipped' | 'flat' | 'gambrel';
  /** a chimney or none */
  chimney?: boolean;
  /** dormers on the roof's front (a storey-and-a-half or a two-storey house with a steep roof) */
  dormers?: 0 | 1 | 2;
  /** what the dormers are: small gabled ones on the roof, a frontispiece (frontespis), a wide gable
   *  that rises from the wall itself (a broken roof's are always that), or a wide shed dormer
   *  (släpkupa) with a flat roof */
  dormer?: 'gabled' | 'frontis' | 'shed';
  /** a single shed dormer's middle, metres from the front's left corner as seen from the street, its width and its boards' colour; or a list of
   *  all the dormers the house has, in whichever slopes they are: then `dormers` says nothing */
  dormerAt?: SeenDormer | readonly SeenDormer[];
  /** how high the plinth (sockel) shows over the ground, in metres: the floor is raised so, or for a low one (0.38 at most, or
   *  with `openings` or `eaves`) laid so high over the ground in front of the house */
  plinth?: number;
  /** over the front door: a gabled porch on posts, a flat roof on posts, a flat roof hung from the
   *  wall, bare steps, an open veranda with a railing under a gabled roof, a glazed one, or a
   *  balcony with a railing on posts over the door */
  porch?: 'gabled' | 'flat' | 'hung' | 'steps' | 'veranda' | 'glazed' | 'balcony';
  /** railings of iron at the steps up to the front door, round the landing and down both sides: their colour, '#rrggbb' */
  stepRail?: string;
  /** which way the ridge runs, as a compass bearing in degrees (0 or 180: north–south); the
   *  outline's axis nearest it is taken */
  ridge?: number;
  /** which way the front (door, porch, dormers) faces, as a compass bearing in degrees */
  front?: number;
  /** how high the roof rises over the walls, in metres (a steep roof of a storey and a half: 4–5) */
  roofHeight?: number;
  /** the windows' glazing bars: none, one upright bar, or a cross (spröjs) */
  windows?: 'plain' | 'split' | 'cross';
  /** the front door's colour, '#rrggbb' (the nearest of seen-facade.ts's) */
  door?: string;
  /** the boards stand (lockpanel) or lie (fasspont) */
  boards?: 'standing' | 'lying';
  /** how many chimneys: none, one or two (beats `chimney`); or a list of them, each where and as it was seen: `[{ at: 5, colour: 'metal', w: 0.9 }]` */
  chimneys?: 0 | 1 | 2 | readonly SeenChimney[];
  /** a garage in the wing that faces as the front does: its door's colour, '#rrggbb'; false: none.
   *  The front door is then on the wall behind it */
  garage?: string | false;
  /** the garage lies in the front wall itself, no wing: its door is at that end of the wall the front
   *  door is in, as seen from the street */
  garageSide?: 'left' | 'right';
  /** a bay window beside the front door, or none */
  bay?: boolean;
  /** the gables' boards over walls of brick or render, '#rrggbb'; false: the gables are as the walls */
  gable?: string | false;
  /** the boards in the gables stand or lie, where they don't run as the walls' do */
  gableBoards?: 'standing' | 'lying';
  /** walls that are of another colour or material than the rest (`walls` left out: of the same), by the side they are on as seen from the street, a
   *  gable with its whole triangle (needs `front`) */
  sides?: SeenSides;
  /** two garage doors side by side, or one as wide as two cars ('wide'); one where there is no room for them */
  garageDoors?: 1 | 2 | 'wide';
  /** a carport the outline lacks, at that end of the house as seen from the street (left out where something stands there), or
   *  the outline's own wing towards the street, open instead of a garage ('wing') */
  carport?: 'left' | 'right' | 'wing';
  /** which sides of the carport have a wall of boards, as seen from the street, in the colour of `wall`, up to the roof or `h` metres high: of one
   *  beside the house, or of a building that is one (`plain: 'carport'`; needs `front`), which may have one in front too */
  carportWalls?: readonly CarportWall[];
  /** painted boards over the ground floor's brick or render, '#rrggbb': the upper storey of a house of two, and the gables
   *  (only the gables: `gable`) */
  upper?: string;
  /** they begin so high over the ground in front (m): boards from the window sills up, a light band under the eaves. Said together with
   *  `openings` or `eaves`, which lay the floor by that ground */
  upperFrom?: number;
  /** how many roof windows (takfönster), in the slope towards the street; where a gable stands there, in the right one */
  roofWindows?: number;
  /** they are in another slope, as seen from the street */
  roofWindowSide?: 'left' | 'right' | 'back';
  /** solar panels: how many beside each other, in how many rows, in which slope, and where along it; a list: several fields */
  solar?: SeenSolar | readonly SeenSolar[];
  /** the windows and doors of the walls that were seen, each where it is (seen-walls.ts; needs `front`): such a wall gets these
   *  and no made-up ones, an empty list none at all. Heights are over the ground in front, the plinth 0.2 m unless said.
   *  `at` and `y` may be lists: one at each place, at each height. A block of flats takes them too */
  openings?: OpeningsSaid;
  /** upright battens on the walls about every metre, '#rrggbb', and a board along the eaves */
  battens?: string;
  /** (or one or more at a height of their own: between the storeys) */
  band?: string | SeenBand | readonly SeenBand[];
  /** so many metres of the house at that end, as seen from the street, have a flat roof (a garage, a carport beside the gable); a list: at both ends. Along the
   *  `'front'`, with `h` and `rise`: a long roof that comes down low to the street */
  flat?: FlatEnd | readonly FlatEnd[];
  /** how high the gutter hangs over the ground in front (m), as one sees it; the ridge stays where the laser measured it. Give `roofHeight`,
   *  from the gutter to the ridge, too where it measured nothing, or is known to be wrong */
  eaves?: number;
  /** what stands between the house and the street, from the left (looks-garden.ts); nothing is made up there then */
  garden?: SeenGarden;
  /** a balcony at the upper floor, in the gable towards the street or on a two-storey house's front: its railing's colour, '#rrggbb' */
  balcony?: string;
  /** balconies on whichever walls they were seen, each where it is (needs `front`); then `balcony` isn't needed. A block of flats has these and no made-up ones:
   *  each at the storey nearest its `y`, without one a stack of them, one at every storey over the ground's */
  balconies?: readonly SeenBalcony[];
  /** rooms of glass built onto its walls, each where it was seen (needs `front`) */
  glassRooms?: readonly Omit<SeenRoom, 'stands'>[];
};

/** A home's own in a row's line. */
export type HomeLook = Omit<TileLook, 'homes' | 'each' | 'front' | 'type' | 'plain' | 'flats' | 'ridge' | 'roofShape' | 'roofHeight' | 'plinth' | 'eaves' | 'upperFrom'>;

const RAD = Math.PI / 180;

/** A storey's walls under a broken roof, at most (m), and at most this share of the whole height. Where the laser's points
 *  do show the foot of such roofs, on Södra Krongatan and Södra Parkgatan, it is 3.4 to 3.9 m up. */
const BROKEN_WALLS = 3.4, BROKEN_SHARE = 0.5;

/** The walls and the roof of a house measured by the laser and seen with a broken roof over one storey. The measuring
 *  knows no broken roofs (lm-roofs.ts): it lies a gable on the wide upper slopes, so the steep part below them, a metre
 *  wide from above, came to be walls. The ridge stays where it was measured. */
function underBroken(b: GenBuilding, seen?: number): Pick<GenBuilding, 'height' | 'roof'> {
  const ridge = b.height + b.roof.height, walls = r2(seen !== undefined ? ridge - seen : Math.min(BROKEN_WALLS, ridge * BROKEN_SHARE));
  return { height: walls, roof: { ...b.roof, height: r2(ridge - walls) } };
}

/** The outline's axis nearest a compass bearing, as an obb with that axis as u. */
function alongBearing(obb: GenBuilding['obb'], deg: number): GenBuilding['obb'] {
  // bearing b points at (sin b, -cos b) in world x, z
  const dx = Math.sin(deg * RAD), dz = -Math.cos(deg * RAD);
  if (Math.abs(Math.cos(obb.angle) * dx + Math.sin(obb.angle) * dz) >= Math.SQRT1_2) return obb;
  return { ...obb, angle: (obb.angle + Math.PI / 2) % (2 * Math.PI), len: obb.wid, wid: obb.len };
}

/** The floor is laid no farther than this into the ground the pipeline put it on, the highest along the walls (m): the made-up
 *  windows at the back and the sides begin 0.85 m over it. */
const DOWN = 0.8;

/** Lays a house's floor so high that its plinth shows as it was seen in front, its eaves staying where they were: the pipeline's floor is at the highest ground round the house, which is behind it as often as not. */
function onGround(o: GenBuilding, b: GenBuilding, l: TileLook, terrain: GenTile['terrain'][0]) {
  const t = ((l.front ?? 0) * Math.PI) / 180, x = Math.sin(t), z = -Math.cos(t), far = (p: readonly number[]) => p[0] * x + p[1] * z;
  // the ground a metre before the walls that stand in front
  const most = Math.max(...b.footprint.map(far)), front = b.footprint.filter((p) => l.front === undefined || far(p) > most - 1);
  const at = front.map((p) => sampleGrid(terrain, p[0] + x, p[1] + z)), ground = at.reduce((s, h) => s + h, 0) / at.length;
  const plinth = l.plinth ?? 0.2;
  o.base = r2(Math.max(b.base - DOWN, ground + plinth - 0.38));
  o.foot = r2(ground - o.base);
  o.plinthSeen = plinth;
  o.height = r2(o.height + b.base - o.base);
}

/** Puts a house's gutter as high over the ground in front as it was seen, and its ridge where the laser measured it (else, or where
 *  `roofHeight` is said too, so high over the gutter). What one sees as the eaves is the gutter, out at the roof's edge: the walls go on
 *  up behind it to where the slope meets them. With the walls' top at the gutter's height the whole roof came down with it, by half
 *  a metre to a metre. After all else is put on: the roof's parts go by its shape, ridge and front. */
function underEaves(o: GenBuilding, b: GenBuilding, l: TileLook) {
  const gutter = o.foot! + l.eaves!, rise = o.roof.height;
  const top = b.heightSource === 'laser' && b.roof.height > 0 && l.roofHeight === undefined ? b.base + b.height + b.roof.height - o.base : gutter + rise;
  // (a flat roof has no slope, and a broken one's edge is steep and short)
  if (!(rise > 0) || o.roof.shape === 'flat' || o.roof.shape === 'gambrel' || top <= gutter) { o.height = r2(gutter); return; }
  const W = roofParts(o)?.[0]?.W ?? o.obb.wid / 2, h = (top - gutter) / (1 + (l.plain ? OVER_SMALL : OVER_HOME) / W);
  o.height = r2(top - h);
  o.roof = { ...o.roof, height: r2(h) };
  o.roofHeightSeen = o.roof.height;
}

/** building id -> its look */
export type HouseLooks = Record<string, TileLook>;

/** The tile's buildings with their looks put on (new objects for those changed; the list as it was without looks). */
export function applyLooks(list: readonly GenBuilding[], looks: HouseLooks | undefined, terrain?: GenTile['terrain'][0]): GenBuilding[] {
  if (!looks) return list as GenBuilding[];
  return list.map((b) => {
    const l = looks[b.id];
    if (!l) return b;
    const o: GenBuilding = { ...b };
    if (l.wall) o.colour = l.wall;
    if (l.homes !== undefined) o.homes = l.homes;
    if (l.each) o.each = l.each;
    if (l.roof) o.roofColour = l.roof;
    if (l.trim) o.trimColour = l.trim;
    if (l.casings) o.casingColour = l.casings;
    if (l.walls) o.walls = l.walls;
    if (l.walls === 'brick') o.brickSeen = true;
    if (l.roofShape) {
      const height = l.roofShape === 'flat' ? 0 : b.roof.height > 0 ? b.roof.height : Math.round(Math.min(3, b.obb.wid * 0.24) * 100) / 100;
      o.roof = { ...b.roof, shape: l.roofShape, height };
      o.roofSeen = true;
    }
    if (l.ridge !== undefined) {
      o.obb = alongBearing(b.obb, l.ridge); o.ridgeSeen = true;
      // (a ridge seen to run the other way: what the laser took for the main roof isn't it)
      if (o.obb !== b.obb && o.roof.main) o.roof = { ...o.roof, main: undefined };
    }
    if (l.front !== undefined) o.front = l.front;
    if (l.roofHeight !== undefined) { o.roofHeightSeen = l.roofHeight; if (o.roof.height > 0) o.roof = { ...o.roof, height: l.roofHeight }; }
    if (l.roofShape === 'gambrel' && b.heightSource === 'laser' && (l.plain || l.type === 'attic' || l.type === 'low')) Object.assign(o, underBroken({ ...b, roof: { ...b.roof, shape: 'gambrel' } }, l.roofHeight));
    if (l.windows) o.windows = l.windows;
    if (l.door) o.doorColour = l.door;
    if (l.boards) o.boards = l.boards;
    if (l.chimney !== undefined) o.chimney = l.chimney;
    if (l.chimneys !== undefined) { const n = typeof l.chimneys === 'number' ? l.chimneys : l.chimneys.length; o.chimneys = Math.min(n, 2) as 0 | 1 | 2; o.chimney = n > 0; if (typeof l.chimneys !== 'number') o.chimneysSeen = l.chimneys; }
    if (l.dormers !== undefined) o.dormers = l.dormers;
    if (l.dormer) o.dormer = l.dormer;
    if (l.dormerAt && 'length' in l.dormerAt) { o.dormersSeen = l.dormerAt; o.dormers = 0; } else if (l.dormerAt) o.dormerAt = l.dormerAt;
    // the shader paints the plinth to 0.38 m over the floor: a higher one raises the floor
    if (terrain && (l.openings || l.eaves !== undefined || l.plinth !== undefined && l.plinth <= 0.38)) onGround(o, b, l, terrain);
    else if (l.plinth !== undefined && l.plinth > 0.38) o.base = Math.round((b.base + l.plinth - 0.38) * 100) / 100;
    if (l.porch) o.porch = l.porch;
    if (l.stepRail) o.stepRail = l.stepRail;
    // ('' is none, and said: the neighbourhood doesn't put one there, villa-areas.ts)
    if (l.garage !== undefined) o.garageDoor = l.garage || '';
    if (l.garageSide) o.garageSide = l.garageSide;
    if (l.gable !== undefined) o.gableColour = l.gable || '';
    if (l.gableBoards) o.gableBoards = l.gableBoards;
    if (l.sides) o.sides = l.sides;
    if (l.bay !== undefined) o.bayWindow = l.bay;
    if (l.garageDoors) o.garageDoors = l.garageDoors;
    if (l.carport) o.carport = l.carport;
    if (l.carportWalls) o.carportWalls = l.carportWalls;
    if (l.upper) o.upperColour = l.upper;
    if (l.upperFrom !== undefined) o.upperFrom = l.upperFrom;
    if (l.roofWindows) o.roofWindows = l.roofWindows;
    if (l.roofWindowSide) o.roofWindowSide = l.roofWindowSide;
    if (l.solar) o.solar = l.solar;
    if (l.balcony) o.balconyColour = l.balcony;
    if (l.balconies) o.balconies = l.balconies;
    if (l.glassRooms) o.glassRooms = l.glassRooms;
    if (l.battens) o.battens = l.battens;
    if (l.band) o.band = l.band;
    if (l.flat) o.flatEnd = l.flat;
    if (l.garden) o.garden = l.garden;
    // (what was seen of its walls is all there is: no made-up garage door or bay window among them)
    if (l.openings) Object.assign(o, { openings: spreadOpenings(l.openings), garageDoor: '', bayWindow: false });
    if (l.plain) o.kind = l.plain !== true ? l.plain : b.area >= 24 ? 'garage' : 'shed';
    else if (l.flats) o.kind = 'apartments';
    else if (l.type) {
      o.houseType = l.type;
      // the type sets the height (refineBuildings), whatever the pipeline guessed; not one that was measured
      if (b.heightSource !== 'laser') o.heightSource = l.eaves !== undefined ? 'laser' : 'default';
      // and it is drawn as a home (facade.ts), never taken for a shed in the garden
      if (b.kind === 'yes' || facadeStyle(b) !== FacadeStyle.House) o.kind = 'house';
    }
    if (terrain && l.eaves !== undefined) underEaves(o, b, l);
    return o;
  });
}
