// The mid layer (apps/client/src/world/mid/): every 1 km block of town as it looks from 0.4..1.5 km
// away, made from the pipeline's own tiles (town/tiles/*/tile.gen.json): the ground at 25 m with
// its colours as a small picture, the forest's share of each 25 m cell (for a canopy), and every
// building as a box or a few with a flat, gabled or hipped roof (midShapes.ts).
//
// Deterministic: the same tiles give the same bytes. The client build (vite.config.ts, `midBlocks`)
// writes them into the bundle under mid/, and `pnpm dev` makes each on first request; nothing is
// committed. A block holds only its own 16 tiles, so a player far away never fetches it.
//
//   node tools/scripts/midblocks.ts [--out <dir>]     writes the files (to look at them)
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { hashString } from '../../packages/protocol/src/hash.ts';
import { Raster, draw, palettePng, type MapTile } from './mapimage.ts';
import { sampleGrid } from '../../packages/protocol/src/gridHeight.ts';
import { buildingsAsLoaded } from '../../apps/client/src/world/asLoaded.ts';
import { fairwaysNear, isMown, stripsIn } from '../../apps/client/src/world/mown.ts';
import { knownOf, withGround } from './loadedTiles.ts';
import { midShapes } from './midShapes.ts';
import { townTileIds } from './tileIds.ts';
export { townTileIds };
import { GROUND, homesIn, meanOpen, openColour, openShare, type GenTile, type OpenKind } from '../../packages/town-kit/src/index.ts';
import { MID, MID_N, encodeMid, midCorner, midId, subOf, type MidBuilding } from '../../apps/client/src/world/mid/format.ts';

type XZ = [number, number];
/** The parts of a tile.gen.json a block needs. */
export type MidTile = MapTile & {
    id: string; tx: number; ty: number;
    terrain: { step: number; n: number; origin: XZ; heights: number[] }[];
    buildings: (MapTile['buildings'][0] & {
        id: string; kind?: string; base: number; height: number;
        roof?: { shape?: string; height?: number };
        obb?: { cx: number; cz: number; angle: number; len: number; wid: number };
        /** a tile's own building as it is drawn near, in boxes (midShapes.ts) */
        far?: MidBuilding[];
    })[];
};

/** Metres per pixel of a block's ground picture. */
export const MID_MPP = 5;

/** The ground's colours as seen from afar, by the map's classes (mapimage.ts PALETTE). */
/** Open ground's colour from afar: lighter than the near one's, as the grass always was (its blades and their shadows blur). */
const afar = (c: readonly number[]) => c.map((v, i) => Math.round(v + ([0x7f, 0x93, 0x55][i]! - parseInt(GROUND.base!.slice(1 + 2 * i, 3 + 2 * i), 16)))) as [number, number, number];

export const MID_PALETTE: [number, number, number][] = [
    afar(meanOpen('base')), //  0 open land
    [0x84, 0x95, 0x60], //  1 residential (lawns, gardens)
    [0x8a, 0x88, 0x82], //  2 industrial, commercial
    [0x3c, 0x52, 0x2e], //  3 forest floor
    afar(meanOpen('grass')), //  4 grass, park
    [0x5e, 0x8a, 0x44], //  5 pitch
    [0x6a, 0x85, 0x4e], //  6 cemetery
    afar(meanOpen('farmland')), //  7 farmland
    [0xc4, 0xb5, 0x88], //  8 sand
    [0x7b, 0x79, 0x75], //  9 paved
    [0x7e, 0x76, 0x6c], // 10 railway land
    [0x98, 0x94, 0x8e], // 11 platform
    [0x3b, 0x58, 0x6c], // 12 water
    [0x91, 0x8a, 0x83], // 13 road casing
    [0x98, 0x8a, 0x6e], // 14 path
    [0x8f, 0x8b, 0x86], // 15 street
    [0x75, 0x74, 0x73], // 16 main road
    [0x4a, 0x44, 0x40], // 17 rail
    [0x7e, 0x7a, 0x74], // 18 under a building
    [0x7e, 0x7a, 0x74], // 19 its edge
];
const FOREST = 3;

