// A light cell made from its far block: fetched once a block (the same file the far layer draws, from
// the browser's cache when it has it), decoded, its land picture read back to classes; then cells.
// Runs in the light worker (light.worker.ts), or on the spot where there is none (lightWorker.ts).
import { TAXAS_CLEAR } from '../../taxas/places.ts';
import { hasTrail, trailsOf } from './trailWays.ts';
import { decodeMid, type MidBlock } from '../mid/format.ts';
import { blockHeight, CLASS, LIGHT, LIGHT_N, LIGHT_STEP, classAt, cellCorner, keepOf, LAKE_MARGIN, LAKE_N, lightCell, pngIndices, type BrookBlocks, type EdgeColours, type Edges, type LightCell } from './lightWork.ts';
import { BLOCK, blockWater, levelAt, PIX } from '../water/levels.ts';
import { lakeGround, type LakeTile, type Sides } from '../water/townLakes.ts';
import type { FarRoad } from './roads.ts';
import { lakesOf } from './lightWork.ts';
import { sitesNear } from './sites.ts';
import { SITES } from './siteData.ts';
import listed from '../../../../../town/crossings.json';
import { houseCell, housesNear, samples, type FarHouse, type Keep } from './houses.ts';
import { fieldWalls, hasWalls, type FieldWall } from '../fieldWalls.ts';
import { fairwaysNear, mownBeyond } from '../mown.ts';
import { cairns, type Cairn } from './woodEdge.ts';
import { mouthsOf } from './roadEnds.ts';
import { asDrawn } from './roadLook.ts';
import { TREE_ROOM, onRoad, pointsOf } from './roads.ts';
import { cleared } from './sites.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { segDist } from '../../../../../packages/protocol/src/segment.ts';
import { cropAt, homeOf, openShare } from '../../../../../packages/town-kit/src/open-ground.ts';
import { houseMesh, standing, STEEPEST } from './houseBuild.ts';
import { onPlace, placesIn, placesOf, type Place, type Places, type XZ } from './farms.ts';
import { buffersOf } from '../packed.ts';
import { inPasture, pastureFence, pasturesOf, type Pasture } from './pastures.ts';
import region from '../../../../../town/region.json';

export type LightJob = { url: string; tx: number; ty: number; rails: Float32Array; edges?: Edges; colours?: EdgeColours; litest?: boolean; /** do the snow stakes stand (sky/season.ts stakesOut)? */ winter?: boolean };

/** A far block that isn't there (beyond the region): kept as having no lakes. */
class Missing extends Error {}

/** Far blocks decoded, by url: a few, the ones a ride or a walk is in. */
const blocks = new Map<string, Promise<{ b: MidBlock; classes: Uint8Array }>>();
const KEEP = 4;

