// Light ground: what lies between the towns, near the player (or a rider), in 250 m cells where no
// full tile is (AGENTS.md section 44). Made from the far block the cell lies in (town/far/*.bin, made
// by the pipeline from the terrain model and OpenStreetMap): its heights every 50 m, smoothed to a
// 10 m grid and graded to the rail as the pipeline grades the tiles' terrain (tools/pipeline/src/
// rail.ts), its land at 10 m a pixel for the ground's colour, and trees where it is forest. Pure, no
// DOM and no three: it runs in the light worker (light.worker.ts) and in the tests.
import { byCairn, woodEdge, type Cairn } from './woodEdge.ts';
import { grassAt, homeOf, openColour, openShare, type Homes, type OpenKind } from '../../../../../packages/town-kit/src/open-ground.ts';
import { GROUND, ROAD } from '../../../../../packages/town-kit/src/palette.ts';
import { fairwaysNear, mownBeyond } from '../mown.ts';
import { segDist } from '../../../../../packages/protocol/src/segment.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import type { MidBlock } from '../mid/format.ts';
import { cleared, padded, padLevel, type Site } from './sites.ts';
import { onHouse, type FarHouse, type Keep } from './houses.ts';
import { onPlace, type Place } from './farms.ts';
import type { Packed, Trimesh } from '../packed.ts';
import { groundGrid, type GroundGrid } from './groundGrid.ts';
import { streams, type Streams } from '../water/streams.ts';
import { inPasture, type Pasture } from './pastures.ts';
import { BASIN_AT, WIDE, setShore, shoreDistance, shoreGround } from '../water/lake.ts';
import { withEnds, type Laid } from './roadEnds.ts';
import { countrySigns } from './countrySigns.ts';
import { vergeOf } from './roadLook.ts';
import { onRoad, pointsOf, roadMesh, withoutGaps, type FarRoad, type RoadMesh } from './roads.ts';
import { crossingGround, levelCrossings } from './crossings.ts';
import { openedNear } from '../nature/opened.ts';
import { inClearing } from '../nature/clearings.ts';
import { GLADE } from '../../strand/place.ts';
import { bankAt, banksNear, FRONT, SIDE, withBank, type Bank, type Overpass } from './banks.ts';
import { LIGHT, LAKE_N } from './size.ts';
import { gridHeight, onSplit } from '../../../../../packages/protocol/src/gridHeight.ts';
import { bedGround, inOpening, underBridges } from '../../../../../packages/protocol/src/railBridges.ts';
import { LAWN_ENDS, lawnPatches } from '../nature/lawnPlan.ts';
import { MEADOW_OFF, meadowMask, type MeadowMask } from '../nature/meadowPlan.ts';
import { undergrowthOf, type Growth } from '../nature/undergrowthPlan.ts';

/** A cell's side (m) and its lake pixels per side: size.ts. */
export { LIGHT, LAKE_N };
/** Height samples per side, LIGHT_STEP apart: the full tiles' own step, so a cell's edge has the same
 *  vertices as a tile's (seams, walking). */
export const LIGHT_N = 51, LIGHT_STEP = 5;
/** Colour samples per side, COLOUR_STEP apart: the land's own, LAND_N of them, every other one (the far block's picture is 10 m a pixel), and between them so the roads' verges show. */
export const COLOUR_N = 51, COLOUR_STEP = 5;
const LAND_N = 26, LAND_STEP = 10;
/** The far blocks' land picture: metres a pixel. */
const PX = 10;

/** Land classes of the far blocks' picture (tools/scripts/mapimage.ts PALETTE). */
export const CLASS = { open: 0, residential: 1, industrial: 2, forest: 3, grass: 4, pitch: 5, cemetery: 6, farmland: 7, sand: 8, paved: 9, railway: 10, platform: 11, water: 12, casing: 13, path: 14, street: 15, main: 16, rail: 17, building: 18, edge: 19 } as const;

/** The ground's colour for each class: the tiles' own, so a lawn is as green on either side of a tile's edge. */
export const CLASS_COLOUR: string[] = [
    GROUND.base!, GROUND.residential!, GROUND.industrial!, GROUND.forest!, GROUND.grass!, GROUND.pitch!, GROUND.cemetery!, GROUND.farmland!, GROUND.sand!, GROUND.paved!,
    GROUND.railway!, GROUND.platform!, GROUND.water!, ROAD.drive!, ROAD.walk!, ROAD.drive!, ROAD.drive!, GROUND.railway!, GROUND.paved!, GROUND.paved!,
];

export type LightCell = {
    tx: number; ty: number;
    /** LIGHT_N × LIGHT_N heights, row j from the north edge (z = minZ + j·step), column i from the west */
    heights: Float32Array;
    /** COLOUR_N × COLOUR_N RGBA, a texel every COLOUR_STEP from the cell's corner, north row first */
    colour: Uint8Array;
    /** trees as [x, z, scale] (forest, the pipeline's 'f'; a scale below 0: a farm's yard tree) */
    trees: Float32Array;
    /** what grows between them (nature/undergrowthPlan.ts) */
    under: Growth[];
    /** where tall grass stands on its fields (nature/meadowPlan.ts) */
    meadow: MeadowMask | null;
    /** what grows in the lawns by its houses (nature/lawnPlan.ts), and where those are (town-kit's homeOf) */
    lawn: Float32Array; homes: number[];
    /** a unit normal at each vertex (as `heights`), from the ground round it, across the cell's edge too, so
     *  neighbouring cells are lit alike where they meet; made here so the main thread needn't */
    normals: Float32Array;
    /** LAKE_N × LAKE_N, one per far-block pixel (10 m), north row first: 1 where it is a lake (open water, not
     *  a stream), closed to the player until the lakes have their shores */
    lake: Uint8Array;
    /** LAKE_N × LAKE_N: the water's level over each lake pixel and the pixels round a lake (the water surface is
     *  drawn there; the bank hides it on land), NaN elsewhere */
    water: Float32Array;
    streams?: Streams;
    cut?: GroundGrid;
    /** per vertex (as `heights`): the shore band's (level × near, near), water/lake.ts setShore */
    shore: Float32Array;
    /** its roads laid on its ground (roads.ts), or null */
    roads: RoadMesh | null;
    /** the houses it draws (houses.ts, houseBuild.ts): one mesh and what is solid of them; set by the worker (lightJob.ts) */
    houses?: { mesh: Packed; solid: Trimesh } | null;
    /** the pastures whose middle lies in it (pastures.ts); set by the worker */
    pastures?: Pasture[];
};

/** A cell's corner: tile (tx, ty) covers x in [250·tx, 250·(tx+1)), z in (−250·(ty+1), −250·ty]. */
export const cellCorner = (tx: number, ty: number) => ({ x: tx * LIGHT, z: -(ty + 1) * LIGHT });

// ---------------------------------------------------------------- heights

/** Catmull-Rom weight of the four samples round u in 0..1. */
function cr(p0: number, p1: number, p2: number, p3: number, u: number): number {
    return p1 + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0)));
}

