// The lakes' levels, from the committed far blocks (town/far/*.bin; no raw data needed): each block's lakes
// labelled as the client labels them (apps/client/src/world/water/blockLakes.ts), joined across the blocks'
// edges, and each lake's level the median of the terrain model over it, to the centimetre. Writes
// town/lakes.gen.json: for each block, its lakes by name and their level. Deterministic.
//
//   pnpm build-lakes          (prints each lake's size and the spread of the model over it, and where a
//                              track or a street would lie under a lake's water)
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { decodeMid, type MidBlock } from '../../../apps/client/src/world/mid/format.ts';
import { blockHeight, isLake, pngIndices } from '../../../apps/client/src/world/light/lightWork.ts';
import { RAIL_BRIDGES } from '../../../packages/protocol/src/railBridges.ts';
import { blockLakes } from '../../../apps/client/src/world/water/blockLakes.ts';
import { inRing } from '../../../packages/protocol/src/ring.ts';

export const LAKE_PX = 10, LAKE_BLOCK = 5000, LAKE_PER = LAKE_BLOCK / LAKE_PX;
/** How deep inside a lake (pixels) its level is taken: the far blocks' heights are 50 m samples, so a lake's own
 *  level shows only where no land sample is within reach of the interpolation. A lake with fewer than INNER_MIN
 *  such pixels has no clear level and is left as it is (no water drawn, its ground untouched). */
const INNER = 10, INNER_MIN = 4;
/** A lake whose interior's model spreads more than this (m, 5 to 95 per cent) isn't one level: left out. */
export const SPREAD = 0.5;

type Block = { bx: number; by: number; b: MidBlock; lake: Int32Array };

/** The lakes of the blocks: for each, its name and level; the joined lakes with their spread. Pure but for its
 *  input. `blocks`: the decoded far blocks with their classes. */
export function lakeLevels(blocks: { bx: number; by: number; b: MidBlock; classes: Uint8Array }[]) {
    const n = LAKE_PER, labelled = new Map<string, Block>();
    for (const { bx, by, b, classes } of blocks) {
        const x0 = bx * LAKE_BLOCK, z0 = -(by + 1) * LAKE_BLOCK, mask = new Uint8Array(n * n);
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) mask[j * n + i] = isLake(b, classes, x0 + (i + 0.5) * LAKE_PX, z0 + (j + 0.5) * LAKE_PX) ? 1 : 0;
        labelled.set(`${bx}_${by}`, { bx, by, b, lake: blockLakes(mask, n, LAKE_PX).lake });
    }
    // union-find over (block, name)
    const parent = new Map<string, string>();
    const find = (k: string): string => { let r = k; while (parent.get(r) !== r) r = parent.get(r)!; let q = k; while (parent.get(q) !== r) { const p = parent.get(q)!; parent.set(q, r); q = p; } return r; };
    const add = (k: string) => { if (!parent.has(k)) parent.set(k, k); };
    const union = (a: string, b: string) => { add(a); add(b); const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra < rb ? rb : ra, ra < rb ? ra : rb); };
    for (const blk of labelled.values()) for (let k = 0; k < n * n; k++) if (blk.lake[k]! >= 0) add(`${blk.bx}_${blk.by}:${blk.lake[k]}`);
    for (const blk of labelled.values()) {
        const east = labelled.get(`${blk.bx + 1}_${blk.by}`), south = labelled.get(`${blk.bx}_${blk.by - 1}`);
        for (let t = 0; t < n; t++) {
            if (east) { const a = blk.lake[t * n + n - 1]!, b = east.lake[t * n]!; if (a >= 0 && b >= 0) union(`${blk.bx}_${blk.by}:${a}`, `${east.bx}_${east.by}:${b}`); }
            // the south block's north row (row 0) meets this one's south row (row n − 1)
            if (south) { const a = blk.lake[(n - 1) * n + t]!, b = south.lake[t]!; if (a >= 0 && b >= 0) union(`${blk.bx}_${blk.by}:${a}`, `${south.bx}_${south.by}:${b}`); }
        }
    }
    // each joined lake's heights
    const heights = new Map<string, number[]>(), edgeHeights = new Map<string, number[]>(), where = new Map<string, [number, number]>();
    for (const blk of labelled.values()) {
        const x0 = blk.bx * LAKE_BLOCK, z0 = -(blk.by + 1) * LAKE_BLOCK;
        for (let k = 0; k < n * n; k++) {
            const name = blk.lake[k]!;
            if (name < 0) continue;
            const root = find(`${blk.bx}_${blk.by}:${name}`), i = k % n, j = (k - i) / n, x = x0 + (i + 0.5) * LAKE_PX, z = z0 + (j + 0.5) * LAKE_PX;
            let h = heights.get(root), all = edgeHeights.get(root);
            if (!h) { heights.set(root, h = []); edgeHeights.set(root, all = []); where.set(root, [x, z]); }
            // the model's heights are 50 m samples, so by a shore they lean towards the land's: the level is
            // the interior's, its pixels with the same lake all round them INNER pixels deep
            let inner = true;
            for (let v = -INNER; v <= INNER && inner; v++) for (let u = -INNER; u <= INNER; u++) {
                const ii = i + u, jj = j + v;
                if (ii < 0 || jj < 0 || ii >= n || jj >= n || blk.lake[jj * n + ii] !== name) { inner = false; break; }
            }
            (inner ? h : all!).push(blockHeight(blk.b, x, z));
        }
    }
    const level = new Map<string, number>(), lakes: { root: string; x: number; z: number; pixels: number; inner: number; level: number; spread: number }[] = [];
    for (const [root, inner] of heights) {
        if (inner.length < INNER_MIN) continue;
        const h = inner;
        h.sort((a, b) => a - b);
        const l = Math.round(h[h.length >> 1]! * 100) / 100, spread = h[Math.floor(h.length * 0.95)]! - h[Math.floor(h.length * 0.05)]!;
        // more than SPREAD over its interior: not one level (two lakes, a river): left as it is
        if (spread <= SPREAD) level.set(root, l);
        lakes.push({ root, x: where.get(root)![0], z: where.get(root)![1], pixels: inner.length + edgeHeights.get(root)!.length, inner: inner.length, level: l, spread: Math.round(spread * 100) / 100 });
    }
    const byBlock: Record<string, Record<string, number>> = {};
    for (const k of [...parent.keys()].sort()) {
        const [b, name] = k.split(':'), l = level.get(find(k));
        if (l !== undefined) (byBlock[b!] ??= {})[name!] = l;
    }
    lakes.sort((a, b) => b.pixels - a.pixels);
    return { byBlock, lakes, labelled, rootOf: (b: string, name: number) => find(`${b}:${name}`), levelOf: (b: string, name: number) => level.get(find(`${b}:${name}`)) };
}

