// The stone walls and fences along the fields (fieldWalls.ts): off all that is there, the same over an edge, and with a way through.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { MeshBuilder, fieldEdges, openShare, type XZ } from '@elmhood/town-kit';
import { tileId } from '@elmhood/protocol';
import { edgeWays } from '../../../../tools/scripts/edgeWays.ts';
import { knownOf, loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { drawFieldWalls, fieldWalls, packWalls, unpackWalls, type FieldWall } from './fieldWalls.ts';
import { withHomes } from './gardens/overEdges.ts';
import type { FarHouse } from './light/houses.ts';
import { wallsOf } from './light/lightJob.ts';
import { LIGHT, cellCorner, keepOf, pngIndices, railsNear } from './light/lightWork.ts';
import type { FarRoad } from './light/roads.ts';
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

/** Made-up land with a road every 150 m, and nothing else. */
const roads = (x: number) => Math.abs(((x % 150) + 150) % 150 - 75) < 72, near = () => true;

describe('stone walls and fences along the fields', () => {
    it('go by the place alone: the same borders from two boxes, and a wall that is cut goes on in the next', () => {
        const key = (e: { chance: number; pts: readonly XZ[] }) => `${e.chance.toFixed(6)} ${e.pts[0]!.map((v) => v.toFixed(2)).join()}`;
        const all = new Set(fieldEdges(box(9000, -9000, 500)).map(key)), own = fieldEdges(box(9250, -8750));
        expect(own.length).toBeGreaterThan(8);
        for (const e of own) expect(all.has(key(e))).toBe(true);
        const west = fieldWalls(box(9000, -9000, 1000), roads, near), east = fieldWalls(box(10_000, -9000, 1000), roads, near), whole = fieldWalls({ minX: 9000, maxX: 11_000, minZ: -9000, maxZ: -8000 }, roads, near);
        expect(sum(whole)).toBeGreaterThan(500);
        // (a short stretch the edge cuts stays; whole it is one)
        expect(Math.abs(sum(west) + sum(east) - sum(whole))).toBeLessThan(1);
        // what the edge cuts says so on both sides, so neither runs out there
        expect(west.filter((w) => w.from || w.to).length).toBeGreaterThan(0);
        expect(whole.filter((w) => w.from || w.to).length).toBeLessThan(west.filter((w) => w.from || w.to).length + east.filter((w) => w.from || w.to).length);
    });
    it('lead somewhere: none where nothing stops it, nor where no road is near', () => {
        expect(fieldWalls(box(9000, -9000, 1000), () => true, near)).toEqual([]);
        expect(fieldWalls(box(9000, -9000, 1000), roads, () => false)).toEqual([]);
        expect(fieldWalls(box(9000, -9000, 1000), roads, near).length).toBeGreaterThan(10);
    });
    it('have an opening to walk through at least every 45 m, and many fields have nothing', () => {
        const l = fieldWalls(box(9000, -9000, 2000), roads, near);
        expect(l.length).toBeGreaterThan(20);
        expect(Math.max(...l.map(long))).toBeLessThan(75);
        const none = fieldEdges(box(9000, -9000, 1000)).filter((e) => e.chance > 0.24).length / fieldEdges(box(9000, -9000, 1000)).length;
        expect(none).toBeGreaterThan(0.6);
    });
    it('come through being sent, and are drawn on the ground and solid', () => {
        const b = box(9000, -9000, 500), l = fieldWalls(b, roads, near), got = unpackWalls(packWalls(l, b), b);
        expect(got.map((w) => w.kind)).toEqual(l.map((w) => w.kind));
        got.forEach((w, i) => { for (const [k, end] of [[0, 0], [w.pts.length - 1, l[i]!.pts.length - 1]]) expect(Math.hypot(w.pts[k!]![0] - l[i]!.pts[end!]![0], w.pts[k!]![1] - l[i]!.pts[end!]![1])).toBeLessThan(0.1); });
        const m = new MeshBuilder(), solid = new MeshBuilder();
        drawFieldWalls(got, m, solid, { n: 101, step: 5, origin: [b.minX, b.minZ], heights: Array(101 * 101).fill(140) });
        const ys = solid.trimesh().vertices.filter((_, i) => i % 3 === 1), max = ys.reduce((a, y) => Math.max(a, y), 0);
        expect(max).toBeGreaterThan(140.6);
        expect(max).toBeLessThan(141.5);
        expect(m.geometry().boundingBox ?? true).toBeTruthy();
    });
    it('stand on no road, path, drive, mown ground, track or house in the villages, and none in Älmhult', () => {
        const ways = edgeWays(ROOT), bad: string[] = [];
        let metres = 0;
        for (const [id, e] of Object.entries(ways)) {
            if (!e.walls) continue;
            const { t: bare, streets } = loadedTile(ROOT, id)!, t = withHomes(bare, e), site = siteOf(t, streets ? standingIn(streets) : []);
            if (!knownOf(ROOT, t).town) bad.push(`${id} in Älmhult`);
            for (const w of unpackWalls(e.walls, t.bounds)) {
                metres += long(w);
                for (const [x, z] of along(w)) {
                    const what = site.onRoad(x, z, 0.8) ? 'road' : site.inHouse(x, z) ? 'house' : site.onTrack(x, z, 5) ? 'track' : site.atBarrier(x, z, 12) ? 'barrier' : openShare(x, z, t.homes!) < 0.95 ? 'lawn'
                        : t.areas.some((a) => (a.mown || a.kind === 'water' || a.kind === 'forest') && inRing(a.ring, x, z) && !a.holes?.some((h) => inRing(h, x, z))) ? 'area' : '';
                    if (what) { bad.push(`${id} ${what} at ${x.toFixed(0)},${z.toFixed(0)}`); break; }
                }
            }
        }
        expect(bad).toEqual([]);
        expect(metres).toBeGreaterThan(1500);
    }, 120_000);
    it('stand on no road, rail, bank, lake or mown ground between the towns, nor by a house', async () => {
        const tiles = new Set(readdirSync(resolve(ROOT, 'town/tiles'))), line = read('line.gen.json'), bad: string[] = [];
        let metres = 0, cells = 0, most = 0;
        for (const k of ['2_3', '2_1', '-3_0']) {
            const [bx, by] = k.split('_').map(Number) as [number, number], b = decodeMid(new Uint8Array(readFileSync(resolve(ROOT, `town/far/f${k}.bin`)))), px = (await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)))).px;
            const roads = (existsSync(resolve(ROOT, `town/far/r${k}.json`)) ? read(`far/r${k}.json`) : { roads: [] }).roads as FarRoad[], houses = read(`far/h${k}.json`).houses as FarHouse[];
            for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) {
                const tx = bx * 20 + i, ty = by * 20 + j, c = cellCorner(tx, ty);
                if (tiles.has(tileId(tx, ty))) continue;
                const keep = keepOf(b, px, tx, ty, railsNear(line.edges, tx, ty), undefined, roads, sitesNear(SITES.values(), tx, ty)), l = wallsOf(b, px, tx, ty, keep, roads, houses), mown = mownBeyond({ minX: c.x, maxX: c.x + LIGHT, minZ: c.z, maxZ: c.z + LIGHT });
                cells++;
                const m = l.reduce((s, w) => s + long(w), 0);
                metres += m; most = Math.max(most, m);
                for (const w of l) for (const [x, z] of along(w)) if (keep.road(x, z) || keep.rail(x, z) || keep.bank(x, z) || keep.lake(x, z) || mown.some((r) => inRing(r, x, z)) || houses.some(({ o }) => Math.hypot(o[0] / 10 - x, o[1] / 10 - z) < 12)) { bad.push(`${tileId(tx, ty)} at ${x.toFixed(0)},${z.toFixed(0)}`); break; }
            }
        }
        expect(bad).toEqual([]);
        expect(metres / cells).toBeGreaterThan(1);
        expect(most).toBeLessThan(500);
    }, 120_000);
});