/** The far block's terrain at world (x, z): smooth between its 50 m samples (bicubic), clamped at its edge. */
export function blockHeight(b: MidBlock, x: number, z: number): number {
    const n = b.n, step = b.size / (n - 1), x0 = b.bx * b.size, z0 = -(b.by + 1) * b.size;
    const fx = Math.min(Math.max((x - x0) / step, 0), n - 1.0001), fz = Math.min(Math.max((z - z0) / step, 0), n - 1.0001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const at = (ii: number, jj: number) => b.heights[Math.min(n - 1, Math.max(0, jj)) * n + Math.min(n - 1, Math.max(0, ii))]!;
    const row = (jj: number) => cr(at(i - 1, jj), at(i, jj), at(i + 1, jj), at(i + 2, jj), u);
    return cr(row(j - 1), row(j), row(j + 1), row(j + 2), v);
}

/** Rail near a cell: segments [x0, y0, z0, x1, y1, z1] of the line's tracks (y = top of rail). */
export type RailSegs = Float32Array;

/** The nearest rail to (x, z) within `max` m: its distance and its top there, or null. */
export function nearestRail(rails: RailSegs, x: number, z: number, max = 40): { d: number; y: number } | null {
    let best: { d: number; y: number } | null = null;
    for (let k = 0; k + 5 < rails.length; k += 6) {
        const ax = rails[k]!, ay = rails[k + 1]!, az = rails[k + 2]!, bx = rails[k + 3]!, by = rails[k + 4]!, bz = rails[k + 5]!;
        const ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1;
        const u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2));
        const d = Math.hypot(x - ax - u * ex, z - az - u * ez);
        if (d <= max && (!best || d < best.d)) best = { d, y: ay + (by - ay) * u };
    }
    return best;
}

/** The ground at natural height `h`, graded to the nearest rail as the pipeline grades the tiles' (protocol
 *  railBridges.ts `bedGround`; without platforms and crossings: there are none between the towns), and open where
 *  something passes under the line. */
export function graded(rails: RailSegs, x: number, z: number, h: number): number {
    const n = nearestRail(rails, x, z);
    return underBridges(x, z, n ? bedGround(n.d, n.y, h) : h);
}

// ---------------------------------------------------------------- land

/** The class of the far block's land at world (x, z) (`classes`: its picture's indices, 500 × 500, north row first). */
export function classAt(b: MidBlock, classes: Uint8Array, x: number, z: number): number {
    const w = Math.round(b.size / PX), x0 = b.bx * b.size, z0 = -(b.by + 1) * b.size;
    const i = Math.min(w - 1, Math.max(0, Math.floor((x - x0) / PX))), j = Math.min(w - 1, Math.max(0, Math.floor((z - z0) / PX)));
    return classes[j * w + i]!;
}

const hex = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const RGB = CLASS_COLOUR.map(hex);

/** A steady hash of a point and a salt, 0..1 (the same on every device). */
export function hash01(x: number, z: number, salt: number): number {
    let h = Math.imul(Math.round(x * 10) | 0, 73856093) ^ Math.imul(Math.round(z * 10) | 0, 19349663) ^ Math.imul(salt, 83492791);
    h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

/** Within this of a rail (m) the land is railway land. */
const BED_LAND = 7;

/** Within this of a rail (m: a grid cell's diagonal) a vertex is at most BED_UNDER under its top, falling BED_FALL a
 *  metre beyond 2.2 m: under the ballast's crown (0.21 m under the top) by more than the rail climbs over a 10 m cell,
 *  so the ground's triangles never come up through the ballast. */
const BED_REACH = LIGHT_STEP * Math.SQRT2 + 0.1, BED_UNDER = 0.45, BED_FALL = 0.01;

/** How far round a vertex its colour is taken from (m): a border between two classes blends over twice this. */
const SOFT = 10;

/** A stream (3 m in OSM) is one or two of the far block's 10 m pixels wide: painted that wide as open water it
 *  reads as blue bands on dry land. Water with fewer than this many water pixels in the 5 × 5 round it is a
 *  stream, drawn as the damp green along it; lakes and ponds stay water. */
const LAKE_PX = 12;
const STREAM_RGB = hex('#4f6a3f'), BANK_RGB = hex('#393e30');
const NO_RAILS: RailSegs = new Float32Array(0);

/** The land's colour at (x, z): railway land along the line, as the tiles paint their track beds (the 10 m
 *  picture blurs it green between two tracks); a stream as its damp banks; else its class's. */
/** The waterline's colour: wet sand and stones. */
const SHORE_RGB = [0x86, 0x7a, 0x5e];
/** How much of it at `d` m from the shore (d < 0: in the water): all at the line, none 8 m up the bank or in deep water. */
export const shoreTint = (d: number) => (d >= 0 ? Math.max(0, 1 - d / 8) : Math.max(0, 1 + d / 6)) * 0.85;

/** Pixels round a cell that its shores are worked out from (the lakes beside it count too). */
export const LAKE_MARGIN = Math.ceil(BASIN_AT / PX) + 1;

/** A cell's lakes: its mask (LAKE_N², 1: lake), the water's level by its pixels and those round them (NaN: none),
 *  and `at(x, z)`: how far (x, z) is from the nearest shore (d < 0: in the water) and the level there, or null
 *  beyond BANK of any lake. Worked out over the cell and LAKE_MARGIN pixels round it, so cells agree. */
export function lakesOf(b: MidBlock | null, classes: Uint8Array | null, x0: number, z0: number, given?: Float32Array) {
    const M = LAKE_MARGIN, W = LAKE_N + 2 * M;
    const mask = new Uint8Array(W * W), level = new Float32Array(W * W).fill(NaN);
    let any = false;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
        const x = x0 + (i - M + 0.5) * PX, z = z0 + (j - M + 0.5) * PX;
        // each lake's one level (water/levels.ts) when the worker has worked it out; else this block's model
        const l = given ? given[j * W + i]! : b && classes && isLake(b, classes, x, z) ? blockHeight(b, x, z) : NaN;
        if (!Number.isNaN(l)) { mask[j * W + i] = 1; level[j * W + i] = l; any = true; }
    }
    const own = new Uint8Array(LAKE_N * LAKE_N), water = new Float32Array(LAKE_N * LAKE_N).fill(NaN);
    if (!any) return { mask: own, water, at: (_x: number, _z: number) => null as null | { d: number; level: number } };
    // the terrain model's level has noise of a few cm from pixel to pixel: each lake pixel takes the mean of the
    // lake round it (3 pixels), so the water lies flat and neighbouring cells, which see the same, agree
    const raw = level.slice();
    for (let j = 0; j < W && !given; j++) for (let i = 0; i < W; i++) {
        if (!mask[j * W + i]) continue;
        let sum = 0, n = 0;
        for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) {
            const ii = i + u, jj = j + v;
            if (ii < 0 || jj < 0 || ii >= W || jj >= W || !mask[jj * W + ii]) continue;
            sum += raw[jj * W + ii]!; n++;
        }
        level[j * W + i] = Math.round((sum / n) * 100) / 100;
    }
    const dist = shoreDistance(mask, W, W, PX);
    /** the level of the lake pixel nearest pixel (i, j), within 2 pixels (the lowest of the nearest: one answer) */
    const levelNear = (i: number, j: number) => {
        let best = NaN, bd = Infinity;
        for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) {
            const ii = i + u, jj = j + v;
            if (ii < 0 || jj < 0 || ii >= W || jj >= W || !mask[jj * W + ii]) continue;
            const d = u * u + v * v, l = level[jj * W + ii]!;
            if (d < bd || (d === bd && l < best)) { bd = d; best = l; }
        }
        return best;
    };
    for (let j = 0; j < LAKE_N; j++) for (let i = 0; i < LAKE_N; i++) {
        const k = (j + M) * W + i + M;
        own[j * LAKE_N + i] = mask[k]!;
        water[j * LAKE_N + i] = levelNear(i + M, j + M);
    }
    const at = (x: number, z: number) => {
        const fx = (x - x0) / PX + M - 0.5, fz = (z - z0) / PX + M - 0.5;
        const i = Math.min(W - 2, Math.max(0, Math.floor(fx))), j = Math.min(W - 2, Math.max(0, Math.floor(fz))), u = fx - i, v = fz - j;
        const d = (dist[j * W + i]! * (1 - u) + dist[j * W + i + 1]! * u) * (1 - v) + (dist[(j + 1) * W + i]! * (1 - u) + dist[(j + 1) * W + i + 1]! * u) * v;
        if (d >= WIDE) return null;
        const l = levelNear(Math.round(fx), Math.round(fz));
        return Number.isNaN(l) ? null : { d, level: l };
    };
    return { mask: own, water, at };
}

