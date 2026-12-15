// What a tile says about how its ordinary houses look: town/tiles/<id>/looks.ts, plain data, one
// line a house, instead of a building.tsx each. Applied where the tile's data is loaded, before
// refineBuildings (house-look.ts), so the drawing, the gardens, the colliders and the far view all
// agree. What a line doesn't give stays as the building's id makes it. Pure, tested.
import type { GenBuilding } from './types.ts';
import type { HouseType } from './house-look.ts';
import { FacadeStyle, facadeStyle } from './facade.ts';

export type HouseWalls = 'wood' | 'brick' | 'render';

export type TileLook = {
  /** the walls' colour, '#rrggbb' */
  wall: string;
  roof?: string;
  /** bargeboards, gutters, porch posts */
  trim?: string;
  /** low: one storey; attic: a storey and a half; two: two storeys */
  type?: HouseType;
  walls?: HouseWalls;
  /** a shed, garage or barn: no chimney, porch or garden of its own */
  plain?: boolean;
  /** the roof as seen: gable ends, hipped on all four sides, or flat */
  roofShape?: 'gabled' | 'hipped' | 'flat';
  /** a chimney or none */
  chimney?: boolean;
  /** dormers on the roof's front (a storey-and-a-half or a two-storey house with a steep roof) */
  dormers?: 0 | 1 | 2;
  /** over the front door: a gabled porch on posts, a flat roof on posts, a flat roof hung from the
   *  wall, or bare steps */
  porch?: 'gabled' | 'flat' | 'hung' | 'steps';
};

/** building id -> its look */
export type HouseLooks = Record<string, TileLook>;

/** The tile's buildings with their looks put on (new objects for those changed; the list as it was without looks). */
export function applyLooks(list: readonly GenBuilding[], looks: HouseLooks | undefined): GenBuilding[] {
  if (!looks) return list as GenBuilding[];
  return list.map((b) => {
    const l = looks[b.id];
    if (!l) return b;
    const o: GenBuilding = { ...b, colour: l.wall };
    if (l.roof) o.roofColour = l.roof;
    if (l.trim) o.trimColour = l.trim;
    if (l.walls) o.walls = l.walls;
    if (l.roofShape) {
      const height = l.roofShape === 'flat' ? 0 : b.roof.height > 0 ? b.roof.height : Math.round(Math.min(3, b.obb.wid * 0.24) * 100) / 100;
      o.roof = { ...b.roof, shape: l.roofShape, height };
      o.roofSeen = true;
    }
    if (l.chimney !== undefined) o.chimney = l.chimney;
    if (l.dormers !== undefined) o.dormers = l.dormers;
    if (l.porch) o.porch = l.porch;
    if (l.plain) o.kind = b.area >= 24 ? 'garage' : 'shed';
    else if (l.type) {
      o.houseType = l.type;
      // the type sets the height (refineBuildings), whatever the pipeline guessed
      o.heightSource = 'default';
      // and it is drawn as a home (facade.ts), never taken for a shed in the garden
      if (b.kind === 'yes' || facadeStyle(b) !== FacadeStyle.House) o.kind = 'house';
    }
    return o;
  });
}
