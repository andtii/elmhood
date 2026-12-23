import { MeshBuilder } from '@elmhood/town-kit';
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { segDist } from '../../../../packages/protocol/src/segment.ts';
import { blockHeight } from '../world/light/lightWork.ts';
import { decodeMid, type MidBlock } from '../world/mid/format.ts';
import { along, GAP, piecesOf, PIECES, POWER_CLEARINGS, SIZE } from './lines.ts';
import { openedNear } from '../world/nature/opened.ts';
import { drawStand, wires } from './shapes.ts';

const blocks = new Map<string, MidBlock>();
const ground = (x: number, z: number) => {
    const id = `${Math.floor(x / 5000)}_${Math.floor(-z / 5000)}`;
    if (!blocks.has(id)) blocks.set(id, decodeMid(new Uint8Array(readFileSync(`../../town/far/f${id}.bin`))));
    return blockHeight(blocks.get(id)!, x, z);
};

describe('a line', () => {
    const line = (at: [number, number, number, 'mast' | 'pole'][], three = true) => piecesOf([{ id: 'w', three, at }]);
    it('has three wires on to the next, that hang between and meet at the mast', () => {
        const [a, b, c] = line([[0, 0, 100, 'mast'], [300, 0, 110, 'mast'], [600, 0, 100, 'mast']]);
        expect([a!.spans.length, b!.spans.length, c!.spans.length]).toEqual([3, 3, 0]);
        for (const k of [0, 1, 2]) expect(a!.spans[k]!.b).toEqual(b!.spans[k]!.a);
        const s = a!.spans[1]!, mid = along(s, 0.5);
        expect(mid[1]).toBeCloseTo((s.a[1] + s.b[1]) / 2 - s.sag, 6);
        expect(s.sag).toBeGreaterThan(3);
        // the beam lies across the line, half way between its two ways at a bend
        const [, bend] = line([[0, 0, 0, 'mast'], [100, 0, 0, 'mast'], [100, 100, 0, 'mast']]);
        expect(Math.abs(bend!.ax)).toBeCloseTo(Math.SQRT1_2, 6);
        expect(Math.abs(bend!.az)).toBeCloseTo(Math.SQRT1_2, 6);
    });
    it('has none where masts between are not mapped', () => expect(line([[0, 0, 0, 'mast'], [GAP + 50, 0, 0, 'mast']])[0]!.spans).toEqual([]));
    it('stands on pairs of poles where they are far apart', () => {
        expect(line([[0, 0, 0, 'pole'], [200, 0, 0, 'pole']])[0]!.what).toBe('frame');
        expect(line([[0, 0, 0, 'pole'], [60, 0, 0, 'pole']])[0]!.what).toBe('pole');
        // (all along a line alike: one long span over a road doesn't change it)
        expect(line([[0, 0, 0, 'pole'], [60, 0, 0, 'pole'], [220, 0, 0, 'pole'], [280, 0, 0, 'pole']]).map((p) => p.what)).toEqual(['pole', 'pole', 'pole', 'pole']);
    });
    it('is a mast once where two lines meet', () => {
        const at = (x: number): [number, number, number, 'mast'] => [x, 0, 0, 'mast'], all = piecesOf([{ id: 'a', three: true, at: [at(0), at(200)] }, { id: 'b', three: true, at: [at(200), at(400)] }]);
        expect(all.map((p) => !!p.again)).toEqual([false, false, true, false]);
    });
});

describe('the kommun\'s', () => {
    it('wires hang clear of the ground, all of them', () => {
        const low: string[] = [];
        for (const p of PIECES) for (const s of p.spans) for (let i = 0; i <= 20; i++) { const [x, y, z] = along(s, i / 20), h = y - ground(x, z); if (h < 5) low.push(`${x.toFixed(0)}, ${z.toFixed(0)}: ${h.toFixed(1)} m`); }
        expect(low).toEqual([]);
    });
    it('are few triangles, drawn whole', () => {
        const count = (near: boolean) => { const m = new MeshBuilder(); for (const p of PIECES) if (!p.again) drawStand(m, p, near); return m.pos.length / 9; };
        expect(count(false)).toBeLessThan(8000);
        const most = Math.max(...PIECES.map((p) => { const m = new MeshBuilder(); for (const q of PIECES) if (!q.again && Math.hypot(q.x - p.x, q.z - p.z) < 240) drawStand(m, q, true); return m.pos.length / 9; }));
        expect(most).toBeLessThan(3000);
        const at: number[] = [];
        wires(PIECES[0]!, true, at);
        expect(at.every(Number.isFinite)).toBe(true);
    });
    it('stand beside the roads out there, not in them', () => {
        type Road = { p: number[]; w?: number; k?: string };
        const roads = readdirSync('../../town/far').filter((f) => /^r-?\d+_-?\d+\.json$/.test(f)).flatMap((f) => (JSON.parse(readFileSync(`../../town/far/${f}`, 'utf8')) as { roads: Road[] }).roads), bad: string[] = [];
        for (const p of PIECES) for (const u of p.what === 'pole' ? [0] : [-1, 1]) {
            const half = p.what === 'mast' ? SIZE.mast.apart / 2 : SIZE.frame.apart / 2, x = p.x + p.ax * u * half, z = p.z + p.az * u * half;
            for (const r of roads) for (let i = 0; i + 3 < r.p.length; i += 2) { const [a, b, c, d] = r.p.slice(i, i + 4) as [number, number, number, number]; if (Math.abs(a / 10 - x) < 400 && Math.abs(b / 10 - z) < 400 && segDist(x, z, [a / 10, b / 10], [c / 10, d / 10]) < (r.w ?? 6.5) / 2 + 0.2) bad.push(`${p.what} ${x.toFixed(1)}, ${z.toFixed(1)} (${r.k})`); }
        }
        expect(bad).toEqual([]);
    });
    it('open the wood under them', () => {
        const p = PIECES.find((q) => q.spans.length && q.what === 'mast')!, m = along(p.spans[1]!, 0.5);
        const near = openedNear({ minX: m[0] - 5, maxX: m[0] + 5, minZ: m[2] - 5, maxZ: m[2] + 5 });
        expect(near.length).toBeGreaterThan(0);
        expect(near.length).toBeLessThan(6);
        for (const c of POWER_CLEARINGS) expect(Math.hypot(c.pts[1]![0] - c.pts[0]![0], c.pts[1]![1] - c.pts[0]![1])).toBeLessThanOrEqual(60.001);
    });
});