/** Is (x, z) in a lake (water with water round it; a stream isn't)? */
export function isLake(b: MidBlock, classes: Uint8Array, x: number, z: number): boolean {
    if (classAt(b, classes, x, z) !== CLASS.water) return false;
    let n = 0;
    for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if (classAt(b, classes, x + u * PX, z + v * PX) === CLASS.water) n++;
    return n >= LAKE_PX;
}

/** What the classes of open ground are called where its fields are painted (town-kit's open-ground.ts). */
const OPEN_CLASS: Partial<Record<number, OpenKind>> = { [CLASS.open]: 'base', [CLASS.grass]: 'grass', [CLASS.farmland]: 'farmland', [CLASS.forest]: 'forest' };

const ROADS = new Set<number>([CLASS.street, CLASS.main, CLASS.casing]), VERGE = hex('#78804a');
/** The grass along a road: the field's beside it, paler and drier. */
const vergeAt = (x: number, z: number) => openColour('base', x, z, true).map((v, i) => (v + VERGE[i]!) / 2);
function landRgb(b: MidBlock, classes: Uint8Array, rails: RailSegs, x: number, z: number, homes: Homes, mown: readonly [number, number][][], stream: number[]): number[] {
    if (nearestRail(rails, x, z, BED_LAND)) return RGB[CLASS.railway]!;
    const k = classAt(b, classes, x, z);
    // (a road is drawn on the ground: under it and beside it is its verge)
    if (ROADS.has(k) || k === CLASS.railway) return vergeAt(x, z);
    if (k === CLASS.water && !isLake(b, classes, x, z)) return stream;
    const open = OPEN_CLASS[k];
    return open && !mown.some((r) => inRing(r, x, z)) ? grassAt(open, x, z, homes) : RGB[k] ?? RGB[0]!;
}

/** Forest trees: a point every 7 m, jittered, where the land is forest, clear of water, roads and the rail (9 m). */
const TREE_GRID = 7, TREE_CLEAR = 9;
/** A tree whose scale is below nothing isn't one of the wood: down to this a young one at its edge (woodEdge.ts), below it a yard's. */
export const YOUNG = 0.7;
const OPEN_FOR_TREES = new Set<number>([CLASS.forest]);

// ---------------------------------------------------------------- the cell

/**
 * The light cell (tx, ty) from far block `b` (its land picture's indices `classes`), graded to the
 * rails near it. The same on every client: the far block, the line and the rules decide everything.
 */
/** The heights of a full tile along the edge it shares with a cell (LIGHT_N each, the tile's own vertices),
 *  by the cell's side: north (z = minZ), south, west (x = minX), east. */
export type Edges = { n?: Float32Array; s?: Float32Array; w?: Float32Array; e?: Float32Array };

/** The ground colours of the tiles beside a cell along their shared edges (COLOUR_N RGB each), by side. */
export type EdgeColours = { n?: Uint8Array; s?: Uint8Array; w?: Uint8Array; e?: Uint8Array };

/** Colour rows over which a cell's colours blend into a tile's at their shared edge (20 m). */
export const BLEND = 4;

/** `colour` (COLOUR_N², RGBA) blended into the tiles' at its sides: the edge texel is the tile's, the next
 *  ones go over to the cell's own by BLEND rows in. Pure. */
export function blendColours(colour: Uint8Array, edges: EdgeColours) {
    const n = COLOUR_N;
    const sides: [Uint8Array | undefined, (k: number, t: number) => number][] = [
        [edges.n, (k, t) => k * n + t], [edges.s, (k, t) => (n - 1 - k) * n + t],
        [edges.w, (k, t) => t * n + k], [edges.e, (k, t) => t * n + (n - 1 - k)],
    ];
    for (const [edge, at] of sides) {
        if (!edge) continue;
        for (let k = 0; k < BLEND; k++) {
            const w = 1 - k / BLEND;
            for (let t = 0; t < n; t++) {
                const o = at(k, t) * 4;
                for (let ch = 0; ch < 3; ch++) colour[o + ch] = Math.round(colour[o + ch]! * (1 - w) + edge[t * 3 + ch]! * w);
            }
        }
    }
}

/** How much of a road's verge each colour of the cell at (x0, z0) is, 0..1: all of it as far out as its grass goes, nothing FADE m on. */
const FADE = 3.5;
function vergesOf(lines: readonly { pts: [number, number][]; w: number; grass: number }[], x0: number, z0: number): Float32Array {
    const out = new Float32Array(COLOUR_N * COLOUR_N), at = (v: number, o: number) => (v - o) / COLOUR_STEP;
    for (const { pts, w, grass } of lines) for (let s = 0, far = w / 2 + grass + FADE; s + 1 < pts.length; s++) {
        const p = pts[s]!, q = pts[s + 1]!;
        for (let j = Math.max(0, Math.ceil(at(Math.min(p[1], q[1]) - far, z0))); j <= Math.min(COLOUR_N - 1, at(Math.max(p[1], q[1]) + far, z0)); j++) for (let i = Math.max(0, Math.ceil(at(Math.min(p[0], q[0]) - far, x0))); i <= Math.min(COLOUR_N - 1, at(Math.max(p[0], q[0]) + far, x0)); i++) {
            const k = Math.min(1, (far - segDist(x0 + i * COLOUR_STEP, z0 + j * COLOUR_STEP, p, q)) / FADE), o = j * COLOUR_N + i;
            if (k > out[o]!) out[o] = k;
        }
    }
    return out;
}

