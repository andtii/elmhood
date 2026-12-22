// The town map's picture (apps/client/src/map/): a flat, north-up drawing of the whole town made
// from the pipeline's own output (town/tiles/*/tile.gen.json), never from map tiles or imagery.
// Land use, water, forest, roads, rails and buildings, in a small palette.
//
// Two levels, both PNG:
//   overview.png       the whole town at OVERVIEW_MPP metres per pixel (smoothed), for zoomed out
//   c<col>_<row>.png   CHUNK m squares at 1 m per pixel (palette), loaded only when zoomed in
//   manifest.json      where they go (world metres) and the content hash
//
// Deterministic: the same gen files give the same bytes. The client build (vite.config.ts,
// `mapImage`) writes them into the bundle under map/, and `pnpm dev` serves them from memory, so
// a tile's change shows on the map with the next deploy; nothing is committed.
//
//   node tools/scripts/mapimage.ts [--out <dir>]     writes the files (to look at them)
import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { almhultTileIds, areaKey, townKeys, townTileIds, townTiles } from '../pipeline/src/town-tiles.ts';
import { decodePalettePng, renderRegion } from './regionmap.ts';
import { renderCountry, type OwnMap } from './countrymap.ts';

type XZ = [number, number];
/** The parts of a tile.gen.json the map draws. */
export type MapTile = {
    areas: { kind: string; ring: XZ[]; holes?: XZ[][] }[];
    roads: { kind: string; width: number; pts: XZ[]; tunnel?: boolean }[];
    rails: { kind: string; pts: XZ[] }[];
    buildings: { footprint: XZ[]; holes?: XZ[][]; height?: number }[];
};

/** World bounds of the picture: x east, z = -north (north edge = minZ). */
export type Bounds = { minX: number; minZ: number; maxX: number; maxZ: number };

/** Palette: index = class. Order of drawing is separate (AREA_ORDER, then lines, then buildings). */
export const PALETTE: [number, number, number][] = [
    [0xe4, 0xe8, 0xd2], //  0 open land (meadow, fields)
    [0xef, 0xea, 0xe1], //  1 residential
    [0xe8, 0xe0, 0xe6], //  2 industrial, commercial
    [0xae, 0xcc, 0x9a], //  3 forest
    [0xc8, 0xe3, 0xae], //  4 grass, park
    [0xa9, 0xd8, 0x9b], //  5 pitch
    [0xbf, 0xd6, 0xb4], //  6 cemetery
    [0xee, 0xee, 0xcc], //  7 farmland
    [0xf0, 0xe2, 0xb8], //  8 sand
    [0xdc, 0xda, 0xd6], //  9 parking, paved, bus station
    [0xd8, 0xd0, 0xd0], // 10 railway land
    [0xcf, 0xc9, 0xc2], // 11 platform
    [0x9e, 0xc8, 0xe8], // 12 water
    [0xa8, 0xa2, 0x98], // 13 road casing
    [0xc4, 0xae, 0x8c], // 14 path, footway, track
    [0xff, 0xff, 0xff], // 15 street
    [0xff, 0xe3, 0x96], // 16 main road
    [0x5c, 0x5c, 0x66], // 17 rail
    [0xc9, 0xb9, 0xa6], // 18 building
    [0x96, 0x86, 0x74], // 19 building edge
];

const AREA_CLASS: Record<string, number> = {
    farmland: 7, residential: 1, industrial: 2, commercial: 2, cemetery: 6, grass: 4, pitch: 5,
    forest: 3, sand: 8, railway: 10, parking: 9, paved: 9, bus_station: 9, platform: 11, water: 12,
};
/** Areas drawn in this order (later on top). */
const AREA_ORDER = ['farmland', 'residential', 'industrial', 'commercial', 'cemetery', 'grass', 'forest', 'pitch', 'sand', 'railway', 'parking', 'paved', 'bus_station', 'platform', 'water'];

const PATHS = new Set(['path', 'footway', 'steps', 'track', 'bridleway', 'cycleway', 'pedestrian']);
const MAIN = new Set(['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary']);

/** Metres per pixel of the overview and of the chunks; chunk size in metres. */
export const OVERVIEW_MPP = 4;
export const CHUNK = 500;
export const CHUNK_MPP = 1;