/** The classes of open ground, and what each is by a house: lawn. */
const OPEN: Partial<Record<number, { kind: OpenKind; lawn: number }>> = { 0: { kind: 'base', lawn: 1 }, 4: { kind: 'grass', lawn: MID_PALETTE.length }, 7: { kind: 'farmland', lawn: 1 } };
/** The colours a town's own fields have from here, after the map's classes: the lawns' grass, then some shades from the driest to the lushest. */
const SHADES: [number, number, number][] = [[0x72, 0x92, 0x4a], ...['#9d9a55', '#949552', '#8a904f', '#80904c', '#768f49', '#6b8a46'].map((c) => afar([1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))))];
const TOWN_PALETTE = [...MID_PALETTE, ...SHADES];
/** Paints the fields of a town's block, by the same rule as the tiles (town-kit's open-ground.ts). */
function fields(r: Raster, homes: readonly number[], mown: Raster) {
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
        const o = OPEN[r.px[y * r.w + x]!];
        if (!o) continue;
        const wx = r.b.minX + (x + 0.5) * r.mpp, wz = r.b.minZ + (y + 0.5) * r.mpp;
        if (openShare(wx, wz, homes) < 0.5 || o.kind === 'grass' && mown.px[y * r.w + x]) { r.px[y * r.w + x] = o.lawn; continue; }
        const c = afar(openColour(o.kind, wx, wz));
        let best = 1, bd = Infinity;
        for (let k = 1; k < SHADES.length; k++) { const s = SHADES[k]!, d = (s[0] - c[0]) ** 2 + (s[1] - c[1]) ** 2 + (s[2] - c[2]) ** 2; if (d < bd) { bd = d; best = k; } }
        r.px[y * r.w + x] = MID_PALETTE.length + best;
    }
}

/** Goes one pixel on past the edges of the tiles there are (`cells`, a bit per sub-cell) with what lies along them: the picture is drawn smoothed, and the
 *  empty squares beside them, open land to the raster, would show there as a line (of land along a lake). */
function pastEdges(r: Raster, cells: number) {
    const per = r.w / 4, there = (i: number, j: number) => i >= 0 && j >= 0 && i < 4 && j < 4 && (cells >> (j * 4 + i) & 1) === 1;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        if (there(i, j)) continue;
        const x0 = i * per, y0 = j * per, x1 = x0 + per - 1, y1 = y0 + per - 1;
        for (let k = 0; k < per; k++) {
            if (there(i, j - 1)) r.px[y0 * r.w + x0 + k] = r.px[(y0 - 1) * r.w + x0 + k]!;
            if (there(i, j + 1)) r.px[y1 * r.w + x0 + k] = r.px[(y1 + 1) * r.w + x0 + k]!;
            if (there(i - 1, j)) r.px[(y0 + k) * r.w + x0] = r.px[(y0 + k) * r.w + x0 - 1]!;
            if (there(i + 1, j)) r.px[(y0 + k) * r.w + x1] = r.px[(y0 + k) * r.w + x1 + 1]!;
        }
    }
}

/** A steady hash of a string, 0..1. */
function hash01(s: string) {
    return (hashString(s) % 100000) / 100000;
}

const HOUSE: [number, number, number][] = [[0x8e, 0x2b, 0x22], [0x8e, 0x2b, 0x22], [0xd8, 0xc0, 0x7a], [0xe6, 0xe2, 0xd6], [0xb8, 0xa8, 0x8c], [0x6d, 0x7f, 0x8a]];
const FLATS: [number, number, number][] = [[0xd6, 0xc8, 0xa8], [0xb8, 0x6a, 0x4a], [0xe0, 0xdc, 0xd2], [0xc8, 0xb0, 0x88]];
const WORKS: [number, number, number][] = [[0x9a, 0x9c, 0x9e], [0x7d, 0x8a, 0x96], [0xb4, 0xb0, 0xa8], [0x5f, 0x6b, 0x74]];
const HOUSE_KINDS = new Set(['house', 'detached', 'semidetached_house', 'terrace', 'residential', 'farm', 'cabin', 'bungalow', 'yes', 'garage', 'shed', 'barn', 'farm_auxiliary']);

