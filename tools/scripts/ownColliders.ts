// Which of a tile's hand-made buildings have a collider of their own, read from its files: the
// browser check doesn't walk at their walls (browser-targets.ts).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hasOwnCollider } from './browser-targets.ts';

export function ownColliders(root: string, tile: string): string[] {
    const dir = join(root, 'town/tiles', tile, 'buildings');
    if (!existsSync(dir)) return [];
    return readdirSync(dir).filter((id) => {
        const file = join(dir, id, 'building.tsx');
        return existsSync(file) && hasOwnCollider(readFileSync(file, 'utf8'));
    });
}