/** A raster of class indices covering `b` at `mpp` metres per pixel. */
export class Raster {
    readonly w: number; readonly h: number;
    readonly px: Uint8Array;
    readonly b: Bounds; readonly mpp: number;
    constructor(b: Bounds, mpp: number) {
        this.b = b; this.mpp = mpp;
        this.w = Math.round((b.maxX - b.minX) / mpp);
        this.h = Math.round((b.maxZ - b.minZ) / mpp);
        this.px = new Uint8Array(this.w * this.h);
    }
    /** World (x, z) to pixel coordinates (not rounded). */
    toPx(x: number, z: number): [number, number] {
        return [(x - this.b.minX) / this.mpp, (z - this.b.minZ) / this.mpp];
    }

    /** Fills rings (outer ring + holes, even-odd) with class `c`; pixel centres inside are set. */
    fill(rings: XZ[][], c: number) {
        let y0 = Infinity, y1 = -Infinity;
        const pr = rings.map((r) => r.map(([x, z]) => this.toPx(x, z)));
        for (const r of pr) for (const p of r) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
        const ya = Math.max(0, Math.ceil(y0 - 0.5)), yb = Math.min(this.h - 1, Math.floor(y1 - 0.5));
        const xs: number[] = [];
        for (let y = ya; y <= yb; y++) {
            const cy = y + 0.5;
            xs.length = 0;
            for (const r of pr) {
                for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
                    const [ax, ay] = r[j], [bx, by] = r[i];
                    if ((ay <= cy) !== (by <= cy)) xs.push(ax + ((cy - ay) / (by - ay)) * (bx - ax));
                }
            }
            xs.sort((a, b) => a - b);
            const row = y * this.w;
            for (let k = 0; k + 1 < xs.length; k += 2) {
                const xa = Math.max(0, Math.ceil(xs[k] - 0.5)), xb = Math.min(this.w - 1, Math.floor(xs[k + 1] - 0.5));
                if (xb >= xa) this.px.fill(c, row + xa, row + xb + 1);
            }
        }
    }

    /** A polyline `width` metres wide with round joins and ends (at least one pixel wide). */
    line(pts: XZ[], width: number, c: number) {
        const r = Math.max(width, this.mpp * 0.9) / 2;
        for (let i = 0; i + 1 < pts.length; i++) {
            const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
            const l = Math.hypot(bx - ax, bz - az);
            if (l < 1e-9) continue;
            const nx = (-(bz - az) / l) * r, nz = ((bx - ax) / l) * r;
            this.fill([[[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]]], c);
        }
        if (r / this.mpp >= 1) for (const p of pts) this.disc(p[0], p[1], r, c);
    }

    disc(x: number, z: number, r: number, c: number) {
        const [cx, cy] = this.toPx(x, z), rp = r / this.mpp;
        const ya = Math.max(0, Math.ceil(cy - rp - 0.5)), yb = Math.min(this.h - 1, Math.floor(cy + rp - 0.5));
        for (let y = ya; y <= yb; y++) {
            const dy = y + 0.5 - cy, half = Math.sqrt(Math.max(0, rp * rp - dy * dy));
            const xa = Math.max(0, Math.ceil(cx - half - 0.5)), xb = Math.min(this.w - 1, Math.floor(cx + half - 0.5));
            if (xb >= xa) this.px.fill(c, y * this.w + xa, y * this.w + xb + 1);
        }
    }
}

/** Draws every tile into `r`: areas, road casings, paths, roads, rails, buildings with edges. */
export function draw(r: Raster, tiles: MapTile[]) {
    const byKind = new Map<string, MapTile['areas']>();
    for (const t of tiles) for (const a of t.areas) {
        if (!(a.kind in AREA_CLASS)) continue;
        if (!byKind.has(a.kind)) byKind.set(a.kind, []);
        byKind.get(a.kind)!.push(a);
    }
    for (const k of AREA_ORDER) for (const a of byKind.get(k) ?? []) r.fill([a.ring, ...(a.holes ?? [])], AREA_CLASS[k]);
    const roads = tiles.flatMap((t) => t.roads).filter((x) => !x.tunnel && x.pts.length > 1);
    const paths = roads.filter((x) => PATHS.has(x.kind));
    const streets = roads.filter((x) => !PATHS.has(x.kind));
    for (const x of paths) r.line(x.pts, Math.min(x.width, 2), 14);
    for (const x of streets) r.line(x.pts, x.width + 2, 13);
    for (const x of streets) if (!MAIN.has(x.kind)) r.line(x.pts, x.width, 15);
    for (const x of streets) if (MAIN.has(x.kind)) r.line(x.pts, x.width, 16);
    for (const t of tiles) for (const x of t.rails) if (x.pts.length > 1) r.line(x.pts, 1.6, 17);
    for (const t of tiles) for (const b of t.buildings) {
        r.fill([b.footprint, ...(b.holes ?? [])], 19);
        // the inside again, shrunk by about a pixel: what is left of the first fill is the edge
        const inner = shrink(b.footprint, r.mpp);
        if (inner) r.fill([inner, ...(b.holes ?? [])], 18);
    }
}