/** A wall colour for a building, from what it is and its id (the same everywhere). */
export function wallRgb(kind: string | undefined, id: string): [number, number, number] {
    const k = kind ?? 'yes', r = hash01(id);
    const set = k === 'apartments' ? FLATS : HOUSE_KINDS.has(k) ? HOUSE : WORKS;
    return set[Math.floor(r * set.length) % set.length]!;
}

const ROOF: Record<string, number> = { gabled: 1, hipped: 2, mansard: 2, gambrel: 1, pyramidal: 2, half_hipped: 2, saltbox: 1 };

/** A building nobody has loaded a tile of (the far blocks'), or null when it is too small to see from afar. */
export function midBuilding(b: MidTile['buildings'][0]): MidBuilding | null {
    const o = b.obb;
    if (!o || o.len * o.wid < 12 || !(b.height > 0)) return null;
    const roof = ROOF[b.roof?.shape ?? ''] ?? 0;
    const roofH = roof ? Math.min(b.roof?.height || o.wid * 0.35, o.wid * 0.6) : 0;
    return { cx: o.cx, cz: o.cz, angle: o.angle, len: o.len, wid: o.wid, base: b.base, height: Math.max(b.height - roofH, 2), roofH, roof, rgb: wallRgb(b.kind, b.id) };
}

/** One block's bytes from the tiles in it (any others are ignored), or null when it has none. */
export function buildMid(bx: number, by: number, all: MidTile[]): Uint8Array | null {
    const tiles = all.filter((t) => Math.floor(t.tx / 4) === bx && Math.floor(t.ty / 4) === by);
    if (!tiles.length) return null;
    const byId = new Map(tiles.map((t) => [`${t.tx}_${t.ty}`, t]));
    let cells = 0;
    for (const t of tiles) cells |= 1 << subOf(bx, by, t.tx, t.ty);
    const c = midCorner(bx, by), n = MID_N, step = MID / (n - 1);
    const tileAt = (x: number, z: number) => {
        const tx = Math.min(Math.floor(x / 250), bx * 4 + 3), ty = Math.min(Math.floor(-z / 250), by * 4 + 3);
        return byId.get(`${tx}_${ty}`);
    };
    // heights: from the tile a sample lies in, else the nearest one that has it (the edges of the town)
    const heights = new Float32Array(n * n);
    let fill = NaN;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = c.x + i * step, z = c.z + j * step;
        const t = tileAt(Math.min(x, c.x + MID - 0.01), Math.max(z, c.z + 0.01)) ?? tileAt(x - 1, z + 1);
        const h = t ? sampleGrid(t.terrain[0]!, x, z) : NaN;
        heights[j * n + i] = h;
        if (Number.isFinite(h) && !Number.isFinite(fill)) fill = h;
    }
    for (let k = 0; k < heights.length; k++) if (!Number.isFinite(heights[k])) heights[k] = fill;
    // the ground's colours, and the forest's share of each cell
    const r = new Raster({ minX: c.x, minZ: c.z, maxX: c.x + MID, maxZ: c.z + MID }, MID_MPP);
    draw(r, tiles);
    const lawns = new Raster(r.b, MID_MPP);
    for (const t of tiles) for (const a of t.areas as ((typeof t.areas)[0] & { id?: string })[]) if (a.kind === 'grass' && a.id && isMown(a.id)) lawns.fill([a.ring, ...(a.holes ?? [])], 1);
    // (the airfield's strip: grass the map doesn't have)
    for (const { ring } of stripsIn(r.b)) { r.fill([ring], 4); lawns.fill([ring], 1); }
    fields(r, [...homesIn(tiles.flatMap((t) => t.buildings).filter((b) => (b as { obb?: object }).obb) as unknown as Parameters<typeof homesIn>[0]), ...fairwaysNear(r.b)], lawns);
    const forest = new Uint8Array((n - 1) * (n - 1)), per = step / MID_MPP;
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        let f = 0;
        for (let y = 0; y < per; y++) for (let x = 0; x < per; x++) if (r.px[(j * per + y) * r.w + i * per + x] === FOREST) f++;
        forest[j * (n - 1) + i] = Math.round((f / (per * per)) * 255);
    }
    const buildings: MidBuilding[] = [];
    for (const t of tiles) for (const b of t.buildings) { if (b.far) { buildings.push(...b.far); continue; } const m = midBuilding(b); if (m) buildings.push(m); }
    pastEdges(r, cells);
    return encodeMid({ bx, by, n, size: MID, subs: 4, cells, heights, forest, buildings, png: new Uint8Array(palettePng(r, 0, 0, r.w, r.h, TOWN_PALETTE)) });
}

