// The region's map (apps/client/src/map/): one small, north-up picture of the whole region round
// Älmhult (town/region.json) for the town map zoomed out past a town's edge, drawn from the far
// layer's ground pictures (town/far/*.bin, 10 m a pixel: land, water, forest, roads, the railway),
// with the main roads and the railway widened so they still show at REGION_MPP. And the main line
// from Älmhult's station each way, for the trains on the map (`s`: metres from the station).
//
//   map/region/manifest.json     bounds, the picture, the line
//   map/region/region.<hash>.png
//   map/region/rails.<hash>.png  the railways alone, clear elsewhere
//   map/region/country/…, middle/…  the country sharp, and the middle level, in chunks (countrymap.ts)
//   map/region/names.<hash>.json    the names between the towns (town/far/names.json)
//
// Deterministic: the same far blocks give the same bytes. Written into the build with the town's
// map (mapimage.ts renderAll); nothing is committed.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { PALETTE, Raster, overviewPng, png, type Bounds } from './mapimage.ts';
import type { CountryManifest } from './countrymap.ts';
import { decodeMid } from '../../apps/client/src/world/mid/format.ts';

/** Metres per pixel of the far blocks' pictures, and of the region's map. */
const FAR_MPP = 10;
export const REGION_MPP = 50;
/** Class indices (mapimage.ts PALETTE). */
const WATER = 12, MAIN_ROAD = 16, RAIL = 17;

/** What the client reads (map/region/manifest.json). */
export type RegionManifest = Bounds & {
    picture: { file: string; mpp: number; w: number; h: number };
    /** the railways alone, on a clear picture of the same size: drawn over the towns' own maps when
     *  zoomed out (their rails are too thin to see there, and the line would break off at their edges) */
    rails: string;
    /** the main line from Älmhult's station: north and south, [x, z, x, z, …] every ~100 m */
    line: { n: number[]; s: number[] };
    /** the country between the towns, sharp, and the whole region's middle level (countrymap.ts): under region/country/ and region/middle/ */
    country?: CountryManifest;
    /** the names between the towns (town/far/names.json, build-far-names.ts), when there are any */
    names?: string;
};

/** A palette PNG (8 bit, filter none per row, as mapimage.ts writes them) -> its class indices. */
export function decodePalettePng(b: Uint8Array): { w: number; h: number; px: Uint8Array } {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let o = 8, w = 0, h = 0;
    const idat: Uint8Array[] = [];
    while (o + 8 <= b.length) {
        const len = v.getUint32(o), type = String.fromCharCode(b[o + 4]!, b[o + 5]!, b[o + 6]!, b[o + 7]!);
        if (type === 'IHDR') { w = v.getUint32(o + 8); h = v.getUint32(o + 12); }
        else if (type === 'IDAT') idat.push(b.subarray(o + 8, o + 8 + len));
        o += 12 + len;
    }
    const raw = inflateSync(Buffer.concat(idat)), px = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
        if (raw[y * (w + 1)] !== 0) throw new Error('a filtered PNG row: not one of ours');
        px.set(raw.subarray(y * (w + 1) + 1, y * (w + 1) + 1 + w), y * w);
    }
    return { w, h, px };
}

/** Widens every pixel of class `cls` to a square of `r` pixels round it (over water only for the rail: bridges). */
export function widen(r: Raster, cls: number, rad: number) {
    const src = r.px.slice();
    for (let y = rad; y < r.h - rad; y++) for (let x = rad; x < r.w - rad; x++) {
        if (src[y * r.w + x] !== cls) continue;
        for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
            const i = (y + dy) * r.w + x + dx;
            if (cls === RAIL || src[i] !== WATER) r.px[i] = cls;
        }
    }
}

type Edge = { from: string; to: string; kind: string; pts: [number, number, number][] };

/**
 * The main line from (x0, z0) going the way of (dx, dz): from the nearest main track that way (the
 * line's graph starts past Älmhult's own tracks), at each node
 * on along the edge that turns least (main first), as [x, z, …] every ~`step` m, starting at (x0, z0).
 */
