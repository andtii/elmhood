// The whole kommun in one file for the flying game (apps/client/src/flyg/landFile.ts says how it lies): the far blocks'
// heights and land (town/far), the towns' tiles finer (town/tiles), every house as it is drawn in the game, the roads and
// the line. Deterministic; the client build and `pnpm dev` make it (vite.config.ts), nothing is committed.
//
//   node tools/scripts/flygland.ts [--out <file>]     writes the file (to look at how large it is)
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { countryLook, coloursOf, type GenBuilding, type GenTile } from '../../packages/town-kit/src/index.ts';
import { sampleGrid } from '../../packages/protocol/src/gridHeight.ts';
import { buildingsAsLoaded } from '../../apps/client/src/world/asLoaded.ts';
import { decodeMid, type MidBlock } from '../../apps/client/src/world/mid/format.ts';
import { ringOf, type FarHouse } from '../../apps/client/src/world/light/houses.ts';
import { blockWaterOf, type Levels } from '../../apps/client/src/world/water/lakeLevels.ts';
import { H_STEP, LAND, toSteps, WAY, writeLand, type LandHead, type LandHouse, type LandThings, type LandWay } from '../../apps/client/src/flyg/landFile.ts';
import { Raster, draw, type MapTile } from './mapimage.ts';
import { decodePalettePng } from './regionmap.ts';
import { knownOf, withGround } from './loadedTiles.ts';

