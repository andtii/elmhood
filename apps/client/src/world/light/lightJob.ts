// A light cell made from its far block: fetched once a block (the same file the far layer draws, from
// the browser's cache when it has it), decoded, its land picture read back to classes; then cells.
// Runs in the light worker (light.worker.ts), or on the spot where there is none (lightWorker.ts).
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
import { homeOf, openShare } from '../../../../../packages/town-kit/src/open-ground.ts';
import { houseMesh, standing, STEEPEST } from './houseBuild.ts';
import { onPlace, placesIn, placesOf, type Place, type Places, type XZ } from './farms.ts';
import { buffersOf } from '../packed.ts';

export type LightJob = { url: string; tx: number; ty: number; rails: Float32Array; edges?: Edges; colours?: EdgeColours; litest?: boolean };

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
export function onFields(b: MidBlock, classes: Uint8Array, tx: number, ty: number, keep: Keep, roads: FarRoad[], all: readonly FarHouse[], places: readonly Place[] = []): { walls: FieldWall[]; stones: Cairn[] } {
    const c = cellCorner(tx, ty), box = { minX: c.x, maxX: c.x + LIGHT, minZ: c.z, maxZ: c.z + LIGHT };
    // (not on a bridge; a road's own asphalt and 0.8 m beside it stay free)
    const by = roads.filter((r) => (!r.b || r.b === 'ground') && hasWalls(r.k)).map((r) => ({ pts: pointsOf(r), width: r.w })).filter((r) => r.pts.some((p, i) => { const q = r.pts[i + 1] ?? p; return Math.min(p[0], q[0]) < box.maxX + 9 && Math.max(p[0], q[0]) > box.minX - 9 && Math.min(p[1], q[1]) < box.maxZ + 9 && Math.max(p[1], q[1]) > box.minZ - 9; }));
    const asphalt = roads.map((r) => ({ pts: pointsOf(r), w: r.w - 2 * (TREE_ROOM - 0.8) }));
    const mouths = mouthsOf(roads).filter((m) => m.x > box.minX - 9 && m.x < box.maxX + 9 && m.z > box.minZ - 9 && m.z < box.maxZ + 9);
    const homes = [...housesNear(all, tx, ty, 60).flatMap(({ o: [x, z, , len, wid] }) => homeOf({ obb: { cx: x / 10, cz: z / 10, len: len / 10, wid: wid / 10 } })), ...fairwaysNear(box)], mown = mownBeyond(box);
    const open = (x: number, z: number) => { const k = classAt(b, classes, x, z); return k === CLASS.open || k === CLASS.grass || k === CLASS.farmland || k === CLASS.street || k === CLASS.main || k === CLASS.casing || k === CLASS.edge; };
    // (the picture is 10 m a pixel, the road beside it a class of its own: the ground a few metres off is asked too)
    const free = (x: number, z: number) => [[0, 0], [-5, 0], [5, 0], [0, -5], [0, 5]].every(([u, v]) => open(x + u!, z + v!)) && openShare(x, z, homes) >= 1 && !mown.some((r) => inRing(r, x, z)) && !onRoad(asphalt, x, z) && !mouths.some((m) => Math.hypot(x - m.x, z - m.z) < m.r) && !onPlace(places, x, z, 1) && !keep.rail(x, z) && !keep.bank(x, z) && !keep.lake(x, z) && !cleared(keep.sites, x, z);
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
        const lines = roads.map((r) => ({ pts: pointsOf(r), w: r.w })), dry = (x: number, z: number) => !wet.has(classAt(b, classes, x, z));
        const boxes = lines.map((l) => { const xs = l.pts.map((q) => q[0]), zs = l.pts.map((q) => q[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] as const; });
        const stands = (ring: XZ[]) => {
            const at = samples(ring), [x, z] = at[0]!, near = lines.filter((_, i) => { const q = boxes[i]!; return x > q[0] - 90 && x < q[1] + 90 && z > q[2] - 90 && z < q[3] + 90; }), ys = at.map((q) => blockHeight(b, ...q));
            return Math.max(...ys) - Math.min(...ys) <= STEEPEST && at.every((q) => !onRoad(near, ...q));
        };
        placed.set(all, (p = placesOf(all, roads, dry, stands)));
    }
    return p;
}

export async function workLight({ url, tx, ty, rails, edges, colours, litest }: LightJob): Promise<LightCell> {
    // (roads or houses that fail to come leave the ground without them, not without its ground; the next cell asks again)
    const [{ b, classes }, roads, all] = await Promise.all([blockOf(url), roadsOf(url).catch(() => [] as FarRoad[]), housesOf(url).catch(() => [] as FarHouse[])]);
    // the levels of the lakes in and round the cell, one per lake
    const blocks: BrookBlocks | null = litest ? null : new Map();
    const win = await lakeWindow(url, tx, ty, blocks ?? undefined), sites = sitesNear(SITES.values(), tx, ty);
    // the houses reaching into it (no tree on them), and those it draws: the ones whose middle lies in it
    const near = housesNear(all, tx, ty);
    // (without its roads a block's places aren't known: they would come out another way)
    const { places: every, barns, faces } = roads.length ? placesAt(all, roads, b, classes) : NOWHERE, c = cellCorner(tx, ty), places = placesIn(every, { minX: c.x, maxX: c.x + LIGHT, minZ: c.z, maxZ: c.z + LIGHT });
    const keep = keepOf(b, classes, tx, ty, rails, win, roads, sites), { walls, stones } = onFields(b, classes, tx, ty, keep, roads, all, places);
    const cell = lightCell(b, classes, tx, ty, rails, edges, colours, win, roads, sites, near, listed.crossings, places, stones, blocks);
    const own = near.filter((h) => { const c = houseCell(h); return c.tx === tx && c.ty === ty; });
    cell.houses = houseMesh(own.map((h) => standing(h, keep, barns.has(h.i))).filter((h) => h !== null), walls, { step: LIGHT_STEP, n: LIGHT_N, origin: [c.x, c.z], heights: cell.heights as unknown as number[] }, { faces, near, places, stones });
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
