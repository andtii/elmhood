// The town map's picture (mapimage.ts, `renderAll`) kept between builds. Drawing it is most of a client
// build, and it only changes with what it is drawn from. Off unless ELMHOOD_MAP_CACHE names a folder:
// CI sets it (.github/actions/map-picture), a release always draws the picture anew.
//
// It is kept under a fingerprint of all it is made from, the drawing code too, so another tile or another
// line of code is another picture. What it reads and doesn't list here fails mapCache.test.ts.
//
// Paradisfjället's mountain (mountainFile.ts) is kept the same way: it is made from code alone, and seldom changes.
//
//   node tools/scripts/mapCache.ts      prints the fingerprints (CI's cache keys)
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { codeOf } from '../pipeline/src/streets-made.ts';
import { isTileDir, townKeys } from '../pipeline/src/town-tiles.ts';
import { renderAll } from './mapimage.ts';
import { mountainBytes } from './mountainFile.ts';

/** Every file of `root` the picture is made from, sorted: the town's data and the code that draws it. */
export function mapInputs(root: string): string[] {
    const tiles = join(root, 'town/tiles'), far = join(root, 'town/far');
    return [
        ...['grid.json', 'region.json', 'line.gen.json', 'trails.gen.json'].map((f) => join(root, 'town', f)),
        ...readdirSync(tiles).filter(isTileDir).map((id) => join(tiles, id, 'tile.gen.json')),
        ...readdirSync(far).map((f) => join(far, f)),
        ...codeOf(join(root, 'tools/scripts/mapimage.ts')),
    ].filter((f) => existsSync(f)).sort();
}

/** Every file the mountain is made from: code only (the test sees that it reads nothing, and that no other package is in it than the
 *  game engine, which is imported by name). */
export const mountainInputs = (root: string) => [...new Set(['tools/scripts/mountainFile.ts', 'packages/gamekit/src/index.ts'].flatMap((f) => codeOf(join(root, f))))].filter((f) => existsSync(f)).sort();

/** The fingerprint of `files` of `root`. Node's version is in it: its zlib packs what is made. */
function keyOf(root: string, files: readonly string[], more = ''): string {
    const h = createHash('sha256').update(process.version).update(more);
    for (const f of files) {
        h.update('\0' + relative(root, f).replaceAll('\\', '/') + '\0');
        h.update(createHash('sha256').update(readFileSync(f)).digest());
    }
    return h.digest('hex').slice(0, 24);
}
export const mapKey = (root: string) => keyOf(root, mapInputs(root), townKeys(root).join());
export const mountainKey = (root: string) => keyOf(root, mountainInputs(root));

/** The map's files: kept ones when `dir` has them for what the town is now, else drawn (and then kept). */
export async function mapFiles(root: string, dir = process.env.ELMHOOD_MAP_CACHE, draw = renderAll): Promise<Map<string, Buffer>> {
    return dir ? keep(join(resolve(root, dir), mapKey(root)), () => draw(root)) : draw(root);
}

/** The mountain, packed: a kept one, likewise in the folder `mountain`, else made (and then kept). */
export async function mountainFile(root: string, dir = process.env.ELMHOOD_MAP_CACHE, make = mountainBytes): Promise<Uint8Array> {
    if (!dir) return make();
    return (await keep(join(resolve(root, dir), 'mountain', mountainKey(root)), async () => new Map([['mountain.bin', Buffer.from(make())]]))).get('mountain.bin')!;
}

/** The files in the folder `kept`, or what `draw` gives, which is then put there. */
async function keep(kept: string, draw: () => Promise<Map<string, Buffer>>): Promise<Map<string, Buffer>> {
    if (existsSync(kept)) {
        const names = readdirSync(kept, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name));
        return new Map(names.sort().map((f) => [relative(kept, f).replaceAll('\\', '/'), readFileSync(f)]));
    }
    const files = await draw();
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

if (import.meta.main) { const root = resolve(import.meta.dirname, '..', '..'); console.log(`map=${mapKey(root)}\nmountain=${mountainKey(root)}`); }
