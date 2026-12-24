// @vitest-environment happy-dom
// A town's tile as the game makes it, before and after its town's tracks have come (towns.ts).
import '../paintsNothing.ts';
import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Mesh } from 'three';
import { inRing } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { buildTile } from '../tileMeshes.ts';
import { trianglesAt } from '../ground/trianglesAt.ts';
import { sampleGrid } from '../terrain.ts';
import { rail, type RailData } from './railData.ts';
import { buildRailTile, edgeSections } from './trackMesh.ts';
import { townRails, tracksOf } from './towns.ts';

it('a town\'s tile never draws Älmhult\'s graph, loaded or not', async () => {
    expect(tracksOf('+0_+0', 0, 0)).toBe(rail);
    expect(tracksOf('+19_+36', 19, 36)).toBeNull();
    const t = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/tiles/+19_+36/tile.gen.json'), 'utf8')) as GenTile, railways = () => {
        const objs = buildTile(t, new Set());
        const n = objs.root.children.filter((o) => o.name === 'railway').length;
        objs.dispose();
        return n;
    };
    expect(railways()).toBe(0);
    const told: string[] = [];
    townRails.late = (id) => told.push(id);
    await townRails.fetch('dio');
    await new Promise((r) => setTimeout(r));
    townRails.late = null;
    expect(told).toEqual(['+19_+36']);
    expect(railways()).toBe(1);
});

it('no earth comes up through the ballast where Diö\'s platforms end', () => {
    const read = (f: string) => JSON.parse(readFileSync(resolve(process.cwd(), `../../town/${f}`), 'utf8')), t = read('tiles/+19_+36/tile.gen.json') as GenTile, data = read('areas/dio/rail.gen.json') as RailData;
    const made = buildRailTile(t, data)!, bed: Mesh[] = [];
    made.object.traverse((o) => { if (o.name === 'ballast') bed.push(o as Mesh); });
    const tops = bed.map((m) => { const p = m.geometry.getAttribute('position').array, i = m.geometry.index!.array; return { p, i, near: trianglesAt(p, i) }; });
    const over = (x: number, z: number) => {
        let y = -Infinity;
        for (const { p, i, near } of tops) for (const k of near(x, z)) {
            const [a, b, c] = [0, 1, 2].map((j) => i[k + j]! * 3) as [number, number, number], d = (p[b + 2]! - p[c + 2]!) * (p[a]! - p[c]!) + (p[c]! - p[b]!) * (p[a + 2]! - p[c + 2]!);
            if (Math.abs(d) < 1e-7) continue;
            const u = ((p[b + 2]! - p[c + 2]!) * (x - p[c]!) + (p[c]! - p[b]!) * (z - p[c + 2]!)) / d, v = ((p[c + 2]! - p[a + 2]!) * (x - p[c]!) + (p[a]! - p[c]!) * (z - p[c + 2]!)) / d;
            if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) y = Math.max(y, u * p[a + 1]! + v * p[b + 1]! + (1 - u - v) * p[c + 1]!);
        }
        return y;
    };
    const walls = t.areas.filter((a) => a.kind === 'platform'), wrong: string[] = [];
    let n = 0;
    for (const e of data.edges) {
        const S = edgeSections(e);
        for (let k = 0; k + 1 < S.length; k++) for (let f = 0; f < 1; f += 0.1) for (const o of [-2, -1.6, -1.2, -0.4, 0.4, 1.2, 1.6, 2]) {
            const a = S[k]!, b = S[k + 1]!, x = a.x + (b.x - a.x) * f - a.tz * o, z = a.z + (b.z - a.z) * f + a.tx * o;
            if (!data.stops.some((s) => [s.a, s.b].some((q) => Math.hypot(q[0] - x, q[1] - z) < 8)) || walls.some((w) => inRing(w.ring, x, z)) || x < t.bounds.minX || x > t.bounds.maxX || z < t.bounds.minZ || z > t.bounds.maxZ) continue;
            n++;
// (a few centimetres where the earth is as high as the rails' heads)
            if (over(x, z) < sampleGrid(t.terrain[0]!, x, z) - 0.03) wrong.push(`${x.toFixed(1)}, ${z.toFixed(1)}`);
        }
    }
    made.dispose();
    expect(n).toBeGreaterThan(300);
    expect(wrong).toEqual([]);
});
