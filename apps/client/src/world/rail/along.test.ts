// The railway through the kommun on the real town: every full tile draws the tracks of the graph the game gives it
// (towns.ts), every light cell the line crosses the line's, with no ground over the rails; and where a train runs on
// the line (line.gen.json) the rails drawn under it are as high.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import type { Mesh } from 'three';
import { tileId } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import region from '../../../../../town/region.json';
import { areaKey } from '../stream/towns.ts';
import { roundLine } from '../../trains/roundLine.ts';
import { drawnAt } from '../../trains/lineGraph.ts';
import { cellShown } from '../border.ts';
import { cellCorner, LIGHT, LIGHT_N, LIGHT_STEP, lightCell, nearestRail, pngIndices, railsNear } from '../light/lightWork.ts';
import { decodeMid } from '../mid/format.ts';
import { sampleGrid } from '../terrain.ts';
import { rail, type P3, type RailData, type RailEdge } from './railData.ts';
import { railTownOf } from './towns.ts';
import { buildRailTile } from './trackMesh.ts';

const town = resolve(process.cwd(), '../../town'), read = (f: string) => JSON.parse(readFileSync(`${town}/${f}`, 'utf8'));
const has = new Map<string, boolean>(), isTile = (id: string) => has.get(id) ?? (has.set(id, existsSync(`${town}/tiles/${id}/tile.gen.json`)), has.get(id)!);
/** A place has track when a ballast vertex is this near (m). */
const NEAR = 5;

type Places = Map<string, { tx: number; ty: number; at: P3[] }>;
/** Places along `edges` some 4 m apart, by tile. */
function placesOf(edges: RailEdge[]): Places {
    const out: Places = new Map();
    for (const e of edges) for (let i = 1; i < e.pts.length; i++) {
        const a = e.pts[i - 1]!, b = e.pts[i]!, n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 4) || 1;
        for (let s = 0; s < n; s++) {
            const p = [0, 1, 2].map((k) => a[k]! + ((b[k]! - a[k]!) * (s + 0.5)) / n) as P3;
            const tx = Math.floor(p[0] / LIGHT), ty = Math.floor(-p[2] / LIGHT), id = tileId(tx, ty);
            (out.get(id) ?? out.set(id, { tx, ty, at: [] }).get(id)!).at.push(p);
        }
    }
    return out;
}

/** The graphs the tiles draw, by town ('' Älmhult). */
const graphs = new Map<string, RailData>([['', rail]]);
for (const t of region.towns) { const key = areaKey(t.name); if (existsSync(`${town}/areas/${key}/rail.gen.json`)) graphs.set(key, read(`areas/${key}/rail.gen.json`)); }
const line = roundLine(read('line.gen.json') as RailData, drawnAt);

/** What is wrong with tile `t`'s track from `data` at `at`. */
function faults(t: GenTile, data: RailData, at: P3[], what: string): string[] {
    const near = new Map<string, [number, number][]>(), key = (x: number, z: number) => `${Math.floor(x / NEAR)},${Math.floor(z / NEAR)}`;
    const made = buildRailTile(t, data);
    made?.object.traverse((o) => {
        if (o.name !== 'ballast') return;
        const v = (o as Mesh).geometry.getAttribute('position');
        for (let i = 0; i < v.count; i++) { const k = key(v.getX(i), v.getZ(i)), l = near.get(k); if (l) l.push([v.getX(i), v.getZ(i)]); else near.set(k, [[v.getX(i), v.getZ(i)]]); }
    });
    made?.dispose();
    const track = (x: number, z: number) => [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => near.get(key(x + i * NEAR, z + j * NEAR))?.some((q) => Math.hypot(q[0] - x, q[1] - z) < NEAR)));
    const bare = at.filter((p) => !track(p[0], p[2])), buried = at.filter((p) => sampleGrid(t.terrain[0]!, p[0], p[2]) > p[1]);
    return ([['no track', bare], ['ground over the rails', buried]] as const).filter(([, l]) => l.length)
        .map(([why, l]) => `${what} ${t.id}: ${why} at ${l.length} of ${at.length} places, first ${l[0]![0].toFixed(0)}, ${l[0]![2].toFixed(0)}`);
}

