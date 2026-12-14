// The map between the towns (apps/client/src/map/): as sharp as the towns' own and in their palette,
// in chunks of CHUNK m at MPP m a pixel, drawn at build time from what the light ground is made of: the
// far blocks' land (town/far/f*.bin, 10 m a pixel, smoothed here), the roads out there with their widths
// (town/far/r*.json), the line (town/line.gen.json) and the houses (town/far/h*.json). Only within REACH m
// of the line or a town, and not where a town's own map lies (it is drawn over these). The client fetches
// a chunk only where it looks, zoomed in.
//
//   map/region/country/<col>_<row>.<hash>.png   one chunk
//   (their list is the region's manifest's `country`, regionmap.ts)
//
// Deterministic: the same files give the same bytes.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Raster, palettePng, shrink, type Bounds } from './mapimage.ts';
import { decodePalettePng } from './regionmap.ts';
import { decodeMid } from '../../apps/client/src/world/mid/format.ts';

type XZ = [number, number];

/** A chunk's side (m) and its metres per pixel; how far from the line or a town chunks are made (m). */
export const CHUNK = 1000, MPP = 2, REACH = 5000;
/** The far blocks' pictures: metres per pixel. */
const FAR_MPP = 10;
/** Classes (mapimage.ts PALETTE) the far pictures paint that are drawn here from their own data instead. */
const DRAWN = new Set([10, 13, 14, 15, 16, 17, 18, 19]);
const PATHS = new Set(['path', 'footway', 'steps', 'track', 'bridleway', 'cycleway', 'pedestrian']);
const MAIN = new Set(['motorway', 'trunk', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'motorway_link', 'trunk_link']);

/** What the client reads, in the region's manifest. */
export type CountryManifest = { size: number; mpp: number; minX: number; minZ: number; files: Record<string, string> };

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

/** Things in the CHUNK squares they reach (with a margin m), so a chunk asks only its own square. */
class Buckets<T> {
    private m = new Map<string, T[]>();
    add(t: T, pts: XZ[], margin: number) {
        const keys = new Set<string>();
        for (let i = 0; i < pts.length; i++) {
            const [ax, az] = pts[i]!, [bx, bz] = pts[Math.min(i + 1, pts.length - 1)]!;
            const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (CHUNK / 4)));
            for (let j = 0; j <= n; j++) {
                const x = ax + ((bx - ax) * j) / n, z = az + ((bz - az) * j) / n;
                for (const dx of [-margin, margin]) for (const dz of [-margin, margin]) keys.add(`${Math.floor((x + dx) / CHUNK)}_${Math.floor((z + dz) / CHUNK)}`);
            }
        }
        for (const k of keys) { let l = this.m.get(k); if (!l) this.m.set(k, (l = [])); l.push(t); }
    }
    in(b: Bounds): T[] { return this.m.get(`${Math.floor(b.minX / CHUNK)}_${Math.floor(b.minZ / CHUNK)}`) ?? []; }
}

/** The chunks (col_row on a CHUNK grid from the region's corner) to make: within REACH of the line or a town's box,
 *  and not wholly inside a town's own map (`own`). */
export function chunksToMake(region: Bounds, towns: Bounds[], line: XZ[], own: Bounds[]): [number, number][] {
    const cols = Math.ceil((region.maxX - region.minX) / CHUNK), rows = Math.ceil((region.maxZ - region.minZ) / CHUNK), out: [number, number][] = [];
    const inside = (b: Bounds, o: Bounds) => b.minX >= o.minX && b.maxX <= o.maxX && b.minZ >= o.minZ && b.maxZ <= o.maxZ;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
        const b = { minX: region.minX + col * CHUNK, minZ: region.minZ + row * CHUNK, maxX: region.minX + (col + 1) * CHUNK, maxZ: region.minZ + (row + 1) * CHUNK };
        if (own.some((o) => inside(b, o))) continue;
        const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
        const toTown = Math.min(...towns.map((t) => Math.hypot(Math.max(t.minX - cx, 0, cx - t.maxX), Math.max(t.minZ - cz, 0, cz - t.maxZ))));
        if (toTown <= REACH || line.some(([x, z]) => Math.hypot(x - cx, z - cz) <= REACH)) out.push([col, row]);
    }
    return out;
}