/** A ring moved inwards by `d` (vertices along the bisectors; null when it would fold over). */
export function shrink(ring: XZ[], d: number): XZ[] | null {
    const n = ring.length;
    if (n < 3) return null;
    let area = 0;
    for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const s = area > 0 ? 1 : -1; // inward normal side
    const out: XZ[] = [];
    for (let i = 0; i < n; i++) {
        const p = ring[(i + n - 1) % n], c = ring[i], q = ring[(i + 1) % n];
        const n1 = norm(-(c[1] - p[1]) * s, (c[0] - p[0]) * s), n2 = norm(-(q[1] - c[1]) * s, (q[0] - c[0]) * s);
        if (!n1 || !n2) continue;
        const bx = n1[0] + n2[0], bz = n1[1] + n2[1], dot = 1 + n1[0] * n2[0] + n1[1] * n2[1];
        if (dot < 0.3) return null; // a very sharp corner
        out.push([c[0] + (bx / dot) * d, c[1] + (bz / dot) * d]);
    }
    return out.length >= 3 ? out : null;
}
const norm = (x: number, z: number): [number, number] | null => { const l = Math.hypot(x, z); return l < 1e-9 ? null : [x / l, z / l]; };

// ---------------------------------------------------------------- PNG

const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
})();
function crc32(buf: Uint8Array): number {
    let c = 0xffffffff;
    for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Buffer {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0);
    b.write(type, 4, 'latin1');
    Buffer.from(data).copy(b, 8);
    b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
    return b;
}
/** How hard the pixels are packed: as small as they go, which takes two thirds of the time it takes to draw the map. Who
 *  only looks at the pixels packs them quickly (the tests, the browser check's build: ELMHOOD_MAP_QUICK, which reaches the
 *  drawing's worker threads too): the same picture in more bytes. */
const packed = () => (process.env.ELMHOOD_MAP_QUICK ? 1 : 9);
/** A PNG of filtered-none `rows`; a palette one may have a transparency per palette entry (`trns`). */
export function png(w: number, h: number, colourType: 2 | 3, rows: Uint8Array, plte?: Uint8Array, trns?: Uint8Array): Buffer {
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8; ihdr[9] = colourType; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk('IHDR', ihdr),
        ...(plte ? [chunk('PLTE', plte)] : []),
        ...(trns ? [chunk('tRNS', trns)] : []),
        chunk('IDAT', deflateSync(rows, { level: packed() })),
        chunk('IEND', new Uint8Array(0)),
    ]);
}

/** A palette PNG of the part of `r` from pixel (x0, y0), w × h (filter: none per row). */
export function palettePng(r: Raster, x0: number, y0: number, w: number, h: number, palette: [number, number, number][] = PALETTE): Buffer {
    const rows = new Uint8Array(h * (w + 1));
    for (let y = 0; y < h; y++) {
        const src = (y0 + y) * r.w + x0;
        rows.set(r.px.subarray(src, src + w), y * (w + 1) + 1);
    }
    const plte = new Uint8Array(palette.length * 3);
    palette.forEach((c, i) => plte.set(c, i * 3));
    return png(w, h, 3, rows, plte);
}

/** The overview palette: every class colour, then every pair of them mixed half and half. */
const MIXED: { plte: Uint8Array; pair: (a: number, b: number) => number } = (() => {
    const n = PALETTE.length, cols: number[][] = PALETTE.map((c) => [...c]), at = new Map<number, number>();
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        at.set(a * n + b, cols.length);
        cols.push([0, 1, 2].map((i) => Math.round((PALETTE[a][i] + PALETTE[b][i]) / 2)));
    }
    const plte = new Uint8Array(cols.length * 3);
    cols.forEach((c, i) => plte.set(c, i * 3));
    return { plte, pair: (a, b) => at.get(Math.min(a, b) * n + Math.max(a, b))! };
})();

/** The overview's palette (every class colour, then every pair mixed half and half). */
export const OVERVIEW_PLTE = MIXED.plte;

/** `r` shrunk by `k`, as overview palette indices (OVERVIEW_PLTE), a row after row of w: each pixel the colour of
 *  its k × k block's commonest class, or that half mixed with the second commonest when it covers at least a
 *  quarter of the block (thin roads and rails stay visible, edges look smooth, and it stays a small palette image). */
