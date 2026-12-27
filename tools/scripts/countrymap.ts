// The map between the towns (apps/client/src/map/): as sharp as the towns' own and in their palette,
// in chunks of CHUNK m at MPP m a pixel, drawn at build time from what the light ground is made of: the
// far blocks' land (town/far/f*.bin, 10 m a pixel, smoothed here), the roads out there with their widths
// (town/far/r*.json), Skånerundan's path (town/trails.gen.json), the line (town/line.gen.json) and the houses (town/far/h*.json); over the whole
// region, but not where a town's own map lies (it is drawn over these). And a middle level of the whole
// region at MID_MPP (the towns' overviews' 4 m), in MID chunks: these chunks shrunk as the towns' overviews
// are (mapimage.ts overviewPixels), with each town's overview pasted in, so roads, the line and land look
// the same in and out of a town. The client fetches a chunk only where it looks (map/levels.ts says when).
//
//   map/region/country/<col>_<row>.<hash>.png    a chunk (CHUNK m at MPP)
//   map/region/middle/<col>_<row>.<hash>.png     a middle chunk (MID m at MID_MPP)
//   map/region/wide/<col>_<row>.<hash>.png       a wide chunk (WIDE m at WIDE_MPP), made the same way
//   (their lists are the region's manifest's `country`, regionmap.ts)
//
// Made in worker threads (a middle chunk and its country chunks at a time). Deterministic: the same
// files give the same bytes.
import { createHash } from 'node:crypto';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Raster, overviewPixels, overviewPixelsPng, palettePng, shrink, type Bounds } from './mapimage.ts';
import { decodePalettePng } from './regionmap.ts';
import { decodeMid } from '../../apps/client/src/world/mid/format.ts';

type XZ = [number, number];

/** A chunk's side (m) and its metres per pixel; a middle chunk's side (m, CHUNK × 2) and its metres per pixel. */
export const CHUNK = 2000, MPP = 2, MID = 4000, MID_MPP = 4;
/** The wide level (zoomed out further): chunks of WIDE m at WIDE_MPP, each WIDE / MID middle chunks across. */
export const WIDE = 16000, WIDE_MPP = 16;
/** The far blocks' pictures: metres per pixel. */
const FAR_MPP = 10;
/** Classes (mapimage.ts PALETTE) the far pictures paint that are drawn here from their own data instead. */
const DRAWN = new Set([10, 13, 14, 15, 16, 17, 18, 19]);
const PATHS = new Set(['path', 'footway', 'steps', 'track', 'bridleway', 'cycleway', 'pedestrian']);
const MAIN = new Set(['motorway', 'trunk', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'motorway_link', 'trunk_link']);

/** What the client reads, in the region's manifest. */
export type CountryManifest = {
    size: number; mpp: number; minX: number; minZ: number; files: Record<string, string>;
    /** the middle level: chunks of `size` m at `mpp`, on a grid from (minX, minZ) too */
    mid: { size: number; mpp: number; files: Record<string, string> };
    /** the wide level, the same way */
    wide: { size: number; mpp: number; files: Record<string, string> };
};

/** A town's own map: where it lies and its overview (overview palette indices, `mpp` m a pixel). */
export type OwnMap = Bounds & { overview?: { mpp: number; w: number; h: number; px: Uint8Array } };

type Block = { x0: number; z0: number; w: number; h: number; px: Uint8Array };
type Road = { k: string; w: number; pts: XZ[] };
type House = { ring: XZ[] };

/** The land class at (x, z): the four nearest far pixels, each by how near it is, the one that weighs most
 *  (smooth edges at any scale); the far pictures' roads, rails and buildings don't count (they are drawn here). */