describe('the railway through the kommun', () => {
    it('every tile draws its graph\'s tracks, and no ground over the rails', () => {
        const bad: string[] = [];
        let tiles = 0;
        for (const [key, data] of graphs) for (const [id, { tx, ty, at }] of placesOf(data.edges)) {
            if (!isTile(id) || railTownOf(tx, ty) !== key) continue;
            tiles++;
            bad.push(...faults(read(`tiles/${id}/tile.gen.json`) as GenTile, data, at, 'tile'));
        }
        expect(bad).toEqual([]);
        expect(tiles).toBeGreaterThan(40);
    }, 120_000);

    it('no tile on the line lacks it in the graph it draws, and every light cell between draws the line\'s, clear of the ground', async () => {
        const blocks = new Map<string, { b: ReturnType<typeof decodeMid>; px: Uint8Array } | null>(), bad: string[] = [];
        let cells = 0;
        for (const [id, { tx, ty, at }] of placesOf(line.edges)) {
            if (isTile(id)) {
                const own = railsNear(graphs.get(railTownOf(tx, ty))!.edges, tx, ty), off = at.filter((p) => !nearestRail(own, p[0], p[2], 1));
                if (off.length) bad.push(`tile ${id}: the line isn't in its graph at ${off.length} of ${at.length} places, first ${off[0]![0].toFixed(0)}, ${off[0]![2].toFixed(0)}`);
                continue;
            }
            const c = cellCorner(tx, ty);
            if (!cellShown(c.x + LIGHT / 2, c.z + LIGHT / 2)) continue;
            cells++;
            const f = `far/f${Math.floor((c.x + 1) / 5000)}_${Math.floor(-(c.z + 1) / 5000)}.bin`;
            if (!blocks.has(f)) {
                const b = existsSync(`${town}/${f}`) ? decodeMid(new Uint8Array(readFileSync(`${town}/${f}`))) : null;
                blocks.set(f, b && { b, px: (await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)))).px });
            }
            const bl = blocks.get(f);
            if (!bl) { bad.push(`light ${id}: no far block`); continue; }
            const cell = lightCell(bl.b, bl.px, tx, ty, railsNear(line.edges, tx, ty));
            const t = { id, tx, ty, bounds: { minX: c.x, maxX: c.x + LIGHT, minZ: c.z, maxZ: c.z + LIGHT }, terrain: [{ step: LIGHT_STEP, n: LIGHT_N, origin: [c.x, c.z], heights: [...cell.heights] }], areas: [], buildings: [], trees: [] } as unknown as GenTile;
            bad.push(...faults(t, line, at, 'light'));
        }
        expect(bad).toEqual([]);
        expect(cells).toBeGreaterThan(40);
    }, 120_000);

    it('on the main line the rails a tile draws are as high as the trains run', () => {
        /** How far apart the two may be (m): more in the towns whose rail.gen.json is older than the line's heights, until they are built anew. */
        const apart = (key: string) => (({ liatorp: 0.22, eneryda: 0.73 } as Record<string, number>)[key] ?? 0.05);
        const worst: Record<string, number> = {}, at: Record<string, string> = {};
        for (const [id, { tx, ty, at: places }] of placesOf(line.edges.filter((e) => e.kind.startsWith('main')))) {
            if (!isTile(id)) continue;
            const key = railTownOf(tx, ty), own = railsNear(graphs.get(key)!.edges, tx, ty);
            for (const p of places) {
                const r = nearestRail(own, p[0], p[2], 0.5), d = r ? Math.abs(r.y - p[1]) : 0;
                if (d > (worst[key] ?? -1)) { worst[key] = d; at[key] = `${key || 'älmhult'}: ${d.toFixed(2)} m apart at ${p[0].toFixed(0)}, ${p[2].toFixed(0)}`; }
            }
        }
        expect(Object.keys(worst).filter((k) => worst[k]! > apart(k)).map((k) => at[k])).toEqual([]);
        expect(Object.keys(worst).sort()).toEqual(['', 'dio', 'eneryda', 'liatorp']);
    });
});
