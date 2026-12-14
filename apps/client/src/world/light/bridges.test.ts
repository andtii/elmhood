// The road bridges on the light ground, on the real region: which lie on the ground and why the others keep their
// gap, and the one on the road Älmhult-Diö over Södra stambanan (it needs ramps).
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { decodeMid, type MidBlock } from '../mid/format.ts';
import { blockHeight, bridgeOf, cellCorner, groundAt, lakesOf, LIGHT, railsNear, roadsNear } from './lightWork.ts';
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

    it('a bridge on the ground is laid as a road, the whole way; one with a gap is not', async () => {
        let laid = 0, gaps = 0;
        for (const r of allRoads()) {
            if (!r.b || (laid >= 5 && gaps >= 3)) continue;
            const j = await judge(r);
            if (!j) continue;
            const { parts } = roadsNear([r], j.c.x, j.c.z, j.rails, j.natural, j.ground);
            if (j.why === 'on the ground') {
                laid++;
                expect(parts.reduce((n, p) => n + p.pts.length, 0)).toBeGreaterThanOrEqual(j.pts.length);
            } else { gaps++; expect(parts.length).toBe(0); }
        }
        expect(laid).toBeGreaterThanOrEqual(5);
        expect(gaps).toBeGreaterThanOrEqual(3);
    }, 120_000);
});