/** Rows over which a cell eases from a tile's edge into its own ground (m: STITCH × LIGHT_STEP). */
export const STITCH = 4;

/** `heights` (LIGHT_N²) made to meet the full tiles at its sides: the edge row is the tile's own, and the
 *  difference fades out over STITCH rows (smoothly), so there is no step where the two meet. Pure. */
export function stitchEdges(heights: Float32Array, edges: Edges) {
    const n = LIGHT_N;
    // the vertex (i, j) of the k-th row in from a side, and its index along that side
    const sides: [Float32Array | undefined, (k: number, t: number) => number][] = [
        [edges.n, (k, t) => k * n + t], [edges.s, (k, t) => (n - 1 - k) * n + t],
        [edges.w, (k, t) => t * n + k], [edges.e, (k, t) => t * n + (n - 1 - k)],
    ];
    for (const [edge, at] of sides) {
        if (!edge) continue;
        const d = new Float32Array(n);
        for (let t = 0; t < n; t++) d[t] = edge[t]! - heights[at(0, t)]!;
        for (let k = 0; k <= STITCH; k++) {
            const u = k / STITCH, w = k === 0 ? 1 : 1 - u * u * (3 - 2 * u);
            for (let t = 0; t < n; t++) heights[at(k, t)] = k === 0 ? edge[t]! : heights[at(k, t)]! + d[t]! * w;
        }
    }
}

/** A full tile's ground grid, as its tile.gen.json has it (terrain[0]). */
type Grid = { n: number; heights: ArrayLike<number> };

/** The edges cell (tx, ty) shares with full tiles whose ground `grid(id)` gives (undefined: none, or not loaded).
 *  Tile (tx, ty + 1) lies north (its last row), (tx, ty − 1) south (its first), (tx − 1, ty) west (its last
 *  column), (tx + 1, ty) east (its first). Pure. */
export function tileEdges(tx: number, ty: number, grid: (tx: number, ty: number) => Grid | undefined): Edges {
    const out: Edges = {}, n = LIGHT_N;
    const take = (g: Grid | undefined, at: (t: number) => number) => {
        if (!g || g.n !== n) return undefined;
        const e = new Float32Array(n);
        for (let t = 0; t < n; t++) e[t] = g.heights[at(t)]!;
        return e;
    };
    out.n = take(grid(tx, ty + 1), (t) => (n - 1) * n + t);
    out.s = take(grid(tx, ty - 1), (t) => t);
    out.w = take(grid(tx - 1, ty), (t) => t * n + (n - 1));
    out.e = take(grid(tx + 1, ty), (t) => t * n);
    for (const k of ['n', 's', 'w', 'e'] as const) if (!out[k]) delete out[k];
    return out;
}

/** Which sides of a cell are stitched to tiles: 'nswe' order, e.g. 'n-w-'. */
export const edgeKey = (e: Edges) => `${e.n ? 'n' : '-'}${e.s ? 's' : '-'}${e.w ? 'w' : '-'}${e.e ? 'e' : '-'}`;

export type BrookBlocks = Map<string, { b: MidBlock; classes: Uint8Array }>;

/** The same halo as the lake levels. Never extend the last pixel across a block boundary. */
export function brookMap(b: MidBlock, classes: Uint8Array, blocks?: BrookBlocks) {
    const here = { b, classes };
    const at = (x: number, z: number) => {
        const bx = Math.floor(x / b.size), by = Math.floor(-z / b.size);
        return bx === b.bx && by === b.by ? here : blocks?.get(`${bx}_${by}`);
    };
    return {
        wooded(x: number, z: number) {
            const m = at(x, z);
            return !!m && classAt(m.b, m.classes, x, z) === CLASS.forest;
        },
        wet(x: number, z: number) {
            const m = at(x, z);
            return !!m && classAt(m.b, m.classes, x, z) === CLASS.water && !isLake(m.b, m.classes, x, z);
        },
        height: (x: number, z: number) => blockHeight(at(x, z)?.b ?? b, x, z),
    };
}

/** `lakeWindow`: the level of each lake pixel of the cell and LAKE_MARGIN round it (NaN: not a lake), one level
 *  per lake (water/levels.ts); without it each lake pixel's own model, smoothed (tests). `listed`: the level crossings
 *  whose crosses and signals are drawn elsewhere (town/crossings.json). */