export function landAt(blocks: Map<string, Block>, x: number, z: number, size = 5000): number {
    const fx = x / FAR_MPP - 0.5, fz = z / FAR_MPP - 0.5, ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
    const w = [0, 0, 0, 0], c = [0, 0, 0, 0];
    let k = 0;
    for (const [dx, dz, wt] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]] as const) {
        const px = (ix + dx + 0.5) * FAR_MPP, pz = (iz + dz + 0.5) * FAR_MPP;
        const b = blocks.get(`${Math.floor(px / size)}_${Math.floor(-pz / size)}`);
        if (!b) continue;
        const cx = Math.floor((px - b.x0) / FAR_MPP), cz = Math.floor((pz - b.z0) / FAR_MPP);
        if (cx < 0 || cz < 0 || cx >= b.w || cz >= b.h) continue;
        const cls = b.px[cz * b.w + cx]!;
        if (DRAWN.has(cls)) continue;
        let at = -1;
        for (let i = 0; i < k; i++) if (c[i] === cls) at = i;
        if (at >= 0) w[at]! += wt; else { c[k] = cls; w[k] = wt; k++; }
    }
    let best = 0, bw = -1;
    for (let i = 0; i < k; i++) if (w[i]! > bw) { bw = w[i]!; best = c[i]!; }
    return best;
}

/** The far pixels' classes round a chunk (a border of one pixel), 255 where there is none or it is drawn here. */
function farGrid(b: Bounds, blocks: Map<string, Block>, size: number) {
    const gx0 = Math.floor(b.minX / FAR_MPP) - 1, gz0 = Math.floor(b.minZ / FAR_MPP) - 1;
    const gw = Math.ceil(b.maxX / FAR_MPP) + 1 - gx0 + 1, gh = Math.ceil(b.maxZ / FAR_MPP) + 1 - gz0 + 1;
    const g = new Uint8Array(gw * gh).fill(255);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
        const px = (gx0 + i + 0.5) * FAR_MPP, pz = (gz0 + j + 0.5) * FAR_MPP;
        const bl = blocks.get(`${Math.floor(px / size)}_${Math.floor(-pz / size)}`);
        if (!bl) continue;
        const cx = Math.floor((px - bl.x0) / FAR_MPP), cz = Math.floor((pz - bl.z0) / FAR_MPP);
        if (cx < 0 || cz < 0 || cx >= bl.w || cz >= bl.h) continue;
        const cls = bl.px[cz * bl.w + cx]!;
        if (!DRAWN.has(cls)) g[j * gw + i] = cls;
    }
    return { g, gx0, gz0, gw };
}

/** Draws one chunk: land, roads (casing, then fill), the line, the houses. */
export function drawChunk(b: Bounds, blocks: Map<string, Block>, roads: Road[], rails: XZ[][], houses: House[], size = 5000): Raster {
    const r = new Raster(b, MPP);
    // landAt for every pixel, from the chunk's own grid of far pixels (the same answer, without the lookups)
    const { g, gx0, gz0, gw } = farGrid(b, blocks, size);
    const c = [0, 0, 0, 0], w = [0, 0, 0, 0];
    for (let y = 0; y < r.h; y++) {
        const fz = (b.minZ + (y + 0.5) * MPP) / FAR_MPP - 0.5, iz = Math.floor(fz), v = fz - iz, row = (iz - gz0) * gw;
        for (let x = 0; x < r.w; x++) {
            const fx = (b.minX + (x + 0.5) * MPP) / FAR_MPP - 0.5, ix = Math.floor(fx), u = fx - ix, at = row + ix - gx0;
            const s0 = g[at]!, s1 = g[at + 1]!, s2 = g[at + gw]!, s3 = g[at + gw + 1]!;
            let out: number;
            if (s0 === s1 && s0 === s2 && s0 === s3) out = s0 === 255 ? 0 : s0;
            else {
                let k = 0;
                const add = (cls: number, wt: number) => {
                    if (cls === 255) return;
                    for (let i = 0; i < k; i++) if (c[i] === cls) { w[i]! += wt; return; }
                    c[k] = cls; w[k] = wt; k++;
                };
                add(s0, (1 - u) * (1 - v)); add(s1, u * (1 - v)); add(s2, (1 - u) * v); add(s3, u * v);
                let best = 0, bw = -1;
                for (let i = 0; i < k; i++) if (w[i]! > bw) { bw = w[i]!; best = c[i]!; }
                out = best;
            }
            r.px[y * r.w + x] = out;
        }
    }
    const paths = roads.filter((x) => PATHS.has(x.k)), streets = roads.filter((x) => !PATHS.has(x.k));
    for (const x of paths) r.line(x.pts, Math.min(x.w, 2), 14);
    for (const x of streets) r.line(x.pts, x.w + 2, 13);
    for (const x of streets) r.line(x.pts, x.w, MAIN.has(x.k) ? 16 : 15);
    for (const pts of rails) r.line(pts, 1.6, 17);
    for (const h of houses) {
        r.fill([h.ring], 19);
        const inner = shrink(h.ring, r.mpp);
        if (inner) r.fill([inner], 18);
    }
    return r;
}