/** The shape of each lake big enough to have a level: the middles of its pixels. By the land's picture alone, so the
 *  same whatever ground the blocks have. */
export function lakeShapes(blocks: Parameters<typeof lakeLevels>[0]): [number, number][][] {
    const out = lakeLevels(blocks), shapes = new Map<string, [number, number][]>(out.lakes.map((l) => [l.root, []]));
    for (const blk of out.labelled.values()) for (let k = 0; k < LAKE_PER * LAKE_PER; k++) {
        if (blk.lake[k]! < 0) continue;
        shapes.get(out.rootOf(`${blk.bx}_${blk.by}`, blk.lake[k]!))?.push([blk.bx * LAKE_BLOCK + (k % LAKE_PER + 0.5) * LAKE_PX, -(blk.by + 1) * LAKE_BLOCK + (Math.floor(k / LAKE_PER) + 0.5) * LAKE_PX]);
    }
    return [...shapes.values()];
}

/** The level of the lake a town's water area overlaps most (sampled every 10 m inside it), or null: none with a level. */
/** The level of the far blocks' lake at (x, z), or undefined. */
export function lakeAt(x: number, z: number, out: ReturnType<typeof lakeLevels>): number | undefined {
    const bx = Math.floor(x / LAKE_BLOCK), by = Math.floor(-z / LAKE_BLOCK), blk = out.labelled.get(`${bx}_${by}`);
    if (!blk) return undefined;
    const i = Math.floor((x - bx * LAKE_BLOCK) / LAKE_PX), j = Math.floor((z + (by + 1) * LAKE_BLOCK) / LAKE_PX), name = blk.lake[j * LAKE_PER + i]!;
    return name >= 0 ? out.levelOf(`${bx}_${by}`, name) : undefined;
}

/** How much of water area `a` (0..1) the far blocks have as the lake of level `l`. */
export function lakeCover(a: { ring: [number, number][]; holes?: [number, number][][] }, l: number, out: ReturnType<typeof lakeLevels>): number {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, n = 0, k = 0;
    for (const [x, z] of a.ring) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
    const step = Math.min(LAKE_PX, Math.max(1, Math.min(maxX - minX, maxZ - minZ) / 4));
    for (let z = minZ + step / 2; z < maxZ; z += step) for (let x = minX + step / 2; x < maxX; x += step) {
        if (!inRing(a.ring, x, z) || (a.holes ?? []).some((h) => inRing(h, x, z))) continue;
        n++; if (lakeAt(x, z, out) === l) k++;
    }
    return n ? k / n : 0;
}