/** The country's chunks and their list, from the files under `root`. `own`: the towns' own maps' bounds. */
export function renderCountry(root: string, own: Bounds[]): { files: Map<string, Buffer>; manifest: CountryManifest } {
    const regionFile = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8')) as Bounds & { towns: Bounds[] };
    const region: Bounds = { minX: regionFile.minX, minZ: regionFile.minZ, maxX: regionFile.maxX, maxZ: regionFile.maxZ };
    const dir = join(root, 'town/far');
    const names = existsSync(dir) ? readdirSync(dir).sort() : [];
    const blocks = new Map<string, Block>();
    for (const f of names.filter((n) => /^f-?\d+_-?\d+\.bin$/.test(n))) {
        const m = decodeMid(new Uint8Array(readFileSync(join(dir, f)))), p = decodePalettePng(m.png);
        blocks.set(`${m.bx}_${m.by}`, { x0: m.bx * m.size, z0: -(m.by + 1) * m.size, w: p.w, h: p.h, px: p.px });
    }
    const roads = new Buckets<Road>();
    for (const f of names.filter((n) => /^r-?\d+_-?\d+\.json$/.test(n)))
        for (const r of (JSON.parse(readFileSync(join(dir, f), 'utf8')) as { roads: { k: string; w: number; p: number[]; b?: unknown }[] }).roads) {
            const pts: XZ[] = [];
            for (let k = 0; k + 1 < r.p.length; k += 2) pts.push([r.p[k]! / 10, r.p[k + 1]! / 10]);
            roads.add({ k: r.k, w: r.w, pts }, pts, r.w + 2);
        }
    const houses = new Buckets<House>();
    for (const f of names.filter((n) => /^h-?\d+_-?\d+\.json$/.test(n)))
        for (const h of (JSON.parse(readFileSync(join(dir, f), 'utf8')) as { houses: { p: number[] }[] }).houses) {
            const ring: XZ[] = [];
            for (let k = 0; k + 1 < h.p.length; k += 2) ring.push([h.p[k]! / 10, h.p[k + 1]! / 10]);
            houses.add({ ring }, ring, 1);
        }
    const lineFile = join(root, 'town/line.gen.json');
    const rails = existsSync(lineFile) ? (JSON.parse(readFileSync(lineFile, 'utf8')) as { edges: { pts: [number, number, number][] }[] }).edges.map((e) => e.pts.map(([x, , z]) => [x, z] as XZ)) : [];
    const linePts = rails.flatMap((p) => p.filter((_, i) => i % 4 === 0));
    const railBuckets = new Buckets<XZ[]>();
    for (const p of rails) railBuckets.add(p, p, 2);

    const files = new Map<string, Buffer>(), manifest: CountryManifest = { size: CHUNK, mpp: MPP, minX: region.minX, minZ: region.minZ, files: {} };
    for (const [col, row] of chunksToMake(region, regionFile.towns, linePts, own)) {
        const b = { minX: region.minX + col * CHUNK, minZ: region.minZ + row * CHUNK, maxX: region.minX + (col + 1) * CHUNK, maxZ: region.minZ + (row + 1) * CHUNK };
        const r = drawChunk(b, blocks, roads.in(b), railBuckets.in(b), houses.in(b));
        const png = palettePng(r, 0, 0, r.w, r.h);
        const name = `${col}_${row}.${createHash('sha256').update(png).digest('hex').slice(0, 10)}.png`;
        files.set(name, png);
        manifest.files[`${col}_${row}`] = name;
    }
    return { files, manifest };
}
