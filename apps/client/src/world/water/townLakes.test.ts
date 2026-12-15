// On the real town tiles with water that has a level (town/lakes.gen.json): what their lakes do to their ground.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseTileId, tileId } from '@elmhood/protocol';
import { cellCorner, lakesOf } from '../light/lightWork.ts';
import { windowOf } from './farFiles.ts';
import { EMBANK, INSIDE, lakeGround, type LakeTile } from './townLakes.ts';

const root = resolve(process.cwd(), '../..');
const lakes = JSON.parse(readFileSync(resolve(root, 'town/lakes.gen.json'), 'utf8')) as { tiles: Record<string, (number | null)[]> };
const tileOf = (id: string) => { const f = resolve(root, 'town/tiles', id, 'tile.gen.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as LakeTile & { id: string } : null; };

function segDist(a: [number, number], b: [number, number], x: number, z: number) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0;
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

/** The lake field over tile (tx, ty), as the tile worker makes it. */
const fieldOf = async (tx: number, ty: number) => { const c = cellCorner(tx, ty); return lakesOf(null, null, c.x, c.z, await windowOf(tx, ty)).at; };

describe('the towns\' lakes', () => {
    it('on the real tiles: no ground above the water in it; tiles side by side meet; the disc golf tile untouched', async () => {
        const made = new Map<string, Float32Array>();
        let tiles = 0, inside = 0, hollows = 0, high = 0, steepest = { s: 0, id: '', x: 0, z: 0 }, cliffs = 0, atEdges = 0;
        for (const id of Object.keys(lakes.tiles)) {
            const t = tileOf(id);
            if (!t) continue;
            const { tx, ty } = parseTileId(id);
            // (as the client does: the sides that meet another town tile, tileIndex.ts sidesOf)
            const there = (x: number, y: number) => existsSync(resolve(root, 'town/tiles', tileId(x, y), 'tile.gen.json'));
            const r = lakeGround(t, lakes.tiles[id], await fieldOf(tx, ty), [], { n: there(tx, ty + 1), s: there(tx, ty - 1), w: there(tx - 1, ty), e: there(tx + 1, ty) });
            if (!r) continue;
            tiles++; hollows += r.hollows.length; high += r.high.length;
            made.set(id, r.heights);
            // what was lowered is no steeper than a bank (1:3) between neighbouring vertices, but where the ground
            // already was (a player sliding down into the lake would be stuck in it)
            {
                const g0 = t.terrain[0]!, n = g0.n, h0 = g0.heights as number[], h = r.heights;
                for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (const [di, dj] of [[1, 0], [0, 1]]) {
                    const i2 = i + di, j2 = j + dj;
                    if (i2 >= n || j2 >= n) continue;
                    const a = j * n + i, b = j2 * n + i2;
                    if (h[a] === h0[a] && h[b] === h0[b]) continue;
                    const s = Math.abs(h[a]! - h[b]!) / g0.step, before = Math.abs(h0[a]! - h0[b]!) / g0.step;
                    if (s > 1 && s > before + 1e-6) { cliffs++; if (i === 0 || j === 0 || i2 === n - 1 || j2 === n - 1) atEdges++; }
                    if (s > Math.max(steepest.s, before + 1e-6)) steepest = { s, id, x: g0.origin[0] + i * g0.step, z: g0.origin[1] + j * g0.step };
                }
            }
            // no ground above the water inside a polygon with a level
            const g = t.terrain[0]!, water = t.areas.filter((a) => a.kind === 'water');
            water.forEach((a, k) => {
                const l = lakes.tiles[id]![k];
                if (l == null) return;
                for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) {
                    const x = g.origin[0] + i * g.step, z = g.origin[1] + j * g.step;
                    if (i === 0 || j === 0 || i === g.n - 1 || j === g.n - 1) continue;    // (on the tile's edge a clipped ring's edge runs)
                    let c = false;
                    for (let p = 0, q = a.ring.length - 1; p < a.ring.length; q = p++) { const A = a.ring[p]!, B = a.ring[q]!; if ((A[1] > z) !== (B[1] > z) && x < ((B[0] - A[0]) * (z - A[1])) / (B[1] - A[1]) + A[0]) c = !c; }
                    if (!c || (a.holes ?? []).length) continue;
                    if (t.rails.some((r) => r.pts.some((p, q) => q > 0 && segDist(r.pts[q - 1]!, p, x, z) < EMBANK))) continue;    // a track's embankment
                    inside++;
                    expect(r.heights[j * g.n + i]!).toBeLessThanOrEqual(l - INSIDE + 1e-4);
                }
            });
        }
        // tiles side by side with lakes: their shared edges' ground the same
        let edges = 0, worst = 0;
        for (const [id, h] of made) {
            const { tx, ty } = parseTileId(id), e = made.get(tileId(tx + 1, ty)), n = 51;
            if (!e) continue;
            edges++;
            for (let j = 0; j < n; j++) { const d = Math.abs(h[j * n + n - 1]! - e[j * n]!); if (d > worst) { worst = d; console.log('step', id, '→', tileId(tx + 1, ty), 'row', j, h[j * n + n - 1], e[j * n]); } }
        }
        expect(tiles).toBeGreaterThan(80);
        expect(lakeGround(tileOf('+2_-3')!, lakes.tiles['+2_-3'], () => null)).toBeNull();
        console.log(`${tiles} tiles with lakes, ${inside} vertices under water checked, ${edges} edges between them (largest step ${worst.toFixed(3)} m), ${hollows} hollows by the water, ${high} vertices of water more than 1.5 m over its level`);
        console.log(`steepest made: ${steepest.s.toFixed(2)} at ${steepest.id} ${steepest.x},${steepest.z}; ${cliffs} steeper than 1:1 made, ${atEdges} of them at a tile's edge`);
        expect(worst).toBeLessThan(0.05);
    }, 300_000);

    it('lowers no road, rail or building under its lake\'s level + 10 cm (and lists those that stand so by nature)', async () => {
        type Hit = { tile: string; what: string; x: number; z: number; ground: number; level: number; before: number };
        const hits: Hit[] = [];
        for (const id of Object.keys(lakes.tiles)) {
            const t = tileOf(id) as (LakeTile & { roads: { pts: [number, number][]; width: number; tunnel?: boolean; bridge?: boolean; kind: string; edge: string }[]; rails: { pts: [number, number][]; way: string }[]; buildings: { id: string; footprint: [number, number][]; base: number }[] }) | null;
            if (!t) continue;
            const { tx, ty } = parseTileId(id), field = await fieldOf(tx, ty), r = lakeGround(t, lakes.tiles[id], field);
            if (!r) continue;
            const g = t.terrain[0]!, n = g.n;
            const at = (h: ArrayLike<number>, x: number, z: number) => {
                const u = Math.max(0, Math.min(n - 1.0001, (x - g.origin[0]) / g.step)), v = Math.max(0, Math.min(n - 1.0001, (z - g.origin[1]) / g.step));
                const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
                return (h[j * n + i]! * (1 - fu) + h[j * n + i + 1]! * fu) * (1 - fv) + (h[(j + 1) * n + i]! * (1 - fu) + h[(j + 1) * n + i + 1]! * fu) * fv;
            };
            // the level that reaches (x, z): the field's, out to the widest bank
            const levelOf = (x: number, z: number) => { const f = field(x, z); return f && f.d < 20 ? f.level : null; };
            const check = (what: string, pts: [number, number][], every: number) => {
                let worst: Hit | null = null;
                for (let k = 0; k + 1 < pts.length; k++) {
                    const a = pts[k]!, b = pts[k + 1]!, m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / every));
                    for (let s = 0; s <= m; s++) {
                        const x = a[0] + ((b[0] - a[0]) * s) / m, z = a[1] + ((b[1] - a[1]) * s) / m, l = levelOf(x, z);
                        if (l === null) continue;
                        const ground = at(r.heights, x, z);
                        if (ground < l + 0.1 && (!worst || ground - l < worst.ground - worst.level)) worst = { tile: id, what, x, z, ground, level: l, before: at(g.heights, x, z) };
                    }
                }
                if (worst) hits.push(worst);
            };
            for (const road of t.roads) if (!road.tunnel && !road.bridge) check(`road ${road.kind} ${road.edge}`, road.pts, 2);
            for (const rail of t.rails) check(`rail ${rail.way}`, rail.pts, 2);
            for (const b of t.buildings) {
                const l = b.footprint.map(([x, z]) => levelOf(x, z)).find((v) => v !== null) ?? null;
                if (l !== null && b.base < l + 0.1) hits.push({ tile: id, what: `building ${b.id}`, x: b.footprint[0]![0], z: b.footprint[0]![1], ground: b.base, level: l, before: b.base });
            }
        }
        // (a path down to the water already stands at its level on measured ground: the lake's edge under it may take
        // a few centimetres, no more)
        const lowered = hits.filter((h) => h.before - h.ground > (h.before < h.level + 0.1 ? 0.05 : 0.01));
        for (const h of hits) console.log(`${h.tile} ${h.what} at ${h.x.toFixed(0)},${h.z.toFixed(0)}: ground ${h.ground.toFixed(2)} (was ${h.before.toFixed(2)}), level ${h.level.toFixed(2)}`);
        console.log(`${hits.length} roads, rails and buildings under their lake's level + 10 cm, ${lowered.length} of them lowered by the lakes`);
        expect(lowered).toEqual([]);
    }, 300_000);
});