/** Does water area `a` of the tile with bounds [x0, x0 + size] × [z0, z0 + size] reach one of its edges where the far
 *  blocks have the lake of level `l` just beyond (the lake going on out of the tile)? */
export function meetsLake(a: { ring: [number, number][] }, x0: number, z0: number, size: number, l: number, out: ReturnType<typeof lakeLevels>): boolean {
    const OUT = 15;
    for (const [x, z] of a.ring) {
        const beyond: [number, number][] = [];
        if (Math.abs(x - x0) < 0.5) beyond.push([x - OUT, z]);
        if (Math.abs(x - x0 - size) < 0.5) beyond.push([x + OUT, z]);
        if (Math.abs(z - z0) < 0.5) beyond.push([x, z - OUT]);
        if (Math.abs(z - z0 - size) < 0.5) beyond.push([x, z + OUT]);
        if (beyond.some(([bx, bz]) => lakeAt(bx, bz, out) === l)) return true;
    }
    return false;
}

export function areaLevel(a: { ring: [number, number][]; holes?: [number, number][][] }, out: ReturnType<typeof lakeLevels>): number | null {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of a.ring) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
    const votes = new Map<number, number>();
    for (let z = Math.floor(minZ / LAKE_PX) * LAKE_PX + LAKE_PX / 2; z < maxZ; z += LAKE_PX) for (let x = Math.floor(minX / LAKE_PX) * LAKE_PX + LAKE_PX / 2; x < maxX; x += LAKE_PX) {
        if (!inRing(a.ring, x, z) || (a.holes ?? []).some((h) => inRing(h, x, z))) continue;
        const bx = Math.floor(x / LAKE_BLOCK), by = Math.floor(-z / LAKE_BLOCK), blk = out.labelled.get(`${bx}_${by}`);
        if (!blk) continue;
        const i = Math.floor((x - bx * LAKE_BLOCK) / LAKE_PX), j = Math.floor((z + (by + 1) * LAKE_BLOCK) / LAKE_PX), name = blk.lake[j * LAKE_PER + i]!;
        const l = name >= 0 ? out.levelOf(`${bx}_${by}`, name) : undefined;
        if (l !== undefined) votes.set(l, (votes.get(l) ?? 0) + 1);
    }
    let best: number | null = null, n = 0;
    for (const [l, c] of [...votes].sort((p, q) => p[0] - q[0])) if (c > n) { best = l; n = c; }
    return best;
}

/** The committed far blocks (town/far) with their land's classes. */
export async function farBlocks(dir: string) {
    const blocks = readdirSync(dir).filter((f) => /^f-?\d+_-?\d+\.bin$/.test(f)).sort().map((f) => {
        const [bx, by] = f.slice(1, -4).split('_').map(Number) as [number, number];
        const b = decodeMid(new Uint8Array(readFileSync(join(dir, f))));
        return { bx, by, b, classes: null as unknown as Uint8Array };
    });
    for (const blk of blocks) blk.classes = (await pngIndices(blk.b.png, async (z) => new Uint8Array(inflateSync(z)))).px;
    return blocks;
}

