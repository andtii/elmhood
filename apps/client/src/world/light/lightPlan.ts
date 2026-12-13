// Where light ground goes (LightGround.tsx): in the region, where no full tile is and a far block is.
import region from '../../../../../town/region.json';
import { tileId } from '@elmhood/protocol';
import { tileLoaders } from '../tileIndex.ts';
import { cellCorner, LIGHT } from './lightWork.ts';

const R = region as { minX: number; maxX: number; minZ: number; maxZ: number };

/** Is tile (tx, ty) one for light ground: in the region, with no full tile of its own, in a far block (`farHas`)? */
export function wantsLight(tx: number, ty: number, farHas: (bx: number, by: number) => boolean): boolean {
    const c = cellCorner(tx, ty);
    if (c.x < R.minX || c.x + LIGHT > R.maxX || c.z < R.minZ || c.z + LIGHT > R.maxZ) return false;
    if (tileLoaders.has(tileId(tx, ty))) return false;
    return farHas(Math.floor((c.x + 1) / 5000), Math.floor(-(c.z + 1) / 5000));
}

/** Can a jump (a `?pos` link) land at world (x, z)? Only on a full tile: the light ground has no colliders yet. */
export const landsAt = (x: number, z: number) => tileLoaders.has(tileId(Math.floor(x / LIGHT), Math.floor(-z / LIGHT)));

/** How long to wait (s) before asking again for a cell that failed `n` times (a train out of signal for a
 *  moment is the usual case): 2, 4, 8 … up to a minute. */
export const retryIn = (n: number) => Math.min(60, 2 ** Math.max(1, n));

/** At least this many light cells may be held, however many full tiles are (the cell underfoot and ahead of a rider). */
export const LIGHT_MIN = 2;

/** How many light cells may be held while `tiles` full tiles are: full tiles and light cells share the tiles' cap
 *  (`cap`, TILE_CAP), so near a town the two together never hold more than a town alone, but for LIGHT_MIN. */
export const lightCap = (cap: number, tiles: number) => Math.max(LIGHT_MIN, cap - tiles);