export function lightCell(b: MidBlock, classes: Uint8Array, tx: number, ty: number, rails: RailSegs, edges: Edges = {}, colours: EdgeColours = {}, lakeWindow?: Float32Array, farRoads: FarRoad[] = [], sites: Site[] = [], houses: FarHouse[] = [], listed: readonly { x: number; z: number }[] = [], places: readonly Place[] = [], stones: readonly Cairn[] = [], blocks?: BrookBlocks | null, pastures: readonly Pasture[] = [], winter = false): LightCell {
    const c = cellCorner(tx, ty);
    // the sites reaching into it (sites.ts): their pads' levels, from the land as it is, the same in every cell
    const levels = sites.flatMap((s) => s.pads.map((p) => padLevel(p, (x, z) => graded(rails, x, z, blockHeight(b, x, z)))));
    const site = (x: number, z: number, h: number) => (sites.length ? padded(sites, levels, x, z, h) : h);
    const lakes = lakesOf(b, classes, c.x, c.z, lakeWindow);
    // the banks up to the bridges over the line (banks.ts): the ground raised to them, but never within RAIL_ROOM of a rail
    const { banks, overpasses } = banksNear(farRoads, c.x, c.z, LIGHT, LIGHT_STEP * 2);
    // the level crossings near it (crossings.ts): the ground raised to the rails where a road goes over the track
    const crossings = levelCrossings(farRoads, rails, (x, z) => blockHeight(b, x, z), BANK, c.x, c.z, LIGHT);
    const heights = new Float32Array(LIGHT_N * LIGHT_N), shore = new Float32Array(LIGHT_N * LIGHT_N * 2);
    for (let j = 0; j < LIGHT_N; j++) for (let i = 0; i < LIGHT_N; i++) {
        const x = c.x + i * LIGHT_STEP, z = c.z + j * LIGHT_STEP;
        let h = graded(rails, x, z, blockHeight(b, x, z));
        // by a lake: the bank eased down to the water, the bottom under it (world/water/lake.ts)
        const sh = lakes.at(x, z);
        if (sh) h = shoreGround(sh.d, h, sh.level);
        setShore(shore, j * LIGHT_N + i, sh);
        h = site(x, z, banked(banks, rails, x, z, h));
        // a vertex a grid diagonal from the rail is in a triangle that may cross it: at most the bed there,
        // so that no part of the drawn ground comes up over the rail (in a cutting the bed is that wide)
        const r = nearestRail(rails, x, z, BED_REACH);
        if (r) h = Math.min(h, r.y - BED_UNDER - BED_FALL * Math.max(0, r.d - 2.2));
        if (crossings.length) h = crossingGround(crossings, x, z, h);
        heights[j * LIGHT_N + i] = h;
    }
    stitchEdges(heights, edges);
    // the colour at every vertex (a texel each, so neighbouring cells meet in the same colours), soft:
    // the land round it within SOFT metres, weighted to the middle, so a border between two classes is a blend
    const colour = new Uint8Array(COLOUR_N * COLOUR_N * 4), land = new Float32Array(LAND_N * LAND_N * 3), homes = houses.flatMap(({ o: [x, z, , len, wid] }) => homeOf({ obb: { cx: x / 10, cz: z / 10, len: len / 10, wid: wid / 10 } })), box = { minX: c.x - SOFT, maxX: c.x + LIGHT + SOFT, minZ: c.z - SOFT, maxZ: c.z + LIGHT + SOFT }, mown = mownBeyond(box);
    homes.push(...fairwaysNear(box));
    for (let j = 0; j < LAND_N; j++) for (let i = 0; i < LAND_N; i++) {
        const x = c.x + i * LAND_STEP, z = c.z + j * LAND_STEP;
        let r = 0, g = 0, bl = 0, w = 0;
        const line = nearestRail(rails, x, z, BED_LAND + SOFT * Math.SQRT2) ? rails : NO_RAILS;
        for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) {
            const wk = (3 - Math.abs(u)) * (3 - Math.abs(v)), rgb = landRgb(b, classes, line, x + u * SOFT / 2, z + v * SOFT / 2, homes, mown, blocks === null ? STREAM_RGB : BANK_RGB);
            r += rgb[0]! * wk; g += rgb[1]! * wk; bl += rgb[2]! * wk; w += wk;
        }
        land.set([r / w, g / w, bl / w], (j * LAND_N + i) * 3);
    }
    const near = roadsNear(farRoads, c.x, c.z, rails, (x, z) => blockHeight(b, x, z)), verge = vergesOf(near.lines, c.x, c.z);
    // (under a power line and along the main line a wood is kept down: as green as a verge, and no tree stands there)
    const strips = openedNear({ minX: c.x, maxX: c.x + LIGHT, minZ: c.z, maxZ: c.z + LIGHT }, 4), opened = vergesOf(strips.map((p) => ({ pts: p.pts, w: 2 * (p.r - FADE), grass: 0 })), c.x, c.z);
    for (let j = 0; j < COLOUR_N; j++) for (let i = 0; i < COLOUR_N; i++) {
        const o = (j * COLOUR_N + i) * 4, under = opened[j * COLOUR_N + i]!, k = under > verge[j * COLOUR_N + i]! && classAt(b, classes, c.x + i * COLOUR_STEP, c.z + j * COLOUR_STEP) === CLASS.forest ? under : verge[j * COLOUR_N + i]!, a = (Math.floor(j / 2) * LAND_N + Math.floor(i / 2)) * 3, right = i % 2 ? 3 : 0, down = j % 2 ? LAND_N * 3 : 0;
        const v = k ? vergeAt(c.x + i * COLOUR_STEP, c.z + j * COLOUR_STEP) : null;
        for (let ch = 0; ch < 3; ch++) { const own = (land[a + ch]! + land[a + right + ch]! + land[a + down + ch]! + land[a + right + down + ch]!) / 4; colour[o + ch] = Math.round(v ? own + (v[ch]! - own) * k : own); }
        colour[o + 3] = 255;
    }
    // the waterline: a strip of wet sand and stones by a lake's shore, in the ground's colour (no triangles)
    for (let j = 0; j < COLOUR_N; j++) for (let i = 0; i < COLOUR_N; i++) {
        const sh = lakes.at(c.x + i * COLOUR_STEP, c.z + j * COLOUR_STEP);
        if (!sh) continue;
        const w = shoreTint(sh.d), o = (j * COLOUR_N + i) * 4;
        for (let ch = 0; ch < 3; ch++) colour[o + ch] = Math.round(colour[o + ch]! * (1 - w) + SHORE_RGB[ch]! * w);
    }
    blendColours(colour, colours);
    // its roads (roads.ts): those that touch it, with a gap where one meets the line on a bank or in a cutting (it
    // goes under or over the line on a bridge there) or is a bridge itself; level crossings go over the bed
    // A null halo keeps narrow water as damp meadow on the lightest profile.
    const map = blocks === null ? undefined : brookMap(b, classes, blocks);
    const trees: number[] = [], rings = new Map<FarHouse, [number, number][]>();
    const inWood = (x: number, z: number) => OPEN_FOR_TREES.has(classAt(b, classes, x, z)) && clearOf(x, z);
    const clearOf = (x: number, z: number) => !nearestRail(rails, x, z, TREE_CLEAR) && !onRoad(near.lines, x, z, true)
        && !(bankAt(banks, x, z) > blockHeight(b, x, z) - 0.5) && !(sites.length && cleared(sites, x, z)) && !(houses.length && onHouse(houses, rings, x, z)) && !(places.length && onPlace(places, x, z, 2.5)) && !(strips.length && inClearing([x, z], strips)) && !inClearing([x, z], GLADE);
    for (let z = c.z + TREE_GRID / 2; z < c.z + LIGHT; z += TREE_GRID) for (let x = c.x + TREE_GRID / 2; x < c.x + LIGHT; x += TREE_GRID) {
        const keep = (v: number, lo: number) => Math.min(lo + LIGHT - 0.01, Math.max(lo, v));
        const px = keep(x + (hash01(x, z, 1) - 0.5) * TREE_GRID * 0.8, c.x), pz = keep(z + (hash01(x, z, 2) - 0.5) * TREE_GRID * 0.8, c.z);
        if (inWood(px, pz)) trees.push(px, pz, 0.7 + 0.6 * hash01(px, pz, 3));
    }
    const under = undergrowthOf(Array.from({ length: trees.length / 3 }, (_, k) => [trees[k * 3]!, trees[k * 3 + 1]!] as const), { minX: c.x, maxX: c.x + LIGHT, minZ: c.z, maxZ: c.z + LIGHT }).filter((g) => inWood(g.x, g.z)
        // Blueberry clumps and off-centre fern fronds reach 1.5 m from their root.
        && (!map || !map.wet(g.x - 2, g.z) && !map.wet(g.x + 2, g.z) && !map.wet(g.x, g.z - 2) && !map.wet(g.x, g.z + 2)));
    // young trees and bushes where the wood meets a field, and by the heaps of stones out in it
    const open = (x: number, z: number) => { const k = classAt(b, classes, x, z); return k === CLASS.open || k === CLASS.grass || k === CLASS.farmland; };
    const edge = woodEdge(c.x, c.z, LIGHT, (x, z) => classAt(b, classes, x, z) === CLASS.forest, (x, z) => open(x, z) && clearOf(x, z) && !lakes.at(x, z) && !mown.some((r) => inRing(r, x, z)) && openShare(x, z, homes) > 0.9 && !stones.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 2));
    for (const [x, z, s] of [...edge, ...stones.flatMap(byCairn)]) trees.push(x, z, -s);
    // (a yard tree, a broad-leaved one: a scale below -YOUNG)
    for (const { tree } of places) if (tree && tree[0] >= c.x && tree[0] < c.x + LIGHT && tree[1] >= c.z && tree[1] < c.z + LIGHT) trees.push(tree[0], tree[1], -tree[2]);
    // tall grass on its fields, by the same rule as a tile's (tileColour.ts meadowOf)
    const field = (x: number, z: number) => {
        // (grazed short in a pasture, but for a tussock here and there and along its fence)
        if (pastures.some((p) => inPasture(p, x, z, -1.6)) && hash01(x, z, 31) > 0.09) return null;
        const open = OPEN_CLASS[classAt(b, classes, x, z)];
        return open && openShare(x, z, homes) > 0.9 && !mown.some((r) => inRing(r, x, z)) && !nearestRail(rails, x, z, 3 + MEADOW_OFF) && !(bankAt(banks, x, z) > blockHeight(b, x, z) - 0.5) && !(sites.length && cleared(sites, x, z)) && !(places.length && onPlace(places, x, z, MEADOW_OFF)) ? open : null;
    };
    // what grows in the lawns by its houses, by the same rule as a town's (nature/lawnPlan.ts), as far from what is built and laid as a tree
    const onLawn = (x: number, z: number) => x > c.x && x < c.x + LIGHT && z > c.z && z < c.z + LIGHT && openShare(x, z, homes) <= LAWN_ENDS && open(x, z) && clearOf(x, z) && !lakes.at(x, z);
    const lawn = homes.length ? lawnPatches(c.x, c.z, LIGHT, onLawn) : new Float32Array(0);
    // the normals: from the heights either side, one step beyond the edge taken as the vertex there would be
    const at = (i: number, j: number) => {
        if (i >= 0 && i < LIGHT_N && j >= 0 && j < LIGHT_N) return heights[j * LIGHT_N + i]!;
        const x = c.x + i * LIGHT_STEP, z = c.z + j * LIGHT_STEP, r = nearestRail(rails, x, z, BED_REACH);
        const h = site(x, z, banked(banks, rails, x, z, graded(rails, x, z, blockHeight(b, x, z))));
        const g = r ? Math.min(h, r.y - BED_UNDER - BED_FALL * Math.max(0, r.d - 2.2)) : h;
        return crossings.length ? crossingGround(crossings, x, z, g) : g;
    };
    const normals = new Float32Array(LIGHT_N * LIGHT_N * 3);
    for (let j = 0; j < LIGHT_N; j++) for (let i = 0; i < LIGHT_N; i++) {
        const nx = (at(i - 1, j) - at(i + 1, j)) / (2 * LIGHT_STEP), nz = (at(i, j - 1) - at(i, j + 1)) / (2 * LIGHT_STEP), l = Math.hypot(nx, 1, nz);
        const o = (j * LIGHT_N + i) * 3;
        normals[o] = nx / l; normals[o + 1] = 1 / l; normals[o + 2] = nz / l;
    }
    const channels = map && streams({ origin: [c.x, c.z], n: LIGHT_N, step: LIGHT_STEP, heights }, PX, (x, z) =>
        map.wet(x, z) &&
        !(edges.n && z < c.z || edges.s && z > c.z + LIGHT || edges.w && x < c.x || edges.e && x > c.x + LIGHT) &&
        !nearestRail(rails, x, z, BED_REACH) && !onRoad(near.lines, x, z) && !cleared(sites, x, z), map.height, near.lines, under, map.wooded);
    const margins = near.lines.map((r) => ({ pts: r.pts, off: r.w / 2 + MEADOW_OFF }));
    if (channels) for (const pts of channels.cuts) margins.push({ pts, off: MEADOW_OFF });
    const meadow = meadowMask(c.x, c.z, field, margins, [...houses.map(({ o: [x, z, , len, wid] }) => [x / 10, z / 10, Math.hypot(len, wid) / 20 + MEADOW_OFF] as const), ...stones.map((s) => [s.x, s.z, s.r + 1] as const)]);
    const cut = channels && groundGrid(c, { heights, normals, shore }, LIGHT_N, LIGHT_STEP, COLOUR_STEP, COLOUR_N, channels);
    return { tx, ty, heights, colour, under, meadow, lawn, homes, cut, streams: channels?.water, trees: new Float32Array(trees), normals, lake: lakes.mask, water: lakes.water, shore,
        roads: near.parts.length || overpasses.length || banks.length || places.length || channels?.details.count ? roadMesh({ x0: c.x, z0: c.z, step: LIGHT_STEP, n: LIGHT_N, heights }, near.parts,
            // a deck is drawn by the cell its middle is in, with what holds it up standing on the ground there
            overpasses.filter((o) => { const m = mid(o.pts); return m[0] >= c.x && m[0] < c.x + LIGHT && m[1] >= c.z && m[1] < c.z + LIGHT; }),
            rails, (x, z) => banked(banks, rails, x, z, graded(rails, x, z, blockHeight(b, x, z))),
            // the stone laid on the bank's front under each end of a deck
            overpasses.filter((o) => o.r.b === 'over').flatMap((o) => conesOf(o, rails, (x, z) => graded(rails, x, z, blockHeight(b, x, z)))),
            crossings, listed, places, countrySigns(farRoads), channels?.details, winter) : null };
}