if (import.meta.main) {
    const root = join(import.meta.dirname, '../../..'), dir = join(root, 'town/far');
    const out = lakeLevels(await farBlocks(dir));
    const kept = out.lakes.filter((l) => l.spread <= SPREAD);
    console.log(`${kept.length} lakes with one level (of ${out.lakes.length} with a part 100 m from every shore)`);
    for (const l of out.lakes) console.log(`  ${l.pixels * 100} m² (${l.inner * 100} m² inside) at ${l.x}, ${l.z}: level ${l.level} m, spread ${l.spread} m${l.spread > SPREAD ? '  <- left out: not one level' : ''}`);
    // Approximate open-water area for the client only. Levels have centimetre
    // precision; where two coincide take the smaller to err towards shelter.
    const areas: Record<number, number> = {};
    for (const l of kept) {
        const cm = Math.round(l.level * 100);
        areas[cm] = Math.min(areas[cm] ?? Infinity, l.pixels * LAKE_PX ** 2);
    }
    writeFileSync(join(root, 'apps/client/src/world/water/areas.gen.json'), JSON.stringify(areas) + '\n');
    if (process.argv.includes('--areas-only')) process.exit(0);
    // where a track would lie under a lake's water (line and towns' rails) or near its level
    const rails: [number, number, number][] = [];
    for (const f of [join(root, 'town/line.gen.json'), join(root, 'town/rail.gen.json'), ...readdirSync(join(root, 'town/areas')).map((a) => join(root, 'town/areas', a, 'rail.gen.json'))]) {
        if (!existsSync(f)) continue;
        for (const e of (JSON.parse(readFileSync(f, 'utf8')) as { edges: { pts: [number, number, number][] }[] }).edges) rails.push(...e.pts);
    }
    let under = 0;
    for (const [x, y, z] of rails) {
        const bx = Math.floor(x / LAKE_BLOCK), by = Math.floor(-z / LAKE_BLOCK), blk = out.labelled.get(`${bx}_${by}`);
        if (!blk) continue;
        const x0 = bx * LAKE_BLOCK, z0 = -(by + 1) * LAKE_BLOCK, i = Math.floor((x - x0) / LAKE_PX), j = Math.floor((z - z0) / LAKE_PX);
        // the lake within 30 m of it
        let lv = NaN;
        for (let v = -3; v <= 3 && Number.isNaN(lv); v++) for (let u = -3; u <= 3; u++) {
            const ii = i + u, jj = j + v;
            if (ii < 0 || jj < 0 || ii >= LAKE_PER || jj >= LAKE_PER) continue;
            const nm = blk.lake[jj * LAKE_PER + ii]!;
            if (nm >= 0) { lv = out.levelOf(`${bx}_${by}`, nm) ?? NaN; break; }
        }
        if (!Number.isNaN(lv) && y < lv + 0.5) { under++; if (under <= 40) console.log(`  track at ${x.toFixed(0)}, ${z.toFixed(0)}: rail top ${y.toFixed(2)} m, the lake by it ${lv} m`); }
    }
    console.log(`${under} track points within 30 m of a lake and under 0.5 m over its level`);
    // the towns' water areas (tile.gen.json): each takes the level of the lake it overlaps most, if it has one
    const tiles: Record<string, (number | null)[]> = {};
    for (const id of readdirSync(join(root, 'town/tiles')).sort()) {
        const f = join(root, 'town/tiles', id, 'tile.gen.json');
        if (!existsSync(f)) continue;
        const t = JSON.parse(readFileSync(f, 'utf8')) as { areas: { kind: string; ring: [number, number][]; holes?: [number, number][][] }[] };
        const water = t.areas.filter((a) => a.kind === 'water');
        if (!water.length) continue;
        const g = (t as unknown as { terrain: { n: number; step: number; origin: [number, number]; heights: number[] }[] }).terrain[0]!;
        // a lake's level only where the town's own terrain inside the area lies at it (its water's surface):
        // a pond next to a lake, caught by a few of its 10 m pixels, keeps none
        const levels = water.map((a) => {
            // (a river under the railway's bridge is open there, its bed deeper than its water: it has the bridge's level)
            const l = areaLevel(a, out) ?? RAIL_BRIDGES.find((b) => b.water !== undefined && b.line.some(([x, z]) => inRing(a.ring, x, z)))?.water ?? null;
            if (l === null) return null;
            const inner: number[] = [];
            for (let j = 1; j < g.n - 1; j++) for (let i = 1; i < g.n - 1; i++) {
                const x = g.origin[0] + i * g.step, z = g.origin[1] + j * g.step;
                if (inRing(a.ring, x, z) && !(a.holes ?? []).some((h) => inRing(h, x, z))) inner.push(g.heights[j * g.n + i]!);
            }
            if (!inner.length) return l;
            inner.sort((p, q) => p - q);
            // its water's surface: the lower part of the ground inside it (its polygon reaches up the shore too)
            const m = inner[Math.floor(inner.length * 0.1)]!;
            // (water that the far blocks have as the lake, going on out of the tile into it, is the lake wherever the tile's
            // ground lies; a river running into it isn't)
            if (Math.abs(m - l) > SPREAD && lakeCover(a, l, out) >= 0.5 && meetsLake(a, g.origin[0], g.origin[1], g.step * (g.n - 1), l, out)) { console.log(`  ${id}: water area at ${a.ring[0]![0].toFixed(0)}, ${a.ring[0]![1].toFixed(0)} lies at ${m.toFixed(2)} m, but goes on into the lake at ${l} m: the lake's`); return l; }
            if (Math.abs(m - l) > SPREAD) { console.log(`  ${id}: water area at ${a.ring[0]![0].toFixed(0)}, ${a.ring[0]![1].toFixed(0)} lies at ${m.toFixed(2)} m, not at the lake's ${l} m: none`); return null; }
            return l;
        });
        if (levels.some((l) => l !== null)) tiles[id] = levels;
    }
    console.log(`${Object.keys(tiles).length} tiles with water that has a level`);
    const file = join(root, 'town/lakes.gen.json');
    writeFileSync(file, JSON.stringify({ note: 'Each far block\'s lakes (apps/client/src/world/water/blockLakes.ts names them) and their level in metres, and each town tile\'s water areas\' level (null: none): tools/pipeline/src/build-lakes.ts. Never by hand.', blocks: out.byBlock, tiles }) + '\n');
    console.log(`wrote ${file}`);
}
