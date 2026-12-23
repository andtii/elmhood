import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BAYS } from '@elmhood/buses';
import { edgeDist, inRing } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { BENCH_HALF, BESIDE, IN_BENCH, signSpot } from './signSpot.ts';

describe('a bus stop sign', () => {
    it('stands where the map has it, unless that is in a bench: then beside the end it is nearer', () => {
        const bench = { kind: 'bench', p: [10, 20], a: 0.5 };
        expect(signSpot(14, 20, [bench])).toEqual([14, 20]);
        const [x, z] = signSpot(10.2, 20, [bench]);
        const along = (x - 10) * Math.cos(0.5) - (z - 20) * Math.sin(0.5), off = (x - 10) * Math.sin(0.5) + (z - 20) * Math.cos(0.5);
        expect(along).toBeCloseTo(BENCH_HALF + BESIDE, 6);
        expect(off).toBeCloseTo(0, 6);
        const [x2] = signSpot(9.8, 20, [bench]);
        expect(x2).toBeLessThan(10);
        expect(signSpot(10.2, 20, [{ ...bench, kind: 'lamp' }])).toEqual([10.2, 20]);
    });
    it('stands on the kerb by its bay at the terminal, on the pavement, not in the lanes: each on an island of its own side', () => {
        const t = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/tiles/+0_-1/tile.gen.json'), 'utf8')) as GenTile;
        const islands = t.areas.filter((a) => a.kind === 'paved').map((a) => a.ring), lanes = t.areas.filter((a) => a.kind === 'bus_station').map((a) => a.ring);
        const signs = t.props.filter((p) => p.kind === 'bus_stop' && lanes.some((r) => inRing(r, p.p[0], p.p[1])));
        expect(signs.map((s) => s.p.join()).sort()).toEqual(Object.values(BAYS).map((b) => `${b.sign[0]},${b.sign[1]}`).sort());
        for (const [letter, b] of Object.entries(BAYS)) {
            const [x, z] = signSpot(b.sign[0], b.sign[1], t.props), island = islands.find((r) => inRing(r, x, z));
            expect(island, letter).toBeDefined();
            const off = edgeDist(island!, x, z);
            expect(off, letter).toBeGreaterThan(0.2); expect(off, letter).toBeLessThan(1.2);
            expect(Math.hypot(x - b.x, z - b.z), letter).toBeLessThan(3);
        }
    });
    it('is out of the benches in every tile', () => {
        const dir = resolve(process.cwd(), '../../town/tiles');
        const ids = readdirSync(dir).filter((d) => /^[+-]\d+_[+-]\d+$/.test(d));
        expect(ids.length).toBeGreaterThan(100);
        for (const id of ids) {
            const t = JSON.parse(readFileSync(`${dir}/${id}/tile.gen.json`, 'utf8')) as GenTile;
            for (const s of t.props.filter((p) => p.kind === 'bus_stop')) {
                const [x, z] = signSpot(s.p[0], s.p[1], t.props);
                for (const b of t.props.filter((p) => p.kind === 'bench')) expect(Math.hypot(x - b.p[0], z - b.p[1]), `${s.id} by ${b.id}`).toBeGreaterThan(IN_BENCH);
            }
        }
    });
});
