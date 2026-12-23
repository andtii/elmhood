// The stone walls and fences along the fields (fieldWalls.ts): off all that is there, the same over an edge, and with a way through.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { MeshBuilder, openShare, type XZ } from '@elmhood/town-kit';
import { tileId } from '@elmhood/protocol';
import { edgeWays } from '../../../../tools/scripts/edgeWays.ts';
import { knownOf, loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { edgeDist, lineDist } from '../../../../packages/protocol/src/segment.ts';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { drawFieldWalls, fieldWalls, packWalls, unpackWalls, type FieldWall } from './fieldWalls.ts';
import { withHomes } from './gardens/overEdges.ts';
import type { FarHouse } from './light/houses.ts';
import { onFields } from './light/lightJob.ts';
import { sounding } from '../ambience/sense.ts';
import { makeFlocks } from '../wildlife/birds.ts';
import { makeHerds } from '../wildlife/herds.ts';
import { unpackEdge, withEdge } from './light/woodEdge.ts';
import { LIGHT, cellCorner, keepOf, pngIndices, railsNear } from './light/lightWork.ts';
import { pointsOf, type FarRoad } from './light/roads.ts';
import { SITES } from './light/siteData.ts';
import { sitesNear } from './light/sites.ts';
import { decodeMid } from './mid/format.ts';
import { mownBeyond } from './mown.ts';
import { siteOf } from './site.ts';
import { standingIn } from './standing.ts';

const ROOT = resolve(process.cwd(), '../..'), read = (f: string) => JSON.parse(readFileSync(resolve(ROOT, 'town', f), 'utf8'));
const box = (x: number, z: number, d = 250) => ({ minX: x, maxX: x + d, minZ: z, maxZ: z + d });
const sum = (l: FieldWall[]) => l.reduce((s, w) => s + long(w), 0);
const long = (w: { pts: readonly XZ[] }) => w.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - w.pts[i]![0], p[1] - w.pts[i]![1]), 0);
/** Points along it, a metre apart. */
const along = ({ pts }: FieldWall): XZ[] => pts.slice(1).flatMap((q, i) => { const p = pts[i]!, n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])); return Array.from({ length: n + 1 }, (_, k): XZ => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]); });

/** Made-up land with nothing on it but a road every 200 m, all the way through, and a bend in each. */
const ROADS = Array.from({ length: 12 }, (_, i) => ({ width: 6, pts: [[8000, -9900 + 200 * i], [9700, -9860 + 200 * i], [12_000, -9900 + 200 * i]] as XZ[] })), yes = () => true;

