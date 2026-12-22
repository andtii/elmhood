// The hand-made buildings, read from the tiles' files for the browser check (browser-targets.ts): which of a
// tile's have a collider of their own (it doesn't walk at their walls), and which tiles have any.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { handMadeIn, hasOwnCollider, type HandMade } from './browser-targets.ts';

const fileOf = (root: string, tile: string, id: string) => join(root, 'town/tiles', tile, 'buildings', id, 'building.tsx');

/** The ids of a tile's buildings with a building.tsx. */
function handMade(root: string, tile: string): string[] {
    const dir = join(root, 'town/tiles', tile, 'buildings');
    return existsSync(dir) ? readdirSync(dir).filter((id) => existsSync(fileOf(root, tile, id))) : [];
}

export function ownColliders(root: string, tile: string): string[] {
    return handMade(root, tile).filter((id) => hasOwnCollider(readFileSync(fileOf(root, tile, id), 'utf8')));
}

/** Every tile with hand-made houses, and a spot among them. */
export function handMadeTiles(root: string): HandMade[] {
    return readdirSync(join(root, 'town/tiles')).flatMap((id) => {
        const made = handMade(root, id);
        return made.length ? handMadeIn(id, JSON.parse(readFileSync(join(root, 'town/tiles', id, 'tile.gen.json'), 'utf8')), new Set(made)) ?? [] : [];
    });
}