/** Ground height `h` at (x, z) with the banks over it, but not within RAIL_ROOM of a rail (a bank's front ends before:
 *  where it would come nearer, it is steep there, and laid with stone, coneOf). */
export const RAIL_ROOM = 3;
function banked(banks: Bank[], rails: RailSegs, x: number, z: number, h: number): number {
    if (!banks.length) return h;
    const k = bankAt(banks, x, z);
    return k > -Infinity && !nearestRail(rails, x, z, RAIL_ROOM) ? withBank(h, k) : h;
}
/** The stone pitching under a deck's two ends (a polygon each, on the bank's front): from the end towards the rails as
 *  far as the front reaches, but no nearer a rail than CONE_ROOM m, as wide as the deck and a metre more each side. */
export const CONE_ROOM = 2;
export function conesOf(o: Overpass, rails: RailSegs, ground: (x: number, z: number) => number): [number, number][][] {
    const out: [number, number][][] = [], p = o.pts;
    if (p.length < 2) return out;
    for (const [e, f] of [[p[0]!, p[1]!], [p[p.length - 1]!, p[p.length - 2]!]] as const) {
        const l = Math.hypot(f[0] - e[0], f[1] - e[1]) || 1, ux = (f[0] - e[0]) / l, uz = (f[1] - e[1]) / l, nx = -uz, nz = ux;
        const hw = o.r.w / 2 + 1.45, H = o.y - ground(e[0], e[1]);
        let reach = FRONT + SIDE * Math.max(0, H);
        const clear = (d: number) => [-hw, 0, hw].every((u) => !nearestRail(rails, e[0] + ux * d + nx * u, e[1] + uz * d + nz * u, CONE_ROOM));
        while (reach > 1 && !clear(reach)) reach -= 0.5;
        if (reach <= 1) continue;
        out.push([[e[0] + nx * hw, e[1] + nz * hw], [e[0] + ux * reach + nx * hw, e[1] + uz * reach + nz * hw], [e[0] + ux * reach - nx * hw, e[1] + uz * reach - nz * hw], [e[0] - nx * hw, e[1] - nz * hw]]);
    }
    return out;
}