describe('stone walls and fences along the fields', () => {
    it('go by the place alone: what the edge cuts goes on in the next one', () => {
        const west = fieldWalls(box(9000, -9000, 1000), ROADS, yes), east = fieldWalls(box(10_000, -9000, 1000), ROADS, yes), whole = fieldWalls({ minX: 9000, maxX: 11_000, minZ: -9000, maxZ: -8000 }, ROADS, yes);
        expect(sum(whole)).toBeGreaterThan(3000);
        // (each stretch is laid in steps of two metres)
        expect(Math.abs(sum(west) + sum(east) - sum(whole)) / sum(whole)).toBeLessThan(0.01);
        const cut = west.filter((w) => w.pts.some(([x]) => x > 9997.9)), on = east.filter((w) => w.pts.some(([x]) => x < 10_002.1));
        expect(cut.length).toBeGreaterThan(0);
        expect(cut.map((w) => w.kind).sort()).toEqual(on.map((w) => w.kind).sort());
        // it says so on both sides, so neither runs out there
        for (const w of [...cut, ...on]) expect(w.from || w.to).toBe(true);
    });
    it('stand by the road, a wall 1.5 m from the asphalt and a fence 1 m, in stretches as those seen', () => {
        const l = fieldWalls(box(9000, -9000, 2000), ROADS, yes), from = (w: FieldWall) => along(w).map(([x, z]) => Math.min(...ROADS.map((r) => lineDist(r.pts, x, z))) - 3);
        for (const w of l) for (const d of from(w)) { expect(d).toBeGreaterThan(w.kind === 'wall' ? 1.8 : 0.9); expect(d).toBeLessThan(w.kind === 'wall' ? 2.1 : 1.2); }
        const whole = l.filter((w) => !w.from && !w.to).map(long);
        expect(Math.min(...whole)).toBeGreaterThan(17);
        // never so long that one is shut out of the field
        expect(Math.max(...whole)).toBeLessThan(100);
        // a wall is the exception, wire commoner, and many fields have neither
        const walls = sum(l.filter((w) => w.kind === 'wall')), sides = 2 * 2000 * 5;
        expect(walls / sides).toBeGreaterThan(0.04); expect(walls / sides).toBeLessThan(0.2);
        expect(sum(l) / walls).toBeGreaterThan(2); expect(sum(l) / sides).toBeLessThan(0.6);
    });
    it('come through being sent, and are drawn on the ground and solid', () => {
        const b = box(9000, -9000, 500), l = fieldWalls(b, ROADS, yes), got = unpackWalls(packWalls(l, b), b);
        expect(new Set(l.map((w) => w.kind)).size).toBe(2);
        expect(got.map((w) => [w.kind, !!w.from, !!w.to])).toEqual(l.map((w) => [w.kind, !!w.from, !!w.to]));
        got.forEach((w, i) => { for (const [k, end] of [[0, 0], [w.pts.length - 1, l[i]!.pts.length - 1]]) expect(Math.hypot(w.pts[k!]![0] - l[i]!.pts[end!]![0], w.pts[k!]![1] - l[i]!.pts[end!]![1])).toBeLessThan(0.1); });
        const m = new MeshBuilder(), solid = new MeshBuilder();
        drawFieldWalls(got, m, solid, { n: 101, step: 5, origin: [b.minX, b.minZ], heights: Array(101 * 101).fill(140) });
        const ys = solid.trimesh().vertices.filter((_, i) => i % 3 === 1), max = ys.reduce((a, y) => Math.max(a, y), 0);
        expect(max).toBeGreaterThan(140.6);
        expect(max).toBeLessThan(141.5);
        expect(m.triangles).toBeGreaterThan(100);
    });
    it('stand on no road, path, drive, mown ground, track or house in the villages, and none in Älmhult', () => {
        const ways = edgeWays(ROOT), bad: string[] = [];
        let metres = 0, young = 0;
        for (const [id, e] of Object.entries(ways)) {
            if (!e.walls && !e.edge) continue;
            const { t: bare, streets } = loadedTile(ROOT, id)!, t = withHomes(bare, e), site = siteOf(t, streets ? standingIn(streets) : []);
            if (!knownOf(ROOT, t).town) bad.push(`${id} in Älmhult`);
            for (const w of unpackWalls(e.walls, t.bounds)) {
                metres += long(w);
                for (const [x, z] of along(w)) {
                    const what = site.onRoad(x, z, 0.6) ? 'road' : site.inHouse(x, z) ? 'house' : site.onTrack(x, z, 5) ? 'track' : site.atBarrier(x, z, 12) ? 'barrier' : openShare(x, z, t.homes!) < 0.95 ? 'lawn'
                        : t.areas.some((a) => (a.mown || a.kind === 'water' || a.kind === 'forest') && inRing(a.ring, x, z) && edgeDist(a.ring, x, z) > 0.5 && !a.holes?.some((h) => inRing(h, x, z))) ? 'area' : '';
                    if (what) { bad.push(`${id} ${what} at ${x.toFixed(0)},${z.toFixed(0)}`); break; }
                }
            }
            // the young trees at the woods' edges (light/woodEdge.ts) keep off the same, and stand by a wood
            for (const [x, z] of unpackEdge(e.edge ?? [], t.bounds)) {
                young++;
                const what = site.onRoad(x, z, 0.6) ? 'road' : site.inHouse(x, z) ? 'house' : site.onTrack(x, z, 5) ? 'track' : openShare(x, z, t.homes!) < 0.95 ? 'lawn' : t.areas.some((a) => (a.mown || a.kind === 'water' || a.kind === 'parking' || a.kind === 'pitch') && inRing(a.ring, x, z) && !a.holes?.some((h) => inRing(h, x, z))) ? 'area' : '';
                if (what) bad.push(`${id} a young tree: ${what} at ${x.toFixed(0)},${z.toFixed(0)}`);
            }
        }
        // the birds and the animals live as they did without them, and no song comes from one
        for (const id of Object.keys(ways).filter((k) => (ways[k]!.edge?.length ?? 0) > 120)) {
            const t = loadedTile(ROOT, id)!.t, grown = withEdge(t, ways[id]!.edge);
            expect(grown.trees.length).toBeGreaterThan(t.trees.length + 120);
            expect(makeFlocks(grown)).toEqual(makeFlocks(t)); expect(makeHerds(grown)).toEqual(makeHerds(t)); expect(sounding(grown).nTrees).toBe(t.trees.length);
        }
        expect(bad).toEqual([]);
        expect(metres).toBeGreaterThan(1500);
        expect(young).toBeGreaterThan(5000);
    }, 120_000);
    it('stand on no road, rail, bank, lake or mown ground between the towns, nor by a house', async () => {
        const tiles = new Set(readdirSync(resolve(ROOT, 'town/tiles'))), line = read('line.gen.json'), bad: string[] = [];
        let metres = 0, cells = 0, most = 0;
        for (const k of ['2_3', '2_1', '-3_0']) {
            const [bx, by] = k.split('_').map(Number) as [number, number], b = decodeMid(new Uint8Array(readFileSync(resolve(ROOT, `town/far/f${k}.bin`)))), px = (await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)))).px;
            const roads = (existsSync(resolve(ROOT, `town/far/r${k}.json`)) ? read(`far/r${k}.json`) : { roads: [] }).roads as FarRoad[], houses = read(`far/h${k}.json`).houses as FarHouse[], lines = roads.map((r) => ({ pts: pointsOf(r), w: r.w }));
            for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) {
                const tx = bx * 20 + i, ty = by * 20 + j, c = cellCorner(tx, ty);
                if (tiles.has(tileId(tx, ty))) continue;
                const keep = keepOf(b, px, tx, ty, railsNear(line.edges, tx, ty), undefined, roads, sitesNear(SITES.values(), tx, ty)), l = onFields(b, px, tx, ty, keep, roads, houses).walls, mown = mownBeyond({ minX: c.x, maxX: c.x + LIGHT, minZ: c.z, maxZ: c.z + LIGHT });
                const onAsphalt = (x: number, z: number) => lines.some((r) => lineDist(r.pts, x, z) < r.w / 2 + 0.6);
                cells++;
                const m = l.reduce((s, w) => s + long(w), 0);
                metres += m; most = Math.max(most, m);
                for (const w of l) for (const [x, z] of along(w)) if (onAsphalt(x, z) || keep.rail(x, z) || keep.bank(x, z) || keep.lake(x, z) || mown.some((r) => inRing(r, x, z)) || houses.some(({ o }) => Math.hypot(o[0] / 10 - x, o[1] / 10 - z) < 12)) { bad.push(`${tileId(tx, ty)} at ${x.toFixed(0)},${z.toFixed(0)}`); break; }
            }
        }
        expect(bad).toEqual([]);
        expect(metres / cells).toBeGreaterThan(1);
        expect(most).toBeLessThan(600);
    }, 120_000);
});
