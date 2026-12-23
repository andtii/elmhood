import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Every tile id under `root`. */
export const townTileIds = (root: string) => readdirSync(join(root, 'town/tiles')).filter((d) => existsSync(join(root, 'town/tiles', d, 'tile.gen.json'))).sort();