export function mainLine(edges: Edge[], x0: number, z0: number, dx: number, dz: number, step = 100): number[] {
    let best: { e: Edge; i: number; d: number } | null = null;
    for (const e of edges) {
        if (e.kind !== 'main') continue;
        e.pts.forEach((p, i) => {
            if ((p[0] - x0) * dx + (p[2] - z0) * dz <= 0) return;   // only the way we go
            const d = Math.hypot(p[0] - x0, p[2] - z0);
            if (!best || d < best.d) best = { e, i, d };
        });
    }
    if (!best) return [x0, z0];
    const { e, i } = best as { e: Edge; i: number };
    const nxt = e.pts[Math.min(i + 1, e.pts.length - 1)]!, prv = e.pts[Math.max(i - 1, 0)]!;
    const fwd = (nxt[0] - prv[0]) * dx + (nxt[2] - prv[2]) * dz >= 0;
    const pts: [number, number][] = [[x0, z0], ...(fwd ? e.pts.slice(i) : e.pts.slice(0, i + 1).reverse()).map((p) => [p[0], p[2]] as [number, number])];
    const adj = new Map<string, { e: Edge; fwd: boolean }[]>();
    for (const q of edges) for (const [n, f] of [[q.from, true], [q.to, false]] as const) adj.set(n, [...(adj.get(n) ?? []), { e: q, fwd: f }]);
    const seen = new Set([e]);
    let node = fwd ? e.to : e.from;
    for (;;) {
        const p = pts[pts.length - 1]!, q = pts[pts.length - 2] ?? p;
        const hx = p[0] - q[0], hz = p[1] - q[1], hl = Math.hypot(hx, hz) || 1;
        let next: { e: Edge; fwd: boolean; score: number } | null = null;
        for (const o of adj.get(node) ?? []) {
            if (seen.has(o.e)) continue;
            const op = o.fwd ? o.e.pts : o.e.pts.slice().reverse();
            const tx = op[1]![0] - op[0]![0], tz = op[1]![2] - op[0]![2], cos = (hx * tx + hz * tz) / (hl * (Math.hypot(tx, tz) || 1));
            if (cos < 0.5) continue;
            const score = (o.e.kind === 'main' ? 0 : 1) - cos;
            if (!next || score < next.score) next = { ...o, score };
        }
        if (!next) break;
        seen.add(next.e);
        const op = next.fwd ? next.e.pts : next.e.pts.slice().reverse();
        for (const r of op.slice(1)) pts.push([r[0], r[2]]);
        node = next.fwd ? next.e.to : next.e.from;
    }
    // every ~step m
    const out = [Math.round(x0), Math.round(z0)];
    let acc = 0;
    for (let k = 1; k < pts.length; k++) {
        acc += Math.hypot(pts[k]![0] - pts[k - 1]![0], pts[k]![1] - pts[k - 1]![1]);
        if (acc >= step || k === pts.length - 1) { out.push(Math.round(pts[k]![0]), Math.round(pts[k]![1])); acc = 0; }
    }
    return out;
}

/** The railways of `r` shrunk by `k`: a pixel is rail where at least a fifth of its block is. Clear elsewhere. */
export function railsPng(r: Raster, k: number): Buffer {
    const w = Math.floor(r.w / k), h = Math.floor(r.h / k), out = new Uint8Array(h * (w + 1));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let n = 0;
        for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) if (r.px[(y * k + dy) * r.w + x * k + dx] === RAIL) n++;
        if (n * 5 >= k * k) out[y * (w + 1) + 1 + x] = 1;
    }
    return png(w, h, 3, out, new Uint8Array([0, 0, 0, ...PALETTE[RAIL]!]), new Uint8Array([0, 255]));
}

/** The region's map files (manifest.json and the pictures), from the far blocks under `root`. */
export function renderRegion(root: string, country?: { files: Map<string, Buffer>; manifest: CountryManifest }): Map<string, Buffer> {
    const region = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8')) as Bounds;
    const b: Bounds = { minX: region.minX, minZ: region.minZ, maxX: region.maxX, maxZ: region.maxZ };
    const r = new Raster(b, FAR_MPP);
    const dir = join(root, 'town/far');
    for (const f of existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.bin')).sort() : []) {
        const blk = decodeMid(new Uint8Array(readFileSync(join(dir, f))));
        const p = decodePalettePng(blk.png);
        const x0 = Math.round((blk.bx * blk.size - b.minX) / FAR_MPP), y0 = Math.round((-(blk.by + 1) * blk.size - b.minZ) / FAR_MPP);
        for (let y = 0; y < p.h; y++) {
            const ry = y0 + y;
            if (ry < 0 || ry >= r.h) continue;
            for (let x = 0; x < p.w; x++) {
                const rx = x0 + x;
                if (rx >= 0 && rx < r.w) r.px[ry * r.w + rx] = p.px[y * p.w + x]!;
            }
        }
    }
    widen(r, MAIN_ROAD, 2);
    widen(r, RAIL, 2);
    const k = REGION_MPP / FAR_MPP, picture = overviewPng(r, k);
    const file = `region.${createHash('sha256').update(picture).digest('hex').slice(0, 10)}.png`;
    const railPic = railsPng(r, k), rails = `rails.${createHash('sha256').update(railPic).digest('hex').slice(0, 10)}.png`;
    const lineFile = join(root, 'town/line.gen.json');
    const edges = existsSync(lineFile) ? (JSON.parse(readFileSync(lineFile, 'utf8')) as { edges: Edge[] }).edges : [];
    const namesFile = join(root, 'town/far/names.json'), namesBuf = existsSync(namesFile) ? readFileSync(namesFile) : null;
    const names = namesBuf && `names.${createHash('sha256').update(namesBuf).digest('hex').slice(0, 10)}.json`;
    const manifest: RegionManifest = {
        ...b, picture: { file, mpp: REGION_MPP, w: Math.floor(r.w / k), h: Math.floor(r.h / k) }, rails,
        line: { n: mainLine(edges, 0, 0, 0, -1), s: mainLine(edges, 0, 0, 0, 1) },
        ...(country ? { country: country.manifest } : {}),
        ...(names ? { names } : {}),
    };
    return new Map([[file, picture], [rails, railPic], ...(country ? [...country.files] : []), ...(names && namesBuf ? [[names, namesBuf] as [string, Buffer]] : []), ['manifest.json', Buffer.from(JSON.stringify(manifest))]]);
}