/** The middle of a line (half way along). */
export function mid(pts: [number, number][]): [number, number] {
    let L = 0;
    for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    for (let i = 1, s = 0; i < pts.length; i++) {
        const l = Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
        if (s + l >= L / 2) { const t = (L / 2 - s) / (l || 1); return [pts[i - 1]![0] + (pts[i]![0] - pts[i - 1]![0]) * t, pts[i - 1]![1] + (pts[i]![1] - pts[i - 1]![1]) * t]; }
        s += l;
    }
    return pts[0]!;
}

/** The ground of a cell at world (x, z), as its mesh has it (the same triangle split as the tiles' terrain). */
export function cellHeight(cell: LightCell, x: number, z: number): number {
    const c = cellCorner(cell.tx, cell.ty);
    return gridHeight(cell.heights, LIGHT_N, LIGHT_STEP, c.x, c.z, x, z);
}

/** The rails of `data` within `margin` m of cell (tx, ty), as segments for `graded`. */
export function railsNear(edges: { pts: [number, number, number][] }[], tx: number, ty: number, margin = 60): RailSegs {
    const c = cellCorner(tx, ty), minX = c.x - margin, maxX = c.x + LIGHT + margin, minZ = c.z - margin, maxZ = c.z + LIGHT + margin;
    const out: number[] = [];
    for (const e of edges) for (let k = 0; k + 1 < e.pts.length; k++) {
        const a = e.pts[k]!, b = e.pts[k + 1]!;
        if (Math.max(a[0], b[0]) < minX || Math.min(a[0], b[0]) > maxX || Math.max(a[2], b[2]) < minZ || Math.min(a[2], b[2]) > maxZ) continue;
        out.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    }
    return new Float32Array(out);
}

/** A palette PNG as the pipeline writes them (8 bit, every row filtered "none") -> its indices, north
 *  row first. `inflate` undoes zlib (the worker's DecompressionStream, Node's zlib in the tests). */
export async function pngIndices(png: Uint8Array, inflate: (z: Uint8Array) => Promise<Uint8Array> | Uint8Array): Promise<{ w: number; h: number; px: Uint8Array }> {
    const v = new DataView(png.buffer, png.byteOffset, png.byteLength);
    let o = 8, w = 0, h = 0, size = 0;
    const idat: Uint8Array[] = [];
    while (o + 8 <= png.length) {
        const len = v.getUint32(o), type = String.fromCharCode(png[o + 4]!, png[o + 5]!, png[o + 6]!, png[o + 7]!);
        if (type === 'IHDR') { w = v.getUint32(o + 8); h = v.getUint32(o + 12); }
        else if (type === 'IDAT') { idat.push(png.subarray(o + 8, o + 8 + len)); size += len; }
        o += 12 + len;
    }
    const z = new Uint8Array(size);
    let at = 0;
    for (const d of idat) { z.set(d, at); at += d.length; }
    const raw = await inflate(z), px = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
        if (raw[y * (w + 1)] !== 0) throw new Error('a filtered PNG row: not one of the pipeline\'s');
        px.set(raw.subarray(y * (w + 1) + 1, y * (w + 1) + 1 + w), y * w);
    }
    return { w, h, px };
}

/** How far along a road a gap is left either side of where it meets the line on a bank or in a cutting (m). */
export const CROSS_GAP = 14;
/** Where the line stands this much over or under the natural ground, a road meeting it goes under or over it. */
export const BANK = 2;

/** The roads of a far block that touch the cell at (x0, z0), as lines to lay (roads.ts roadMesh) and to keep trees
 *  off. A bridge is laid only where its file says its road lies on the ground (`b` 'ground'); where a road meets the line and the line stands BANK m over or under the ground there
 *  (`natural`), a gap of CROSS_GAP m either side, unless the line is on a bridge of its own there
 *  (protocol railBridges.ts): then the road goes on under it. */
export function roadsNear(roads: FarRoad[], x0: number, z0: number, rails: RailSegs, natural: (x: number, z: number) => number) {
    const parts: ({ r: FarRoad } & Laid)[] = [], lines: { pts: [number, number][]; w: number; trees: number; grass: number }[] = [];
    const M = 15;
    for (const r of roads) {
        const pts = pointsOf(r);
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const [x, z] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
        if (maxX < x0 - M || minX > x0 + LIGHT + M || maxZ < z0 - M || minZ > z0 + LIGHT + M) continue;
        lines.push({ pts, w: r.w, ...vergeOf(r) });
        // a bridge: where the ground drawn is as high as its road anyway, the road lies on it, as anywhere else;
        // otherwise it keeps its gap (a deck, or ramps over the line, are for later). Judged once, by the pipeline
        // (far-bridges.ts, with bridgeOf), so every cell lays its own part of it alike.
        if (r.b && r.b !== 'ground') continue;
        const gaps: [number, number][] = [];
        let s = 0;
        for (let i = 0; i + 1 < pts.length; i++) {
            const a = pts[i]!, q = pts[i + 1]!, l = Math.hypot(q[0] - a[0], q[1] - a[1]);
            for (let k = 0; k + 5 < rails.length; k += 6) {
                const cx = rails[k]!, cy = rails[k + 1]!, cz = rails[k + 2]!, dx = rails[k + 3]!, dy = rails[k + 4]!, dz = rails[k + 5]!;
                const den = (q[0] - a[0]) * (dz - cz) - (q[1] - a[1]) * (dx - cx);
                if (Math.abs(den) < 1e-9) continue;
                const u = ((cx - a[0]) * (dz - cz) - (cz - a[1]) * (dx - cx)) / den, v = ((cx - a[0]) * (q[1] - a[1]) - (cz - a[1]) * (q[0] - a[0])) / den;
                if (u < 0 || u > 1 || v < 0 || v > 1) continue;
                const x = a[0] + (q[0] - a[0]) * u, z = a[1] + (q[1] - a[1]) * u, top = cy + (dy - cy) * v;
                if (Math.abs(top - natural(x, z)) > BANK && !inOpening(x, z)) gaps.push([s + l * u - CROSS_GAP, s + l * u + CROSS_GAP]);
            }
            s += l;
        }
        for (const part of withoutGaps(pts, gaps)) parts.push({ r, ...withEnds(roads, r, pts, part) });
    }
    return { parts, lines };
}