/** Things in the CHUNK squares (on a grid from the region's corner) they reach, with a margin (m), so a chunk asks only its own square. */
class Buckets<T> {
    private m = new Map<string, T[]>();
    private ox: number; private oz: number;
    constructor(ox: number, oz: number) { this.ox = ox; this.oz = oz; }
    add(t: T, pts: XZ[], margin: number) {
        const keys = new Set<string>();
        for (let i = 0; i < pts.length; i++) {
            const [ax, az] = pts[i]!, [bx, bz] = pts[Math.min(i + 1, pts.length - 1)]!;
            const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (CHUNK / 4)));
            for (let j = 0; j <= n; j++) {
                const x = ax + ((bx - ax) * j) / n, z = az + ((bz - az) * j) / n;
                for (const dx of [-margin, margin]) for (const dz of [-margin, margin]) keys.add(`${Math.floor((x + dx - this.ox) / CHUNK)}_${Math.floor((z + dz - this.oz) / CHUNK)}`);
            }
        }
        for (const k of keys) { let l = this.m.get(k); if (!l) this.m.set(k, (l = [])); l.push(t); }
    }
    in(b: Bounds): T[] { return this.m.get(`${Math.floor((b.minX - this.ox) / CHUNK)}_${Math.floor((b.minZ - this.oz) / CHUNK)}`) ?? []; }
}

const inside = (b: Bounds, o: Bounds) => b.minX >= o.minX && b.maxX <= o.maxX && b.minZ >= o.minZ && b.maxZ <= o.maxZ;

/** The middle chunks of the region (col_row on a MID grid from its corner): all of it. */
export function midChunks(region: Bounds): [number, number][] {
    const out: [number, number][] = [];
    for (let row = 0; row < Math.ceil((region.maxZ - region.minZ) / MID); row++) for (let col = 0; col < Math.ceil((region.maxX - region.minX) / MID); col++) out.push([col, row]);
    return out;
}

/** The country chunk (col, row) is made unless it lies wholly under a town's own map. */
export const countryChunk = (b: Bounds, own: Bounds[]) => !own.some((o) => inside(b, o));

type Data = { region: Bounds; blocks: Map<string, Block>; roads: Buckets<Road>; rails: Buckets<XZ[]>; houses: Buckets<House> };

/** The trails (town/trails.gen.json) drawn as paths between the towns whether the map shows its trails or not. */
export const TRAIL_PATHS = new Set(['klöxhult-skånerundan']);
export function trailPaths(trails: { id: string; lines: number[][] }[]): XZ[][] {
    return trails.filter((t) => TRAIL_PATHS.has(t.id)).flatMap((t) => t.lines.map((l) => {
        const pts: XZ[] = [];
        for (let k = 0; k + 1 < l.length; k += 2) pts.push([l[k]!, l[k + 1]!]);
        return pts;
    }));
}

