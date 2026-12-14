import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
