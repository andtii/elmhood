// On the real town tiles with water that has a level (town/lakes.gen.json): what their lakes do to their ground.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseTileId, tileId } from '@elmhood/protocol';
import { cellCorner, LAKE_MARGIN, LAKE_N, lakesOf } from '../light/lightWork.ts';
import { levelAt, PIX } from './levels.ts';
import { cache, waterOf } from './farFiles.ts';
import { HIGH, INSIDE, lakeGround, type LakeTile } from './townLakes.ts';

const root = resolve(process.cwd(), '../..');
const lakes = JSON.parse(readFileSync(resolve(root, 'town/lakes.gen.json'), 'utf8')) as { tiles: Record<string, (number | null)[]> };
const tileOf = (id: string) => { const f = resolve(root, 'town/tiles', id, 'tile.gen.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as LakeTile & { id: string } : null; };

/** The lake field over tile (tx, ty), as the tile worker makes it. */
async function fieldOf(tx: number, ty: number) {
    const c = cellCorner(tx, ty), M = LAKE_MARGIN, W = LAKE_N + 2 * M, win = new Float32Array(W * W);
    for (const [x, z] of [[c.x - M * PIX, c.z - M * PIX], [c.x + 250 + M * PIX, c.z - M * PIX], [c.x - M * PIX, c.z + 250 + M * PIX], [c.x + 250 + M * PIX, c.z + 250 + M * PIX]] as const) await waterOf(Math.floor(x / 5000), Math.floor(-z / 5000));
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) win[j * W + i] = levelAt(c.x + (i - M + 0.5) * PIX, c.z + (j - M + 0.5) * PIX, (bx, by) => cache.get(`${bx}_${by}`) ?? null);
    return lakesOf(null, null, c.x, c.z, win).at;
}

describe('the towns\' lakes', () => {
    it('on the real tiles: no ground above the water in it; tiles side by side meet; the disc golf tile untouched', async () => {
        const made = new Map<string, Float32Array>();
        let tiles = 0, inside = 0, hollows = 0, high = 0;
        for (const id of Object.keys(lakes.tiles)) {
            const t = tileOf(id);
            if (!t) continue;
            const { tx, ty } = parseTileId(id);
            const r = lakeGround(t, lakes.tiles[id], await fieldOf(tx, ty));
            if (!r) continue;
            tiles++; hollows += r.hollows.length; high += r.high.length;
            made.set(id, r.heights);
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
                    if (g.heights[j * g.n + i]! > l + HIGH) continue;     // OSM's water on dry land: left as land (listed)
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
        expect(tiles).toBeGreaterThan(100);
        expect(lakeGround(tileOf('+2_-3')!, lakes.tiles['+2_-3'], () => null)).toBeNull();
        console.log(`${tiles} tiles with lakes, ${inside} vertices under water checked, ${edges} edges between them (largest step ${worst.toFixed(3)} m), ${hollows} hollows by the water, ${high} vertices of water more than 1.5 m over its level`);
        expect(worst).toBeLessThan(0.05);
    }, 300_000);
});