/** Everything a chunk is drawn from, under `root`. */
function load(root: string): Data {
    const regionFile = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8')) as Bounds;
    const region: Bounds = { minX: regionFile.minX, minZ: regionFile.minZ, maxX: regionFile.maxX, maxZ: regionFile.maxZ };
    const dir = join(root, 'town/far');
    const names = existsSync(dir) ? readdirSync(dir).sort() : [];
    const blocks = new Map<string, Block>();
    for (const f of names.filter((n) => /^f-?\d+_-?\d+\.bin$/.test(n))) {
        const m = decodeMid(new Uint8Array(readFileSync(join(dir, f)))), p = decodePalettePng(m.png);
        blocks.set(`${m.bx}_${m.by}`, { x0: m.bx * m.size, z0: -(m.by + 1) * m.size, w: p.w, h: p.h, px: p.px });
    }
    const roads = new Buckets<Road>(region.minX, region.minZ);
    for (const f of names.filter((n) => /^r-?\d+_-?\d+\.json$/.test(n)))
        for (const r of (JSON.parse(readFileSync(join(dir, f), 'utf8')) as { roads: { k: string; w: number; p: number[] }[] }).roads) {
            const pts: XZ[] = [];
            for (let k = 0; k + 1 < r.p.length; k += 2) pts.push([r.p[k]! / 10, r.p[k + 1]! / 10]);
            roads.add({ k: r.k, w: r.w, pts }, pts, r.w + 2);
        }
    // a trail that goes out of a town's map goes on as a path here (the far roads have no paths)
    const trailsFile = join(root, 'town/trails.gen.json');
    for (const pts of existsSync(trailsFile) ? trailPaths(JSON.parse(readFileSync(trailsFile, 'utf8')).trails) : []) roads.add({ k: 'path', w: 2, pts }, pts, 4);
    const houses = new Buckets<House>(region.minX, region.minZ);
    for (const f of names.filter((n) => /^h-?\d+_-?\d+\.json$/.test(n)))
        for (const h of (JSON.parse(readFileSync(join(dir, f), 'utf8')) as { houses: { p: number[] }[] }).houses) {
            const ring: XZ[] = [];
            for (let k = 0; k + 1 < h.p.length; k += 2) ring.push([h.p[k]! / 10, h.p[k + 1]! / 10]);
            houses.add({ ring }, ring, 1);
        }
    const lineFile = join(root, 'town/line.gen.json');
    const lines = existsSync(lineFile) ? (JSON.parse(readFileSync(lineFile, 'utf8')) as { edges: { pts: [number, number, number][] }[] }).edges.map((e) => e.pts.map(([x, , z]) => [x, z] as XZ)) : [];
    const rails = new Buckets<XZ[]>(region.minX, region.minZ);
    for (const p of lines) rails.add(p, p, 2);
    return { region, blocks, roads, rails, houses };
}

const named = (key: string, png: Buffer) => `${key}.${createHash('sha256').update(png).digest('hex').slice(0, 10)}.png`;

/** One middle chunk (col, row) and the country chunks under it: [published name, bytes] each, the middle one first. */
function makeMid(d: Data, own: OwnMap[], col: number, row: number): { mid: [string, string, Buffer]; wide: Uint8Array; country: [string, string, Buffer][] } {
    const k = MID / CHUNK, side = MID / MPP, big = new Raster({ minX: d.region.minX + col * MID, minZ: d.region.minZ + row * MID, maxX: d.region.minX + (col + 1) * MID, maxZ: d.region.minZ + (row + 1) * MID }, MPP);
    const country: [string, string, Buffer][] = [];
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
        const cc = col * k + i, cr = row * k + j;
        const b = { minX: d.region.minX + cc * CHUNK, minZ: d.region.minZ + cr * CHUNK, maxX: d.region.minX + (cc + 1) * CHUNK, maxZ: d.region.minZ + (cr + 1) * CHUNK };
        const r = drawChunk(b, d.blocks, d.roads.in(b), d.rails.in(b), d.houses.in(b));
        for (let y = 0; y < r.h; y++) big.px.set(r.px.subarray(y * r.w, (y + 1) * r.w), (j * r.h + y) * side + i * r.w);
        if (countryChunk(b, own)) { const png = palettePng(r, 0, 0, r.w, r.h); country.push([`${cc}_${cr}`, named(`${cc}_${cr}`, png), png]); }
    }
    const o = overviewPixels(big, MID_MPP / MPP), wide = overviewPixels(big, WIDE_MPP / MPP);
    paste(o, big.b.minX, big.b.minZ, MID_MPP, own);
    const png = overviewPixelsPng(o);
    return { mid: [`${col}_${row}`, named(`${col}_${row}`, png), png], wide: wide.px, country };
}

/** Each town's own overview where it lies, into overview pixels `o` (from x0, z0 at mpp): what the town's map shows there. */
function paste(o: { w: number; h: number; px: Uint8Array }, x0: number, z0: number, mpp: number, own: OwnMap[]) {
    for (const t of own) {
        const ov = t.overview;
        if (!ov) continue;
        for (let y = 0; y < o.h; y++) {
            const z = z0 + (y + 0.5) * mpp;
            if (z < t.minZ || z >= t.maxZ) continue;
            const oy = Math.floor((z - t.minZ) / ov.mpp);
            if (oy < 0 || oy >= ov.h) continue;
            for (let x = 0; x < o.w; x++) {
                const wx = x0 + (x + 0.5) * mpp;
                if (wx < t.minX || wx >= t.maxX) continue;
                const ox = Math.floor((wx - t.minX) / ov.mpp);
                if (ox >= 0 && ox < ov.w) o.px[y * o.w + x] = ov.px[oy * ov.w + ox]!;
            }
        }
    }
}