async function inflate(z: Uint8Array): Promise<Uint8Array> {
    const s = new Blob([z as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new Uint8Array(await new Response(s).arrayBuffer());
}

function blockOf(url: string) {
    let p = blocks.get(url);
    if (p) { blocks.delete(url); blocks.set(url, p); return p; }
    p = fetch(url).then(async (r) => {
        // (the site answers a path it hasn't with its page)
        if (r.status === 404 || (r.headers.get('content-type') ?? '').includes('text/html')) throw new Missing(url);
        if (!r.ok) throw new Error(`${url}: ${r.status}`);
        const b = decodeMid(new Uint8Array(await r.arrayBuffer()));
        return { b, classes: (await pngIndices(b.png, inflate)).px };
    });
    p.catch(() => blocks.delete(url));
    blocks.set(url, p);
    while (blocks.size > KEEP) blocks.delete(blocks.keys().next().value!);
    return p;
}

const NOWHERE: Places = { places: [], barns: new Set(), faces: new Map() };

/** Each far block's lakes' levels by pixel (water/levels.ts), worked out once per block: a few kept (a megabyte
 *  each), the latest used last out. A block that isn't there (404: beyond the region) has none; a fetch that
 *  failed otherwise isn't kept, so the cell or tile asking asks again. */
type WaterBlock = { b: MidBlock; classes: Uint8Array; levels: Float32Array };
const waters = new Map<string, Promise<WaterBlock | null>>();
const KEEP_WATER = 6;
function waterOf(url: string, bx: number, by: number): Promise<WaterBlock | null> {
    const k = `${bx}_${by}`;
    let p = waters.get(k);
    if (p) { waters.delete(k); waters.set(k, p); return p; }
    // the other blocks' files are named as the cell's, by their place
    const named = url.replace(/f-?\d+_-?\d+\.bin/, `f${bx}_${by}.bin`);
    p = blockOf(named).then(({ b, classes }) => ({ b, classes, levels: blockWater(b, classes, bx, by) }), (e: unknown) => {
        if (e instanceof Missing) return null;
        if (waters.get(k) === p) waters.delete(k);
        throw e;
    });
    waters.set(k, p);
    while (waters.size > KEEP_WATER) waters.delete(waters.keys().next().value!);
    return p;
}

/** The lake field's levels over tile or cell (tx, ty) and LAKE_MARGIN pixels round it (NaN: no lake), one level per
 *  lake: for a light cell, and for a town tile's lakes (water/townLakes.ts). `url`: any far block's file. */
export async function lakeWindow(url: string, tx: number, ty: number, blocks?: BrookBlocks): Promise<Float32Array> {
    const c = cellCorner(tx, ty), M = LAKE_MARGIN, W = LAKE_N + 2 * M, win = new Float32Array(W * W);
    // the blocks the window reaches (one, or two to four at a block's edge)
    const got = new Map<string, Float32Array | null>();
    for (const [x, z] of [[c.x - M * PIX, c.z - M * PIX], [c.x + 250 + M * PIX, c.z - M * PIX], [c.x - M * PIX, c.z + 250 + M * PIX], [c.x + 250 + M * PIX, c.z + 250 + M * PIX]] as const) {
        const bx = Math.floor(x / BLOCK), by = Math.floor(-z / BLOCK);
        const key = `${bx}_${by}`;
        if (got.has(key)) continue;
        const entry = await waterOf(url, bx, by);
        got.set(key, entry?.levels ?? null);
        if (entry) blocks?.set(key, entry);
    }
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) win[j * W + i] = levelAt(c.x + (i - M + 0.5) * PIX, c.z + (j - M + 0.5) * PIX, (bx, by) => got.get(`${bx}_${by}`) ?? null);
    return win;
}

/** A town tile's ground under its lakes and at their banks (water/townLakes.ts), worked out where the far blocks are:
 *  the parts of the tile it needs, its water areas' levels, its hand-made buildings' footprints. */
export type LakeJob = { url: string | null; tx: number; ty: number; tile: LakeTile; levels: (number | null)[]; hand: [number, number][][]; shared?: Sides };
/** Its ground's heights with its lakes and its vertices' shore band, or null: none of them changes it. */
export async function workLakes({ url, tx, ty, tile, levels, hand, shared }: LakeJob): Promise<{ heights: Float32Array; shore: Float32Array } | null> {
    // A tile with only small ponds needs no far block or changes beyond the bank.
    const c = cellCorner(tx, ty);
    const field = url ? lakesOf(null, null, c.x, c.z, await lakeWindow(url, tx, ty)).at : () => null;
    const r = lakeGround(tile, levels, field, hand, shared);
    return r ? { heights: r.heights, shore: r.shore } : null;
}

/** Each far block's roads (town/far/r<bx>_<by>.json, tools/pipeline/src/build-far-roads.ts), by the block's url: a block
 *  with none has no file (the site answers with its page). Kept as the blocks are; a failed fetch isn't kept. */
const roadFiles = new Map<string, Promise<FarRoad[]>>();
function roadsOf(url: string): Promise<FarRoad[]> {
    let p = roadFiles.get(url);
    if (p) { roadFiles.delete(url); roadFiles.set(url, p); return p; }
    const named = url.replace(/\/f(-?\d+_-?\d+)\.bin/, '/r$1.json');
    p = fetch(named).then(async (r) => {
        if (r.status === 404 || (r.headers.get('content-type') ?? '').includes('text/html')) return [];
        if (!r.ok) throw new Error(`${named}: ${r.status}`);
        return asDrawn(((await r.json()) as { roads: FarRoad[] }).roads);
    });
    p.catch(() => { if (roadFiles.get(url) === p) roadFiles.delete(url); });
    roadFiles.set(url, p);
    while (roadFiles.size > KEEP) roadFiles.delete(roadFiles.keys().next().value!);
    return p;
}

/** Each far block's houses (town/far/h<bx>_<by>.json, tools/pipeline/src/build-far-houses.ts), by the block's url, as its roads. */
const houseFiles = new Map<string, Promise<FarHouse[]>>();
function housesOf(url: string): Promise<FarHouse[]> {
    let p = houseFiles.get(url);
    if (p) { houseFiles.delete(url); houseFiles.set(url, p); return p; }
    const named = url.replace(/\/f(-?\d+_-?\d+)\.bin/, '/h$1.json');
    p = fetch(named).then(async (r) => {
        if (r.status === 404 || (r.headers.get('content-type') ?? '').includes('text/html')) return [];
        if (!r.ok) throw new Error(`${named}: ${r.status}`);
        return ((await r.json()) as { houses: FarHouse[] }).houses;
    });
    p.catch(() => { if (houseFiles.get(url) === p) houseFiles.delete(url); });
    houseFiles.set(url, p);
    while (houseFiles.size > KEEP) houseFiles.delete(houseFiles.keys().next().value!);
    return p;
}

/** What stands on a cell's fields, by what the cell knows: the stone walls and fences between them and its roads (fieldWalls.ts), the heaps of stones (woodEdge.ts). */
export function onFields(b: MidBlock, classes: Uint8Array, tx: number, ty: number, keep: Keep, roads: FarRoad[], all: readonly FarHouse[], places: readonly Place[] = [], pastures: readonly Pasture[] = []): { walls: FieldWall[]; stones: Cairn[] } {
    const c = cellCorner(tx, ty), box = { minX: c.x, maxX: c.x + LIGHT, minZ: c.z, maxZ: c.z + LIGHT };
    // (not on a bridge; a road's own asphalt and 0.8 m beside it stay free)
    const by = roads.filter((r) => (!r.b || r.b === 'ground') && hasWalls(r.k)).map((r) => ({ pts: pointsOf(r), width: r.w })).filter((r) => r.pts.some((p, i) => { const q = r.pts[i + 1] ?? p; return Math.min(p[0], q[0]) < box.maxX + 9 && Math.max(p[0], q[0]) > box.minX - 9 && Math.min(p[1], q[1]) < box.maxZ + 9 && Math.max(p[1], q[1]) > box.minZ - 9; }));
    const asphalt = roads.map((r) => ({ pts: pointsOf(r), w: r.w - 2 * (TREE_ROOM - 0.8) }));
    const mouths = mouthsOf(roads).filter((m) => m.x > box.minX - 9 && m.x < box.maxX + 9 && m.z > box.minZ - 9 && m.z < box.maxZ + 9);
    const homes = [...housesNear(all, tx, ty, 60).flatMap(({ o: [x, z, , len, wid] }) => homeOf({ obb: { cx: x / 10, cz: z / 10, len: len / 10, wid: wid / 10 } })), ...fairwaysNear(box)], mown = mownBeyond(box);
    const open = (x: number, z: number) => { const k = classAt(b, classes, x, z); return k === CLASS.open || k === CLASS.grass || k === CLASS.farmland || k === CLASS.street || k === CLASS.main || k === CLASS.casing || k === CLASS.edge; };
    // (the picture is 10 m a pixel, the road beside it a class of its own: the ground a few metres off is asked too)
    const free = (x: number, z: number) => [[0, 0], [-5, 0], [5, 0], [0, -5], [0, 5]].every(([u, v]) => open(x + u!, z + v!)) && openShare(x, z, homes) >= 1 && !mown.some((r) => inRing(r, x, z)) && !onRoad(asphalt, x, z) && !mouths.some((m) => Math.hypot(x - m.x, z - m.z) < m.r) && !onPlace(places, x, z, 1) && !pastures.some((p) => inPasture(p, x, z, 2)) && !keep.rail(x, z) && !keep.bank(x, z) && !keep.lake(x, z) && !cleared(keep.sites, x, z);
    // (a heap lies where somebody has ploughed: not on a shore)
    const dryRound = (x: number, z: number) => [12, 25, 40].every((r) => Array.from({ length: 12 }, (_, k) => (k * Math.PI) / 6).every((a) => { const p = x + r * Math.cos(a), q = z + r * Math.sin(a); return !keep.lake(p, q) && classAt(b, classes, p, q) !== CLASS.water; }));
    return { walls: by.length ? fieldWalls(box, by, free) : [], stones: cairns(c.x, c.z, LIGHT, free).filter((s) => dryRound(s.x, s.z)) };
}

/** Each far block's places (farms.ts), worked out once from its houses and roads. */
const placed = new WeakMap<readonly FarHouse[], Places>();
export function placesAt(all: readonly FarHouse[], roads: FarRoad[], b: MidBlock, classes: Uint8Array): Places {
    const wet = new Set<number>([CLASS.water, CLASS.rail, CLASS.railway, CLASS.platform]);
    let p = placed.get(all);
    if (!p) {
        // (as houseBuild.ts `standing` has it, but for the few by a bridge's bank or a made shore)
        const lines = roads.map((r) => ({ pts: pointsOf(r), w: r.w, k: r.k })), dry = (x: number, z: number) => !wet.has(classAt(b, classes, x, z));
        const boxes = lines.map((l) => { const xs = l.pts.map((q) => q[0]), zs = l.pts.map((q) => q[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] as const; });
        const stands = (ring: XZ[]) => {
            const at = samples(ring), [x, z] = at[0]!, near = lines.filter((_, i) => { const q = boxes[i]!; return x > q[0] - 90 && x < q[1] + 90 && z > q[2] - 90 && z < q[3] + 90; }), ys = at.map((q) => blockHeight(b, ...q));
            return Math.max(...ys) - Math.min(...ys) <= STEEPEST && at.every((q) => !onRoad(near, ...q));
        };
        p = placesOf(all, roads, dry, stands);
        placed.set(all, (p = { ...p, pastures: pasturesIn(b, classes, all, lines, p.places) }));
    }
    return p;
}

/** A block's pastures: on open ground that is no crop, clear of its houses, roads, rails, lakes and woods, of the farms' yards, of what is mown, of the sites and the towns. */
function pasturesIn(b: MidBlock, classes: Uint8Array, all: readonly FarHouse[], lines: readonly { pts: XZ[]; w: number; k: string }[], places: readonly Place[]): Pasture[] {
    const GRID = 4, farms = places.flatMap((q) => (q.farm ? [q.farm] : [])), x0 = b.bx * b.size, z0 = -(b.by + 1) * b.size, FAR = 230;
    const sites = [...SITES.values()].map((s) => s.where), block = { minX: x0, maxX: x0 + b.size, minZ: z0, maxZ: z0 + b.size }, mown = mownBeyond(block), fair = fairwaysNear(block);
    const boxed = lines.map((l) => { const xs = l.pts.map((q) => q[0]), zs = l.pts.map((q) => q[1]); return { l, main: hasWalls(l.k) || l.k.startsWith('primary'), x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; });
    return farms.flatMap((f) => {
        const [cx, cz] = f.c, box = { minX: cx - FAR, maxX: cx + FAR, minZ: cz - FAR, maxZ: cz + FAR };
        const ways = boxed.filter((l) => l.x0 < box.maxX && l.x1 > box.minX && l.z0 < box.maxZ && l.z1 > box.minZ).flatMap(({ l, main }) => l.pts.slice(1).flatMap((q, i) => { const a = l.pts[i]!; return Math.min(a[0], q[0]) < box.maxX && Math.max(a[0], q[0]) > box.minX && Math.min(a[1], q[1]) < box.maxZ && Math.max(a[1], q[1]) > box.minZ ? [{ a, b: q, half: l.w / 2, main }] : []; }));
        const houses = all.filter((h) => Math.hypot(h.o[0] / 10 - cx, h.o[1] / 10 - cz) < FAR + 40).map((h) => ({ x: h.o[0] / 10, z: h.o[1] / 10, r: Math.hypot(h.o[3], h.o[4]) / 20 })), near = placesIn(places, box).map((q) => {
            const at = [...(q.yard ?? []), ...(q.way?.pts ?? []), ...(q.tree ? [[q.tree[0], q.tree[1]] as XZ] : []), ...q.bales.map((l): XZ => [l.x, l.z])], xs = at.map((c) => c[0]), zs = at.map((c) => c[1]);
            return { q: [q], x0: Math.min(...xs) - 6, x1: Math.max(...xs) + 6, z0: Math.min(...zs) - 6, z1: Math.max(...zs) + 6 };
        });
        // (asked for every spot tried, so by squares of GRID, each once)
        const asked = new Map<number, boolean>(), key = (i: number, j: number) => i * 100003 + j;
        for (const { a, b: q, half } of ways) for (let l = Math.hypot(q[0] - a[0], q[1] - a[1]), n = Math.max(1, Math.ceil(l / GRID)), m = 0, w = Math.ceil((half + 2) / GRID); m <= n; m++) {
            const i = Math.round((a[0] + ((q[0] - a[0]) * m) / n) / GRID), j = Math.round((a[1] + ((q[1] - a[1]) * m) / n) / GRID);
            for (let u = -w; u <= w; u++) for (let v = -w; v <= w; v++) asked.set(key(i + u, j + v), false);
        }
        const free = (x: number, z: number) => { const i = Math.round(x / GRID), j = Math.round(z / GRID), at = key(i, j); let v = asked.get(at); if (v === undefined) asked.set(at, (v = clear(i * GRID, j * GRID))); return v; };
        const clear = (x: number, z: number) => {
            // (a little inside the block: its neighbour knows nothing of it)
            if (x < x0 + 2 || x > x0 + b.size - 2 || z < z0 + 2 || z > z0 + b.size - 2) return false;
            // (a brook is cut within some 10 m of its pixels' middles (water/streams.ts), and a lake has its bank)
            for (const u of [-10, 0, 10]) for (const v of [-10, 0, 10]) if (classAt(b, classes, x + u, z + v) === CLASS.water) return false;
            const k = classAt(b, classes, x, z);
            return (k === CLASS.open || k === CLASS.grass || k === CLASS.farmland && !cropAt(x, z)) && !houses.some((h) => Math.hypot(x - h.x, z - h.z) < h.r + 3) && !near.some((l) => x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1 && onPlace(l.q, x, z, 1))
                && !mown.some((r) => inRing(r, x, z)) && !fair.some((_, i) => i % 3 === 0 && Math.hypot(x - fair[i]!, z - fair[i + 1]!) < fair[i + 2]! + 20)
                && !sites.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 90) && !region.towns.some((t) => 'minX' in t && x > t.minX - 5 && x < t.maxX + 5 && z > t.minZ - 5 && z < t.maxZ + 5);
        };
        const even = (ring: XZ[]) => { const h = ring.map((q) => blockHeight(b, ...q)); return Math.max(...h) - Math.min(...h) <= 8; };
        // (the roads people drive, and the railway in the block's picture)
        const main = ways.filter((s) => s.main), track: XZ[] = [];
        for (let x = box.minX; x <= box.maxX; x += 20) for (let z = box.minZ; z <= box.maxZ; z += 10) { const k = classAt(b, classes, x, z); if (k === CLASS.rail || k === CLASS.railway) track.push([x, z]); }
        const seen = (x: number, z: number) => {
            let d = FAR;
            for (const s of main) d = Math.min(d, segDist(x, z, s.a, s.b));
            for (const q of track) d = Math.min(d, Math.hypot(x - q[0], z - q[1]));
            return d;
        };
        return pasturesOf([f], free, even, seen);
    }).filter((p, i, l) => !l.slice(0, i).some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 110));
}

const TRAILS = new URL('../../../../../town/trails.gen.json', import.meta.url).href;

export async function workLight({ url, tx, ty, rails, edges, colours, litest, winter }: LightJob): Promise<LightCell> {
    // (roads or houses that fail to come leave the ground without them, not without its ground; the next cell asks again)
    const at = cellCorner(tx, ty), [{ b, classes }, roads, all, trails] = await Promise.all([blockOf(url), roadsOf(url).catch(() => [] as FarRoad[]), housesOf(url).catch(() => [] as FarHouse[]), hasTrail(at.x, at.z, LIGHT) ? trailsOf(TRAILS) : []]);
    // (what lies on the ground: the farms and pastures go by the roads alone)
    const laid = trails.length ? [...roads, ...trails] : roads;
    // the levels of the lakes in and round the cell, one per lake
    const blocks: BrookBlocks | null = litest ? null : new Map();
    const win = await lakeWindow(url, tx, ty, blocks ?? undefined), sites = sitesNear([...SITES.values(), TAXAS_CLEAR], tx, ty);
    // the houses reaching into it (no tree on them), and those it draws: the ones whose middle lies in it
    const near = housesNear(all, tx, ty);
    // (without its roads a block's places aren't known: they would come out another way)
    const { places: every, barns, faces, pastures = [] } = roads.length ? placesAt(all, roads, b, classes) : NOWHERE, c = cellCorner(tx, ty), places = placesIn(every, { minX: c.x, maxX: c.x + LIGHT, minZ: c.z, maxZ: c.z + LIGHT });
    const keep = keepOf(b, classes, tx, ty, rails, win, laid, sites), { walls, stones } = onFields(b, classes, tx, ty, keep, roads, all, places, pastures);
    const box = { minX: c.x, maxX: c.x + LIGHT, minZ: c.z, maxZ: c.z + LIGHT }, close = pastures.filter((p) => Math.abs(p.x - c.x - LIGHT / 2) < LIGHT && Math.abs(p.z - c.z - LIGHT / 2) < LIGHT);
    const cell = lightCell(b, classes, tx, ty, rails, edges, colours, win, laid, sites, near, listed.crossings, places, stones, blocks, close, winter);
    // the pastures: their fences by the stretch, what grazes in one with the cell its middle lies in
    const fences = close.flatMap((p) => pastureFence(p, box));
    cell.pastures = close.filter((p) => p.x >= box.minX && p.x < box.maxX && p.z >= box.minZ && p.z < box.maxZ);
    const own = near.filter((h) => { const c = houseCell(h); return c.tx === tx && c.ty === ty; });
    cell.houses = houseMesh(own.map((h) => standing(h, keep, barns.has(h.i))).filter((h) => h !== null), [...walls, ...fences], { step: LIGHT_STEP, n: LIGHT_N, origin: [c.x, c.z], heights: cell.heights as unknown as number[] }, { faces, near, places, stones });
    return cell;
}

export const buffersOfLight = (c: LightCell): Transferable[] => [c.heights.buffer, c.colour.buffer, c.trees.buffer, c.normals.buffer, c.lake.buffer, c.water.buffer, c.shore.buffer,
    ...(c.streams ? [c.streams.position.buffer, c.streams.index.buffer, c.streams.phase.buffer, c.streams.across.buffer, c.streams.shade.buffer] : []),
    ...(c.cut?.far ? [c.cut.far.buffer] : []),
    ...(c.cut ? [c.cut.pos.buffer, c.cut.uv.buffer, c.cut.shore.buffer, c.cut.normals.buffer, c.cut.index.buffer] : []),
    ...(c.roads ? [c.roads.pos.buffer, c.roads.nrm.buffer, c.roads.col.buffer, c.roads.tuv.buffer, c.roads.srf.buffer, c.roads.idx.buffer] : []),
    ...(c.roads?.deck ? [c.roads.deck.pos.buffer, c.roads.deck.nrm.buffer, c.roads.deck.col.buffer, c.roads.deck.tuv.buffer, c.roads.deck.srf.buffer, c.roads.deck.idx.buffer] : []),
    ...(c.roads?.crosses ? [c.roads.crosses.pos.buffer, c.roads.crosses.nrm.buffer, c.roads.crosses.col.buffer, c.roads.crosses.tuv.buffer, c.roads.crosses.srf.buffer, c.roads.crosses.idx.buffer] : []),
    ...(c.roads?.solid ? [c.roads.solid.v.buffer, c.roads.solid.i.buffer] : []),
    ...(c.houses ? buffersOf([c.houses.mesh], [c.houses.solid]) : [])];
