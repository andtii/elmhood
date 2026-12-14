// Each town tile's water areas' levels (town/lakes.gen.json), apart from townWater.ts so the ground's painting
// (ground.ts) can read them without the light worker.
import lakesFile from '../../../../../town/lakes.gen.json';

const TILES = (lakesFile as { tiles: Record<string, (number | null)[]> }).tiles;

/** Its water areas' levels in their order (null: none), or undefined: no lake with a level in this tile. */
export const tileLevels = (id: string): (number | null)[] | undefined => TILES[id];
