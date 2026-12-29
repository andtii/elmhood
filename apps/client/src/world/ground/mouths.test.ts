// Where a road goes down to a tunnel and where the tunnel begins, as every tile draws it: where the ground is left out
// something else lies, so nobody sees the sky through it, and no wall, beam or railing hangs in the air.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { UNDERPASS, bridgeOf, tileId, tunnelEdge } from '@elmhood/protocol';
import { sampleGrid } from '../terrain.ts';
import { SurfaceBuilder } from './builder.ts';
import { footTunnels } from './footTunnels.ts';
import { buildGraded, type GradedRoad } from './graded.ts';
import { shapeGround } from './shape.ts';
import { cutDist } from './surf.ts';

const TILES = resolve(process.cwd(), '../../town/tiles');
const read = (id: string): GenTile | null => { const f = resolve(TILES, id, 'tile.gen.json'); if (!existsSync(f)) return null; const t = JSON.parse(readFileSync(f, 'utf8')) as GenTile; return { ...t, roads: footTunnels(t.roads) }; };
const STEP = 0.2;
/** Parapet and railing over the ground behind them, and the ground's fall across a wall. */
const STANDS = 2.8;

const ids = readdirSync(TILES).filter((id) => (read(id)?.roads as { edge: string; h?: number[]; tunnel?: boolean }[] | undefined)?.some((r) => r.h && r.tunnel && !tunnelEdge(r.edge) && !UNDERPASS.ways.includes(r.edge.split(':')[0]!)));

it('there is something wherever the ground is cut away, and nothing hangs over it', () => {
    expect(ids.length).toBeGreaterThan(10);
    const shapes = new Map<string, ReturnType<typeof shapeGround> | null>();
    const shape = (id: string) => { if (!shapes.has(id)) { const t = read(id); shapes.set(id, t && shapeGround(t)); } return shapes.get(id)!; };
    const wrong: string[] = [];
    for (const id of ids) {
        const t = read(id)!, { cuts } = shape(id)!, { minX, maxX, minZ, maxZ } = t.bounds;
        // what is drawn here, this tile's and what reaches in from the next ones', as squares seen from above
        const seen = new Set<string>(), key = (i: number, j: number) => `${i},${j}`;
        for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
            const s = shape(tileId(t.tx + a, t.ty + b));
            for (const g of [s?.surface, s?.structures]) {
                if (!g) continue;
                const p = g.attributes.position!.array, idx = g.index!.array;
                for (let k = 0; k < idx.length; k += 3) {
                    const [A, B, C] = [idx[k]!, idx[k + 1]!, idx[k + 2]!].map((v) => [p[v * 3]!, p[v * 3 + 2]!] as const) as [readonly [number, number], readonly [number, number], readonly [number, number]];
                    const x0 = Math.max(minX, Math.min(A[0], B[0], C[0])), x1 = Math.min(maxX, Math.max(A[0], B[0], C[0])), z0 = Math.max(minZ, Math.min(A[1], B[1], C[1])), z1 = Math.min(maxZ, Math.max(A[1], B[1], C[1]));
                    if (x0 > x1 || z0 > z1 || !cuts.some((c) => Math.min(c.a[0], c.b[0]) - c.hw < x1 && Math.max(c.a[0], c.b[0]) + c.hw > x0 && Math.min(c.a[1], c.b[1]) - c.hw < z1 && Math.max(c.a[1], c.b[1]) + c.hw > z0)) continue;
                    const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
                    if (Math.abs(area) < 1e-6) continue;
                    for (let i = Math.ceil(x0 / STEP); i * STEP <= x1; i++) for (let j = Math.ceil(z0 / STEP); j * STEP <= z1; j++) {
                        const [x, z] = [i * STEP, j * STEP];
                        const u = ((B[0] - x) * (C[1] - z) - (B[1] - z) * (C[0] - x)) / area, v = ((C[0] - x) * (A[1] - z) - (C[1] - z) * (A[0] - x)) / area;
                        if (u >= -0.02 && v >= -0.02 && u + v <= 1.02) seen.add(key(i, j));
                    }
                }
            }
        }
        const holes = new Map<string, number>();
        for (const c of cuts) for (let i = Math.ceil((Math.min(c.a[0], c.b[0]) - c.hw) / STEP); i * STEP <= Math.max(c.a[0], c.b[0]) + c.hw; i++) for (let j = Math.ceil((Math.min(c.a[1], c.b[1]) - c.hw) / STEP); j * STEP <= Math.max(c.a[1], c.b[1]) + c.hw; j++) {
            const [x, z] = [i * STEP, j * STEP];
            if (x < minX || x > maxX || z < minZ || z > maxZ || cutDist(c, x, z) > -0.04 || seen.has(key(i, j))) continue;
            const place = `${Math.round(x / 4) * 4},${Math.round(z / 4) * 4}`;
            holes.set(place, (holes.get(place) ?? 0) + 1);
        }
        for (const [place, n] of holes) if (n > 4) wrong.push(`${id} at ${place}: ${(n * STEP * STEP).toFixed(1)} m² of sky in the ground`);
        // by the tunnels, without the bridges, which do stand over the ground
        const b = new SurfaceBuilder();
        buildGraded(t, (t.roads as GradedRoad[]).filter((r) => r.h && !r.bridge && !bridgeOf(r.edge) && !tunnelEdge(r.edge)), b, new SurfaceBuilder());
        const pos = b.pos, tunnels = cuts.filter((c) => (t.roads as { edge: string; h?: number[]; tunnel?: boolean; pts: [number, number][] }[]).some((r) => r.h && r.tunnel && r.pts.some((q) => cutDist(c, q[0], q[1]) < 0)));
        const high = new Set<string>();
        for (let k = 0; k < pos.length; k += 3) if (tunnels.some((c) => cutDist(c, pos[k]!, pos[k + 2]!) < 0.6) && pos[k + 1]! > sampleGrid(t.terrain[0], pos[k]!, pos[k + 2]!) + STANDS) high.add(`${Math.round(pos[k]! / 4) * 4},${Math.round(pos[k + 2]! / 4) * 4}`);
        for (const place of high) wrong.push(`${id} at ${place}: something hangs over the ground`);
    }
    expect(wrong).toEqual([]);
}, 120_000);