export function overviewPixels(r: Raster, k: number): { w: number; h: number; px: Uint8Array } {
    const w = Math.floor(r.w / k), h = Math.floor(r.h / k), n = PALETTE.length;
    const out = new Uint8Array(w * h);
    const count = new Uint16Array(n);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            // most blocks are of one class all through: no counting then
            const at = y * k * r.w + x * k, one = r.px[at];
            let same = true;
            for (let dy = 0; same && dy < k; dy++) for (let i = at + dy * r.w, end = i + k; i < end; i++) if (r.px[i] !== one) { same = false; break; }
            if (same) { out[y * w + x] = one; continue; }
            count.fill(0);
            for (let dy = 0; dy < k; dy++) {
                const row = (y * k + dy) * r.w + x * k;
                for (let dx = 0; dx < k; dx++) count[r.px[row + dx]]++;
            }
            let a = 0, b = -1;
            for (let c = 1; c < n; c++) {
                if (count[c] > count[a]) { b = a; a = c; } else if (c !== a && (b < 0 || count[c] > count[b])) b = c;
            }
            out[y * w + x] = b >= 0 && count[b] * 4 >= k * k ? MIXED.pair(a, b) : a;
        }
    }
    return { w, h, px: out };
}

/** Overview palette indices (`overviewPixels`) as a PNG. */
export function overviewPixelsPng(o: { w: number; h: number; px: Uint8Array }): Buffer {
    const rows = new Uint8Array(o.h * (o.w + 1));
    for (let y = 0; y < o.h; y++) rows.set(o.px.subarray(y * o.w, (y + 1) * o.w), y * (o.w + 1) + 1);
    return png(o.w, o.h, 3, rows, MIXED.plte);
}

/** A palette PNG of `r` shrunk by `k` (`overviewPixels`). */
export function overviewPng(r: Raster, k: number): Buffer {
    return overviewPixelsPng(overviewPixels(r, k));
}


// ---------------------------------------------------------------- the town

/** What the client reads first (map/manifest.json). */
export type MapManifest = {
    /** world bounds of the whole picture */
    minX: number; minZ: number; maxX: number; maxZ: number;
    overview: { file: string; mpp: number; w: number; h: number };
    chunk: { size: number; mpp: number; cols: number; rows: number; files: string[] };
    /** content hash of everything below (cache key in the file names) */
    hash: string;
};

/** The whole town's bounds from town/grid.json: tiles txMin..txMax × tyMin..tyMax. */
export function townBounds(area: { txMin: number; txMax: number; tyMin: number; tyMax: number }, tile = 250): Bounds {
    return { minX: area.txMin * tile, maxX: (area.txMax + 1) * tile, minZ: -(area.tyMax + 1) * tile, maxZ: -area.tyMin * tile };
}

/** The middle of town, for the model on the table in Idéverkstan (apps/client/src/hall/townModel.ts): 1:500 on 3.12 x 2.12 m. */
export const MODEL_AREA: Bounds = { minX: -630, maxX: 930, minZ: -590, maxZ: 470 };
/** model.json: the ground it shows, and its houses as [height, x, z, x, z, …] in decimetres from its north-west corner. */
export type TownModel = { minX: number; minZ: number; w: number; d: number; picture: string; houses: number[][] };
/** Houses smaller than this (m²) aren't on it: at 1:500 a shed is a crumb. */
const MODEL_LEAST = 45;

const ringArea = (r: XZ[]) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

/** The model's ground without its houses (they stand on it), and the houses. */
export function townModel(tiles: MapTile[], a: Bounds): Map<string, Buffer> {
    const r = new Raster(a, 1);
    draw(r, tiles.map((t) => ({ ...t, buildings: [] })));
    const houses = tiles.flatMap((t) => t.buildings)
        .filter((b) => b.footprint.every(([x, z]) => x > a.minX && x < a.maxX && z > a.minZ && z < a.maxZ) && ringArea(b.footprint) >= MODEL_LEAST)
        .map((b) => [b.height ?? 5, ...b.footprint.flatMap(([x, z]) => [x - a.minX, z - a.minZ])].map((v) => Math.round(v * 10)));
    const picture = palettePng(r, 0, 0, r.w, r.h);
    const name = `model.${createHash('sha256').update(picture).digest('hex').slice(0, 10)}.png`;
    const model: TownModel = { minX: a.minX, minZ: a.minZ, w: a.maxX - a.minX, d: a.maxZ - a.minZ, picture: name, houses };
    return new Map([[name, picture], ['model.json', Buffer.from(JSON.stringify(model))]]);
}

/** Renders the map files from `tiles` over `b`: file name -> bytes (manifest.json included).
 *  Chunks start at the north-west corner; the last column and row may be narrower. */