type Made = { files: Map<string, Buffer>; manifest: CountryManifest };

function collect(region: Bounds, made: ReturnType<typeof makeMid>[], own: OwnMap[]): Made {
    const files = new Map<string, Buffer>(), manifest: CountryManifest = {
        size: CHUNK, mpp: MPP, minX: region.minX, minZ: region.minZ, files: {},
        mid: { size: MID, mpp: MID_MPP, files: {} }, wide: { size: WIDE, mpp: WIDE_MPP, files: {} },
    };
    const all = made.toSorted((a, b) => (a.mid[0] < b.mid[0] ? -1 : 1));
    // the wide chunks, from the middle chunks' shrunk pixels (MID / WIDE_MPP across each)
    const per = WIDE / MID, side = MID / WIDE_MPP, wides = new Map<string, { w: number; h: number; px: Uint8Array }>();
    for (const m of all) {
        files.set(`middle/${m.mid[1]}`, m.mid[2]); manifest.mid.files[m.mid[0]] = m.mid[1];
        for (const [key, name, png] of m.country) { files.set(`country/${name}`, png); manifest.files[key] = name; }
        const [c, r] = m.mid[0].split('_').map(Number) as [number, number], key = `${Math.floor(c / per)}_${Math.floor(r / per)}`;
        let w = wides.get(key);
        if (!w) wides.set(key, (w = { w: side * per, h: side * per, px: new Uint8Array(side * per * side * per) }));
        for (let y = 0; y < side; y++) w.px.set(m.wide.subarray(y * side, (y + 1) * side), ((r % per) * side + y) * w.w + (c % per) * side);
    }
    for (const key of [...wides.keys()].sort()) {
        const w = wides.get(key)!, [c, r] = key.split('_').map(Number) as [number, number];
        paste(w, region.minX + c * WIDE, region.minZ + r * WIDE, WIDE_MPP, own);
        const png = overviewPixelsPng(w), name = named(key, png);
        files.set(`wide/${name}`, png); manifest.wide.files[key] = name;
    }
    return { files, manifest };
}

/** The country's and the middle level's chunks (paths under region/) and their list, in this thread. */
export function renderCountrySync(root: string, own: OwnMap[], only?: [number, number][]): Made {
    const d = load(root);
    return collect(d.region, (only ?? midChunks(d.region)).map(([c, r]) => makeMid(d, own, c, r)), own);
}

/** The same, in `threads` worker threads (each a share of the middle chunks). */
export async function renderCountry(root: string, own: OwnMap[], threads = Math.min(4, availableParallelism())): Promise<Made> {
    const regionFile = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8')) as Bounds;
    const jobs = midChunks(regionFile);
    if (threads <= 1) return renderCountrySync(root, own);
    const shares = Array.from({ length: threads }, (_, i) => jobs.filter((_, j) => j % threads === i));
    const results = await Promise.all(shares.map((share) => new Promise<ReturnType<typeof makeMid>[]>((ok, fail) => {
        const w = new Worker(join(root, 'tools/scripts/countrymap.ts'), { workerData: { country: true, root, own, share } });
        w.once('message', (m: ReturnType<typeof makeMid>[]) => ok(m.map((x) => ({ mid: [x.mid[0], x.mid[1], Buffer.from(x.mid[2])], wide: x.wide, country: x.country.map(([a, b, c]) => [a, b, Buffer.from(c)] as [string, string, Buffer]) }))));
        w.once('error', fail);
        w.once('exit', (code) => { if (code) fail(new Error(`countrymap worker exited ${code}`)); });
    })));
    return collect({ ...regionFile }, results.flat(), own);
}

if (!isMainThread && (workerData as { country?: boolean } | null)?.country) {
    const { root, own, share } = workerData as { root: string; own: OwnMap[]; share: [number, number][] };
    const d = load(root);
    parentPort!.postMessage(share.map(([c, r]) => makeMid(d, own, c, r)));
}
