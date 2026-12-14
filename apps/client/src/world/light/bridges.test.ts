// The road bridges on the light ground, on the real region: which lie on the ground and why the others keep their
// gap, and the one on the road Älmhult-Diö over Södra stambanan (it needs ramps).
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { decodeMid, type MidBlock } from '../mid/format.ts';
import { blockHeight, bridgeOf, cellCorner, groundAt, inOneCell, lakesOf, LIGHT, railsNear, roadsNear } from './lightWork.ts';
import { pointsOf, type FarRoad } from './roads.ts';
import { windowOf } from '../water/farFiles.ts';

const root = resolve(process.cwd(), '../..');
const line = JSON.parse(readFileSync(resolve(root, 'town/line.gen.json'), 'utf8')) as { edges: { pts: [number, number, number][] }[] };
const blocks = new Map<string, MidBlock | null>();
function block(x: number, z: number) {
    const k = `${Math.floor(x / 5000)}_${Math.floor(-z / 5000)}`;
    if (!blocks.has(k)) {
        const f = resolve(root, `town/far/f${k}.bin`);
        blocks.set(k, existsSync(f) ? decodeMid(new Uint8Array(readFileSync(f))) : null);
    }
    return blocks.get(k)!;
}
const cellOf = (x: number, z: number) => ({ tx: Math.floor(x / LIGHT), ty: Math.floor(-z / LIGHT) });
const allRoads = () => readdirSync(resolve(root, 'town/far')).filter((n) => /^r-?\d+_-?\d+\.json$/.test(n)).flatMap((n) => (JSON.parse(readFileSync(resolve(root, 'town/far', n), 'utf8')) as { roads: FarRoad[] }).roads);
async function judge(r: FarRoad) {
    const pts = pointsOf(r), [mx, mz] = pts[Math.floor(pts.length / 2)]!, b = block(mx, mz);
    if (!b) return null;
    const { tx, ty } = cellOf(mx, mz), rails = railsNear(line.edges, tx, ty), c = cellCorner(tx, ty), lakes = lakesOf(null, null, c.x, c.z, await windowOf(tx, ty));
    const natural = (x: number, z: number) => blockHeight(b, x, z), ground = (x: number, z: number) => groundAt(b, rails, x, z, lakes);
    return { why: bridgeOf(pts, rails, natural, ground), pts, c, rails, natural, ground };
}

describe('bridges on the light ground', () => {
    it('every road bridge out there: on the ground, or a reason for its gap', async () => {
        const why: Record<string, number> = {};
        for (const r of allRoads()) {
            if (!r.b) continue;
            const j = await judge(r);
            const k = j?.why ?? 'no far block';
            why[k] = (why[k] ?? 0) + 1;
        }
        console.log('road bridges on the light ground:', JSON.stringify(why));
        expect(why['low over the line']).toBe(5);
        expect(why['on the ground']).toBeGreaterThan(90);
    }, 120_000);

    it('the bridge over Södra stambanan on the road Älmhult-Diö keeps its gap: the line is at ground level there (it needs ramps)', async () => {
        const bridge = allRoads().find((r) => r.b && pointsOf(r).some(([x, z]) => Math.hypot(x - 2895, z + 5530) < 30))!;
        expect((await judge(bridge))!.why).toBe('low over the line');
    }, 120_000);

    it('every cell a bridge touches agrees: laid by the one cell it lies in wholly, or by none', async () => {
        let laid = 0, edge = 0;
        for (const r of allRoads()) {
            if (!r.b) continue;
            const pts = pointsOf(r), xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
            const cells: { tx: number; ty: number }[] = [];
            // every cell whose roadsNear takes it (15 m round the cell)
            for (let tx = Math.floor((Math.min(...xs) - 16) / LIGHT); tx <= Math.floor((Math.max(...xs) + 16) / LIGHT); tx++)
                for (let ty = Math.floor(-(Math.max(...zs) + 16) / LIGHT); ty <= Math.floor(-(Math.min(...zs) - 16) / LIGHT); ty++) cells.push({ tx, ty });
            const by: { tx: number; ty: number }[] = [];
            for (const { tx, ty } of cells) {
                const c = cellCorner(tx, ty), b = block(c.x + 1, c.z + 1);
                if (!b) continue;
                const rails = railsNear(line.edges, tx, ty), lakes = lakesOf(null, null, c.x, c.z, await windowOf(tx, ty));
                const { parts } = roadsNear([r], c.x, c.z, rails, (x, z) => blockHeight(b, x, z), (x, z) => groundAt(b, rails, x, z, lakes));
                if (parts.length) by.push({ tx, ty });
            }
            expect(by.length).toBeLessThanOrEqual(1);
            if (by.length) { laid++; const c = cellCorner(by[0]!.tx, by[0]!.ty); expect(inOneCell(pts, c.x, c.z)).toBe(true); }
            else if (!cells.some(({ tx, ty }) => { const c = cellCorner(tx, ty); return inOneCell(pts, c.x, c.z); })) edge++;
        }
        console.log(`road bridges laid: ${laid}, over a cell's edge (gap kept): ${edge}`);
        expect(laid).toBeGreaterThan(80);
    }, 300_000);

    it('a bridge on the ground is laid as a road, the whole way; one with a gap is not', async () => {
        let laid = 0, gaps = 0;
        for (const r of allRoads()) {
            if (!r.b || (laid >= 5 && gaps >= 3)) continue;
            const j = await judge(r);
            if (!j) continue;
            const { parts } = roadsNear([r], j.c.x, j.c.z, j.rails, j.natural, j.ground);
            if (j.why === 'on the ground' && inOneCell(j.pts, j.c.x, j.c.z)) {
                laid++;
                expect(parts.reduce((n, p) => n + p.pts.length, 0)).toBeGreaterThanOrEqual(j.pts.length);
            } else if (j.why !== 'on the ground') { gaps++; expect(parts.length).toBe(0); }
        }
        expect(laid).toBeGreaterThanOrEqual(5);
        expect(gaps).toBeGreaterThanOrEqual(3);
    }, 120_000);
});