const BLOCK = 5000, STEP = 50, MPP = 10, TILE = 250, T_N = 26, T_PX = 100, FLOOR = 60;
const PATHS = new Set(['path', 'footway', 'steps', 'track', 'bridleway', 'cycleway', 'pedestrian']);
const MAIN = new Set(['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'trunk']);
const wayOf = (kind: string) => (PATHS.has(kind) ? WAY.path : MAIN.has(kind) ? WAY.main : WAY.street);
const code = (h: number) => Math.max(0, Math.min(65535, Math.round((h - FLOOR) / H_STEP)));
const bytesOf = (a: Uint16Array) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const json = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T;

function houseOf(b: GenBuilding, wall: number, roof: number): LandHouse | null {
    const o = b.obb; if (!o || !(b.height > 0) || b.footprint.length < 3) return null;
    const cm = (v: number) => Math.round(v * 100);
    return { k: b.kind ?? 'yes', p: b.footprint.flatMap(([x, z]) => [cm(x - o.cx), cm(z - o.cz)]), b: cm(b.base), g: cm(b.ground ?? b.base), h: cm(b.height), l: b.levels ?? 1, r: b.roof?.shape ?? 'flat', rh: cm(b.roof?.height ?? 0), ...(b.roof?.ridge != null ? { ra: b.roof.ridge } : {}), o: [Math.round(o.cx * 100) / 100, Math.round(o.cz * 100) / 100, o.angle, o.len, o.wid], a: Math.round(b.area ?? o.len * o.wid), wall, roof };
}

export function landBytes(root: string): Uint8Array {
    const far = join(root, 'town/far'), names = readdirSync(far), blocks = new Map<string, MidBlock>();
    for (const f of names) if (/^f.*\.bin$/.test(f)) { const b = decodeMid(readFileSync(join(far, f))); blocks.set(`${b.bx}_${b.by}`, b); }
    const all = [...blocks.values()], x0 = Math.min(...all.map((b) => b.bx)), x1 = Math.max(...all.map((b) => b.bx)) + 1, y0 = Math.min(...all.map((b) => b.by)), y1 = Math.max(...all.map((b) => b.by)) + 1;
    const minX = x0 * BLOCK, maxX = x1 * BLOCK, minZ = -y1 * BLOCK, maxZ = -y0 * BLOCK;
    const w = (maxX - minX) / STEP + 1, h = (maxZ - minZ) / STEP + 1, H = new Float32Array(w * h).fill(NaN);
    const lw = (maxX - minX) / MPP, lh = (maxZ - minZ) / MPP, L = new Uint8Array(lw * lh).fill(LAND.forest);
    const levels = json<{ blocks: Levels }>(join(root, 'town/lakes.gen.json')).blocks;
    for (const b of all) {
        const per = b.n - 1, i0 = (b.bx * BLOCK - minX) / STEP, j0 = (-(b.by + 1) * BLOCK - minZ) / STEP, p = decodePalettePng(b.png);
        const water = blockWaterOf(levels, b, p.px, b.bx, b.by), px = BLOCK / MPP;
        for (let j = 0; j <= per; j++) for (let i = 0; i <= per; i++) {
            // (in a lake the ground is its water: it lies flat)
            const l = water[Math.min(px - 1, j * 5) * px + Math.min(px - 1, i * 5)]!;
            H[(j0 + j) * w + i0 + i] = Number.isNaN(l) ? b.heights[j * b.n + i]! : l;
        }
        // (roads, rails and houses are drawn by themselves: under them the land round them)
        for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) { const c = p.px[j * px + i]!; L[(j0 * 5 + j) * lw + i0 * 5 + i] = c <= LAND.water ? c : LAND.open; }
    }
    // past the last block the land goes on as it was at its edge
    for (let j = 0; j < h; j++) { let l = NaN; for (let i = 0; i < w; i++) { const k = j * w + i; if (Number.isNaN(H[k]!)) H[k] = l; else l = H[k]!; } l = NaN; for (let i = w - 1; i >= 0; i--) { const k = j * w + i; if (Number.isNaN(H[k]!)) H[k] = l; else l = H[k]!; } }
    for (let i = 0; i < w; i++) { let l = 140; for (let j = 0; j < h; j++) { const k = j * w + i; if (Number.isNaN(H[k]!)) H[k] = l; else l = H[k]!; } }

    const things: LandThings = { houses: [], ways: [], trees: [], border: json<{ rings: number[][] }>(join(root, 'town/kommun.gen.json')).rings, places: json<{ towns: { name: string; x: number; z: number; minX: number; maxX: number }[] }>(join(root, 'town/region.json')).towns.map((t) => ({ name: t.name, x: t.x, z: t.z, r: (t.maxX - t.minX) / 2 })) };
    const way = (k: number, wide: number, pts: [number, number][]): LandWay => ({ k, w: Math.round(wide * 10) / 10, p: pts.flatMap(([x, z]) => [Math.round(x * 10), Math.round(z * 10)]) });
    const add = (b: GenBuilding, wall: number, roof: number) => { const r = houseOf(b, wall, roof); if (r) things.houses.push(r); };

    const dir = join(root, 'town/tiles'), ids = readdirSync(dir).filter((d) => existsSync(join(dir, d, 'tile.gen.json'))).sort(), across = Math.ceil(Math.sqrt(ids.length)), rows = Math.ceil(ids.length / across);
    const tH = new Uint16Array(across * T_N * rows * T_N), tL = new Uint8Array(across * T_PX * rows * T_PX), slots: [number, number][] = [], inTown = new Set<string>();
    ids.forEach((id, s) => {
        const t = json<GenTile & MapTile>(join(dir, id, 'tile.gen.json')), sx = s % across, sy = Math.floor(s / across), g = t.terrain[0]!, X = t.tx * TILE, Z = -(t.ty + 1) * TILE;
        slots.push([t.tx, t.ty]); inTown.add(`${t.tx}_${t.ty}`);
        for (let j = 0; j < T_N; j++) for (let i = 0; i < T_N; i++) tH[(sy * T_N + j) * across * T_N + sx * T_N + i] = code(sampleGrid(g, X + i * 10, Z + j * 10));
        const r = new Raster({ minX: X, minZ: Z, maxX: X + TILE, maxZ: Z + TILE }, TILE / T_PX);
        draw(r, [{ areas: t.areas, roads: [], rails: [], buildings: [] }]);
        for (let j = 0; j < T_PX; j++) for (let i = 0; i < T_PX; i++) tL[(sy * T_PX + j) * across * T_PX + sx * T_PX + i] = r.px[j * T_PX + i]!;
        for (const q of t.roads) if (!(q as { tunnel?: boolean }).tunnel && q.pts.length > 1) things.ways.push(way(wayOf(q.kind), q.width, q.pts as [number, number][]));
        for (const q of t.rails) if (q.pts.length > 1) things.ways.push(way(WAY.rail, 1.6, q.pts as [number, number][]));
        for (const [x, z, sc, hint] of t.trees as [number, number, number, string][]) if (!hint?.startsWith('f')) things.trees.push(Math.round(x * 10), Math.round(z * 10), Math.round(sc * 100));
        for (const b of buildingsAsLoaded(withGround(root, t), knownOf(root, t))) { const c = coloursOf(b); add(b, c.wall.getHex(), c.roof.getHex()); }
    });
    // between the towns
    const farAt = (x: number, z: number) => { const u = Math.min(w - 1.001, Math.max(0, (x - minX) / STEP)), v = Math.min(h - 1.001, Math.max(0, (z - minZ) / STEP)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * w + i; return (H[q]! * (1 - a) + H[q + 1]! * a) * (1 - b) + (H[q + w]! * (1 - a) + H[q + w + 1]! * a) * b; };
    for (const f of names) {
        if (/^h.*\.json$/.test(f)) for (const q of json<{ houses: FarHouse[] }>(join(far, f)).houses) {
            const ring = ringOf(q), ys = ring.map(([x, z]) => farAt(x, z)), hi = Math.max(...ys), lo = Math.min(...ys); if (hi - lo > 6) continue;
            const b = { id: q.i, kind: q.k, footprint: ring, base: hi + 0.05, ground: lo, height: q.h / 10, levels: q.l, roof: { shape: q.r, height: q.rh / 10, ...(q.r !== 'flat' ? { ridge: q.o[2] / 1e4 } : {}) }, heightSource: 'default', rect: q.f, obb: { cx: q.o[0] / 10, cz: q.o[1] / 10, angle: q.o[2] / 1e4, len: q.o[3] / 10, wid: q.o[4] / 10 }, area: q.a } as GenBuilding, c = countryLook(b);
            add(b, c.wall.getHex(), c.roof.getHex());
        }
        if (/^r.*\.json$/.test(f)) for (const q of json<{ roads: { k: string; w: number; p: number[] }[] }>(join(far, f)).roads) if (q.p.length > 3) things.ways.push({ k: wayOf(q.k), w: q.w, p: q.p.map((v) => Math.round(v / 10)) });
    }
    for (const e of json<{ edges: { pts?: [number, number, number?][] }[] }>(join(root, 'town/line.gen.json')).edges) if (e.pts && e.pts.length > 1) things.ways.push(way(WAY.rail, 1.6, e.pts.map((p) => [p[0], p[p.length - 1]!] as [number, number])));

    const head: Omit<LandHead, 'parts'> = { minX, minZ, maxX, maxZ, far: { step: STEP, w, h, lo: FLOOR, k: H_STEP }, land: { mpp: MPP, w: lw, h: lh }, towns: { across, slots, n: T_N, step: 10, px: T_PX, mpp: TILE / T_PX } };
    const F = new Uint16Array(H.length); for (let k = 0; k < F.length; k++) F[k] = code(H[k]!);
    return writeLand(head, { far: bytesOf(toSteps(F, w)), land: L, townH: bytesOf(toSteps(tH, T_N)), townL: tL, things: new TextEncoder().encode(JSON.stringify(things)) });
}

if (import.meta.main) {
    const t = Date.now(), b = landBytes(resolve(import.meta.dirname, '..', '..')), made = Date.now() - t, z = gzipSync(b, { level: 7 }), i = process.argv.indexOf('--out');
    if (i > 0) writeFileSync(process.argv[i + 1]!, b);
    const n = new DataView(b.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))) as LandHead, from = (n + 7) & ~3;
    console.log(`flygland: ${(b.length / 1e6).toFixed(1)} MB, ${(z.length / 1e6).toFixed(2)} MB packed, made in ${made} ms, packed in ${Date.now() - t - made} ms`, head.minX, head.minZ, head.maxX, head.maxZ);
    for (const [k, p] of Object.entries(head.parts)) console.log(' ', k, p.len, gzipSync(b.subarray(from + p.at, from + p.at + p.len)).length);
}