/** The longest bridge that could have a deck (m); its ends may differ in height by at most DECK_RISE m, or DECK_SLOPE of its length. */
export const DECK_LONGEST = 150, DECK_RISE = 1.5, DECK_SLOPE = 0.06;
/** At least this between a deck's underside (DECK_SLAB under its road) and the rails' top under it (m): trains and their wires pass under. */
export const DECK_CLEAR = 6.5, DECK_SLAB = 0.8;
/** A bridge needs a deck where the ground drawn dips this far under its road (m); over a shallower dip the road lies on
 *  the ground as anywhere else. */
export const DECK_DIP = 2;

/** What road bridge `r` (its line `pts`) is on the light ground: 'on the ground' (the ground drawn under it is as high as
 *  the line between its ends' heights, `ground`, give or take DECK_DIP m: its road is laid like any other), or why it
 *  keeps its gap: it passes 'low over the line' (less than DECK_CLEAR m under a slab at its ends' heights: it needs
 *  ramps), it is 'long', a 'ramp' (its ends differ in the terrain model, `natural`), or a 'dip' (a stream's or a
 *  lake's: it needs a deck). */
export function bridgeOf(pts: [number, number][], rails: RailSegs, natural: (x: number, z: number) => number, ground: (x: number, z: number) => number):
    'on the ground' | 'low over the line' | 'long' | 'ramp' | 'dip' {
    let L = 0;
    for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    const a = pts[0]!, b = pts[pts.length - 1]!, ha = ground(a[0], a[1]), hb = ground(b[0], b[1]);
    const along = (s: number) => ha + (hb - ha) * (s / (L || 1));
    // over the line: a slab's underside over every rail it crosses
    let s = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
        const p = pts[i]!, q = pts[i + 1]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        for (let k = 0; k + 5 < rails.length; k += 6) {
            const cx = rails[k]!, cy = rails[k + 1]!, cz = rails[k + 2]!, dx = rails[k + 3]!, dy = rails[k + 4]!, dz = rails[k + 5]!;
            const den = (q[0] - p[0]) * (dz - cz) - (q[1] - p[1]) * (dx - cx);
            if (Math.abs(den) < 1e-9) continue;
            const u = ((cx - p[0]) * (dz - cz) - (cz - p[1]) * (dx - cx)) / den, v = ((cx - p[0]) * (q[1] - p[1]) - (cz - p[1]) * (q[0] - p[0])) / den;
            if (u < 0 || u > 1 || v < 0 || v > 1) continue;
            if (along(s + l * u) - DECK_SLAB - (cy + (dy - cy) * v) < DECK_CLEAR) return 'low over the line';
        }
        s += l;
    }
    // the ground drawn under it as high as the line between its ends (the terrain model doesn't see a stream's dip,
    // and the light ground paints rivers, it doesn't cut them): the road lies on the ground there, as anywhere else
    // (and where the ground stands above that line anywhere, a deck would be buried there: on the ground too)
    let dips = false, above = false;
    s = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
        const p = pts[i]!, q = pts[i + 1]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        for (let t = 0; t <= l; t += 2) {
            const x = p[0] + ((q[0] - p[0]) * t) / (l || 1), z = p[1] + ((q[1] - p[1]) * t) / (l || 1), g = ground(x, z), y = along(s + t);
            if (g < y - DECK_DIP) dips = true;
            if (g > y + 0.05) above = true;
        }
        s += l;
    }
    if (!dips || above) return 'on the ground';
    if (L > DECK_LONGEST) return 'long';
    if (Math.abs(natural(a[0], a[1]) - natural(b[0], b[1])) > Math.max(DECK_RISE, DECK_SLOPE * L)) return 'ramp';
    return 'dip';
}

/** The ground drawn at (x, z) on the light ground (its 5 m grid's triangles, as sampleGrid): what a bridge is measured
 *  against (bridgeOf); with the cell's `lakes`, their bottoms and banks. (Without the tiles' stitched edges.) */
export function groundAt(b: MidBlock, rails: RailSegs, x: number, z: number, lakes?: { at(x: number, z: number): { d: number; level: number } | null }, banks: Bank[] = []): number {
    const V = (i: number, j: number) => {
        const px = i * LIGHT_STEP, pz = j * LIGHT_STEP;
        let h = graded(rails, px, pz, blockHeight(b, px, pz));
        const sh = lakes?.at(px, pz);
        if (sh) h = shoreGround(sh.d, h, sh.level);
        h = banked(banks, rails, px, pz, h);
        const r = nearestRail(rails, px, pz, BED_REACH);
        if (r) h = Math.min(h, r.y - BED_UNDER - BED_FALL * Math.max(0, r.d - 2.2));
        return h;
    };
    const i = Math.floor(x / LIGHT_STEP), j = Math.floor(z / LIGHT_STEP), u = x / LIGHT_STEP - i, v = z / LIGHT_STEP - j;
    return onSplit(V(i, j), V(i + 1, j), V(i, j + 1), V(i + 1, j + 1), u, v);
}

/** What a house in cell (tx, ty) may not stand on, and the ground it stands on (houses.ts, houseBuild.ts): the same
 *  ground, roads, rails, banks, lakes and sites as lightCell's, for the same arguments. */
export function keepOf(b: MidBlock, classes: Uint8Array, tx: number, ty: number, rails: RailSegs, lakeWindow?: Float32Array, farRoads: FarRoad[] = [], sites: Site[] = []): Keep {
    const c = cellCorner(tx, ty);
    const lakes = lakesOf(b, classes, c.x, c.z, lakeWindow);
    const { banks } = banksNear(farRoads, c.x, c.z, LIGHT, LIGHT_STEP * 2);
    const levels = sites.flatMap((s) => s.pads.map((p) => padLevel(p, (x, z) => graded(rails, x, z, blockHeight(b, x, z)))));
    const near = roadsNear(farRoads, c.x, c.z, rails, (x, z) => blockHeight(b, x, z));
    return {
        ground: (x, z) => { const h = banked(banks, rails, x, z, graded(rails, x, z, blockHeight(b, x, z))); return sites.length ? padded(sites, levels, x, z, h) : h; },
        road: (x, z) => onRoad(near.lines, x, z),
        rail: (x, z) => !!nearestRail(rails, x, z, HOUSE_FROM_RAIL),
        bank: (x, z) => bankAt(banks, x, z) > blockHeight(b, x, z) - 0.5,
        lake: (x, z) => { const sh = lakes.at(x, z); return (!!sh && sh.d < 1) || isLake(b, classes, x, z); },
        sites,
    };
}
/** How near a rail no house stands (m): the bed and its ditches. */
export const HOUSE_FROM_RAIL = BED_LAND + 1;

