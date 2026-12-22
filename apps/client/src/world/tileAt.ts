// The id of the tile a place is in, for what asks for it many times a frame (heights under cars, people and animals): each
// id is one string, made the first time.
import { TILE_SIZE, tileId } from '@elmhood/protocol';

const ids = new Map<number, string>();
/** more tiles than there are either way from the middle */
const SPAN = 4096;

export function tileAt(x: number, z: number): string {
    const tx = Math.floor(x / TILE_SIZE), ty = Math.floor(-z / TILE_SIZE), key = tx * SPAN + ty;
    let id = ids.get(key);
    if (id === undefined) ids.set(key, id = tileId(tx, ty));
    return id;
}