export function renderMap(tiles: MapTile[], b: Bounds): Map<string, Buffer> {
    const r = new Raster(b, CHUNK_MPP);
    draw(r, tiles);
    const files = new Map<string, Buffer>();
    const k = OVERVIEW_MPP / CHUNK_MPP;
    const hash = createHash('sha256').update(r.px).digest('hex').slice(0, 10);
    const ov = overviewPng(r, k);
    const n = CHUNK / CHUNK_MPP, cols = Math.ceil(r.w / n), rows = Math.ceil(r.h / n);
    const names: string[] = [];
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
        const name = `c${col}_${row}.${hash}.png`;
        names.push(name);
        files.set(name, palettePng(r, col * n, row * n, Math.min(n, r.w - col * n), Math.min(n, r.h - row * n)));
    }

    const overview = `overview.${hash}.png`;
    files.set(overview, ov);
    const manifest: MapManifest = {
        ...b, overview: { file: overview, mpp: OVERVIEW_MPP, w: Math.floor(r.w / k), h: Math.floor(r.h / k) },
        chunk: { size: CHUNK, mpp: CHUNK_MPP, cols, rows, files: names }, hash,
    };
    files.set('manifest.json', Buffer.from(JSON.stringify(manifest)));
    return files;
}

/** A town of the region's map (map/areas/<key>/): its own tiles over its box (town/region.json). */
export function renderArea(root: string, key: string): Map<string, Buffer> {
    const grid = JSON.parse(readFileSync(join(root, 'town/grid.json'), 'utf8'));
    const region = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8')) as { towns: { name: string; minX: number; maxX: number; minZ: number; maxZ: number }[] };
    const t = region.towns.find((x) => areaKey(x.name) === key);
    if (!t) throw new Error(`no town ${key} in town/region.json`);
    const tiles: MapTile[] = [];
    for (const id of townTileIds(root, key)) {
        const f = join(root, 'town/tiles', id, 'tile.gen.json');
        if (existsSync(f)) tiles.push(JSON.parse(readFileSync(f, 'utf8')) as MapTile);
    }
    return renderMap(tiles, townBounds(townTiles(t, grid.tileSize), grid.tileSize));
}

/** Every map file of the build: Älmhult's at its root, each town's under areas/<key>/, the region's
 *  under region/ (regionmap.ts), the country between them under region/country/ (countrymap.ts). */
export async function renderAll(root: string): Promise<Map<string, Buffer>> {
    const out = renderTown(root), own: OwnMap[] = [ownOf(out)];
    for (const key of townKeys(root)) {
        const area = renderArea(root, key);
        own.push(ownOf(area));
        for (const [name, b] of area) out.set(`areas/${key}/${name}`, b);
    }
    const country = await renderCountry(root, own);
    for (const [name, b] of renderRegion(root, country)) out.set(`region/${name}`, b);
    return out;
}

/** Where a town's map lies and its overview's pixels, from its files. */
function ownOf(files: Map<string, Buffer>): OwnMap {
    const m = JSON.parse(files.get('manifest.json')!.toString()) as MapManifest;
    const p = decodePalettePng(files.get(m.overview.file)!);
    return { minX: m.minX, minZ: m.minZ, maxX: m.maxX, maxZ: m.maxZ, overview: { mpp: m.overview.mpp, w: p.w, h: p.h, px: p.px } };
}

/** Reads every tile of the town under `root` and renders the map. */
export function renderTown(root: string): Map<string, Buffer> {
    const grid = JSON.parse(readFileSync(join(root, 'town/grid.json'), 'utf8'));
    const dir = join(root, 'town/tiles');
    const tiles: MapTile[] = [];
    for (const id of almhultTileIds(root)) {
        const f = join(dir, id, 'tile.gen.json');
        if (existsSync(f)) tiles.push(JSON.parse(readFileSync(f, 'utf8')) as MapTile);
    }
    return new Map([...renderMap(tiles, townBounds(grid.area, grid.tileSize)), ...townModel(tiles, MODEL_AREA)]);
}

if (import.meta.main) {
    const root = resolve(import.meta.dirname, '..', '..');
    const i = process.argv.indexOf('--out');
    const out = resolve(i >= 0 ? process.argv[i + 1] : join(root, 'map-out'));
    const t = Date.now();
    const files = renderTown(root);
    mkdirSync(out, { recursive: true });
    let bytes = 0;
    for (const [name, buf] of files) { writeFileSync(join(out, name), buf); bytes += buf.length; }
    console.log(`map: ${files.size} files, ${(bytes / 1e6).toFixed(2)} MB in ${out} (${Date.now() - t} ms)`);
}
