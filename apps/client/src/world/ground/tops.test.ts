import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { OVER, propTops, surfaceTops, topProps, type Surface } from './tops.ts';
import { shapeGround } from './shape.ts';
import { sampleGrid } from '../terrain.ts';
import type { StreetData } from './streetPaint.ts';
import { signSpot } from '../props/signSpot.ts';

// flat terrain at 10 over 0..20; a pavement 0.18 over it on x 0..4, z 0..4 (two triangles)
const grid = { step: 10, n: 3, origin: [0, 0] as [number, number], heights: Array(9).fill(10) };
const pave: Surface = { position: [0, 10.18, 0, 4, 10.18, 0, 4, 10.18, 4, 0, 10.18, 4], index: [0, 2, 1, 0, 3, 2] };
const tile = (props: GenTile['props']) => ({ id: 't', terrain: [grid], props } as unknown as GenTile);

describe('what furniture stands on', () => {
    it('is the pavement where there is one, by its middle; else the terrain; a bridge\'s own height stays', () => {
        const t = tile([
            { id: 'a', kind: 'bench', p: [1, 1], a: 0 },
            { id: 'b', kind: 'lamp', p: [8, 8] },
            { id: 'c', kind: 'lamp', p: [2, 2], y: 14 },
            { id: 'd', kind: 'bench', p: [4.3, 2], a: 0 },     // its end over the kerb, its middle not
        ]);
        const streets = { things: [{ k: 'shelter', p: [3, 3], a: 0 }, { k: 'bollard', p: [9, 9], a: 0 }], signs: [{ p: [0.5, 3.5], a: 0, s: ['stop'] }] } as unknown as StreetData;
        const tops = propTops(t, streets, [pave]);
        expect([...tops.props].map((y) => (Number.isNaN(y) ? null : +y.toFixed(3)))).toEqual([10.18, null, null, null]);
        expect([...tops.things].map((y) => (Number.isNaN(y) ? null : +y.toFixed(3)))).toEqual([10.18, null]);
        expect(tops.signs[0]).toBeCloseTo(10.18, 3);
        topProps(t, tops);
        expect(t.props.map((p) => p.top)).toEqual([tops.props[0], undefined, undefined, undefined]);
    });
    it("of a bus stop's sign is taken where it stands, beside the bench it was mapped in (props/signSpot.ts)", () => {
        // the bench at (5, 2) off the pavement, facing +z; the sign mapped in it stands at its end (3.7, 2), on the pavement
        const t = tile([{ id: 'b', kind: 'bench', p: [5, 2], a: 0 }, { id: 's', kind: 'bus_stop', p: [4.8, 2], a: 0 }]);
        const tops = propTops(t, undefined, [pave]);
        expect(Number.isNaN(tops.props[0]!)).toBe(true);
        expect(tops.props[1]).toBeCloseTo(10.18, 3);
    });
    it('is not a bridge over it: no higher than OVER above the terrain', () => {
        const deck: Surface = { position: [0, 16, 0, 4, 16, 0, 4, 16, 4, 0, 16, 4], index: [0, 2, 1, 0, 3, 2] };
        expect(surfaceTops([1], [1], grid, [deck])[0]).toBe(10);
        expect(OVER).toBeLessThan(6);
    });
    it('in every tile: nothing of furniture stands below the street surface under its middle', () => {
        const dir = resolve(process.cwd(), '../../town/tiles');
        const ids = readdirSync(dir).filter((d) => /^[+-]\d+_[+-]\d+$/.test(d));
        let n = 0, lifted = 0;
        const low: string[] = [];
        for (const id of ids) {
            const t = JSON.parse(readFileSync(`${dir}/${id}/tile.gen.json`, 'utf8')) as GenTile;
            if (!t.props.length) continue;
            const sp = `${dir}/${id}/streets.gen.json`, streets = existsSync(sp) ? JSON.parse(readFileSync(sp, 'utf8')) as StreetData : undefined;
            const ground = shapeGround(t, streets, []);
            const surfaces = [ground.surface, ground.structures].map((s) => s && { position: s.attributes.position.array, index: s.index!.array });
            topProps(t, propTops(t, streets, surfaces));
            for (const p of t.props) {
                if (p.y !== undefined) continue;
                n++;
                // (a bus stop's sign where it stands: props/signSpot.ts)
                const [x, z] = p.kind === 'bus_stop' ? signSpot(p.p[0], p.p[1], t.props) : p.p, y = p.top ?? sampleGrid(t.terrain[0], x, z);
                if (p.top !== undefined) lifted++;
                // the highest surface triangle over its middle, found the long way
                let under = sampleGrid(t.terrain[0], x, z);
                for (const s of surfaces) {
                    if (!s) continue;
                    const v = s.position, ix = s.index;
                    for (let k = 0; k < ix.length; k += 3) {
                        const [a, b, c] = [ix[k]! * 3, ix[k + 1]! * 3, ix[k + 2]! * 3];
                        const d = (v[b + 2]! - v[c + 2]!) * (v[a]! - v[c]!) + (v[c]! - v[b]!) * (v[a + 2]! - v[c + 2]!);
                        if (Math.abs(d) < 1e-7) continue;
                        const u = ((v[b + 2]! - v[c + 2]!) * (x - v[c]!) + (v[c]! - v[b]!) * (z - v[c + 2]!)) / d, w = ((v[c + 2]! - v[a + 2]!) * (x - v[c]!) + (v[a]! - v[c]!) * (z - v[c + 2]!)) / d;
                        if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue;
                        const h = u * v[a + 1]! + w * v[b + 1]! + (1 - u - w) * v[c + 1]!;
                        if (h > under && h < sampleGrid(t.terrain[0], x, z) + OVER) under = h;
                    }
                }
                if (y < under - 0.005) low.push(`${id} ${p.kind} ${p.id}: ${(under - y).toFixed(2)} m under`);
            }
        }
        expect(n).toBeGreaterThan(5000);
        expect(lifted).toBeGreaterThan(3000);
        expect(low.slice(0, 10)).toEqual([]);
    }, 120_000);
});
