// The town map's picture (mapimage.ts, `renderAll`) kept between builds. Drawing it is most of a client
// build, and it only changes with what it is drawn from. Off unless ELMHOOD_MAP_CACHE names a folder:
// CI sets it (.github/actions/map-picture), a release always draws the picture anew.
//
// It is kept under a fingerprint of all it is made from, the drawing code too, so another tile or another
// line of code is another picture. What it reads and doesn't list here fails mapCache.test.ts.
//
//   node tools/scripts/mapCache.ts      prints the fingerprint (CI's cache key)
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { codeOf } from '../pipeline/src/streets-made.ts';
import { isTileDir, townKeys } from '../pipeline/src/town-tiles.ts';
import { renderAll } from './mapimage.ts';

/** Every file of `root` the picture is made from, sorted: the town's data and the code that draws it. */
export function mapInputs(root: string): string[] {
    const tiles = join(root, 'town/tiles'), far = join(root, 'town/far');
    return [
        ...['grid.json', 'region.json', 'line.gen.json'].map((f) => join(root, 'town', f)),
        ...readdirSync(tiles).filter(isTileDir).map((id) => join(tiles, id, 'tile.gen.json')),
        ...readdirSync(far).map((f) => join(far, f)),
        ...codeOf(join(root, 'tools/scripts/mapimage.ts')),
    ].filter((f) => existsSync(f)).sort();
}

/** The picture's fingerprint. Node's version is in it: its zlib packs the PNGs. */
export function mapKey(root: string): string {
    const h = createHash('sha256').update(process.version).update(townKeys(root).join());
    for (const f of mapInputs(root)) {
        h.update('\0' + relative(root, f).replaceAll('\\', '/') + '\0');
        h.update(createHash('sha256').update(readFileSync(f)).digest());
    }
    return h.digest('hex').slice(0, 24);
}

/** The map's files: kept ones when `dir` has them for what the town is now, else drawn (and then kept). */
export async function mapFiles(root: string, dir = process.env.ELMHOOD_MAP_CACHE, draw = renderAll): Promise<Map<string, Buffer>> {
    if (!dir) return draw(root);
    const kept = join(resolve(root, dir), mapKey(root));
    if (existsSync(kept)) {
        const names = readdirSync(kept, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name));
        return new Map(names.sort().map((f) => [relative(kept, f).replaceAll('\\', '/'), readFileSync(f)]));
    }
    const files = await draw(root);
    // whole or not at all: written beside and then given its name
    mkdirSync(dirname(kept), { recursive: true });
    const part = mkdtempSync(kept + '-');
    for (const [name, b] of files) {
        mkdirSync(dirname(join(part, name)), { recursive: true });
        writeFileSync(join(part, name), b);
    }
    // another build may have kept the same picture meanwhile
    try { renameSync(part, kept); } catch (e) { rmSync(part, { recursive: true }); if (!existsSync(kept)) throw e; }
    return files;
}

if (import.meta.main) console.log(mapKey(resolve(import.meta.dirname, '..', '..')));