/** The blocks there are, from the tiles there are. */
export function midIds(tileIds: string[]): string[] {
    const s = new Set<string>();
    for (const id of tileIds) {
        const [tx, ty] = id.split('_').map(Number);
        s.add(midId(Math.floor(tx! / 4), Math.floor(ty! / 4)));
    }
    return [...s].sort();
}

/** A tile's buildings as the client draws them near (world/asLoaded.ts): the same houses in the same colours. */
function asDrawn(root: string, t: MidTile): MidTile {
    return { ...t, buildings: buildingsAsLoaded(withGround(root, t as unknown as GenTile), knownOf(root, t)).map((b) => ({ ...b, far: midShapes(b) }) as unknown as MidTile['buildings'][0]) };
}

/** Reads the tiles of one block from `root`/town/tiles. */
export function readMidTiles(root: string, bx: number, by: number): MidTile[] {
    const out: MidTile[] = [];
    for (let ty = by * 4; ty < by * 4 + 4; ty++) for (let tx = bx * 4; tx < bx * 4 + 4; tx++) {
        const dir = join(root, 'town/tiles', `${tx >= 0 ? '+' : '-'}${Math.abs(tx)}_${ty >= 0 ? '+' : '-'}${Math.abs(ty)}`), f = join(dir, 'tile.gen.json');
        if (existsSync(f)) out.push(asDrawn(root, JSON.parse(readFileSync(f, 'utf8')) as MidTile));
    }
    return out;
}


/** The index the client reads: the blocks there are, and a hash of all of them (for caching). */
export type MidIndex = { blocks: string[]; hash: string };

/** Every block of the town: file name -> bytes, and the index. */
export function renderMid(root: string): Map<string, Uint8Array> {
    const files = new Map<string, Uint8Array>(), h = createHash('sha256');
    const ids = midIds(townTileIds(root).map((d) => d.replace(/\+/g, '')));
    for (const id of ids) {
        const [bx, by] = id.slice(1).split('_').map(Number);
        const bytes = buildMid(bx!, by!, readMidTiles(root, bx!, by!));
        if (!bytes) continue;
        files.set(`${id}.bin`, bytes);
        h.update(id).update(bytes);
    }
    const index: MidIndex = { blocks: [...files.keys()].map((f) => f.replace(/\.bin$/, '')), hash: h.digest('hex').slice(0, 12) };
    files.set('index.json', new TextEncoder().encode(JSON.stringify(index)));
    return files;
}

if (import.meta.main) {
    const root = resolve(import.meta.dirname, '..', '..');
    const i = process.argv.indexOf('--out');
    const out = resolve(i >= 0 ? process.argv[i + 1]! : join(root, 'mid-out'));
    const t = Date.now();
    const files = renderMid(root);
    mkdirSync(out, { recursive: true });
    let bytes = 0;
    for (const [name, b] of files) { writeFileSync(join(out, name), b); bytes += b.length; }
    console.log(`mid: ${files.size - 1} blocks, ${(bytes / 1024).toFixed(0)} kB, ${Date.now() - t} ms -> ${out}`);
}
