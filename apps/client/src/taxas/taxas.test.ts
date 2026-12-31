import { describe, expect, it } from 'vitest';
import file from '../../../../town/trails.gen.json';
import { lineDist, segsCross } from '../../../../packages/protocol/src/segment.ts';
import { hasTrail, trailWays } from '../world/light/trailWays.ts';
import { across } from '../world/ground/wheelTracks.ts';
import { cist, klint, MARKS, markPosts, pier, PIER_TOP, rest } from './model.ts';
import { cleared } from '../world/light/sites.ts';
import { AREA, CIST, KLINT, PIER, REST, TAXAS_CLEAR, TAXAS_TRAILS } from './places.ts';

type XZ = [number, number];
const ways = trailWays(file as never), lines = ways.map((w) => { const o: XZ[] = []; for (let i = 0; i < w.p.length; i += 2) o.push([w.p[i]! / 10, w.p[i + 1]! / 10]); return o; });
const off = (x: number, z: number) => Math.min(...lines.map((l) => lineDist(l, x, z)));
// a slope down to the west, as the klint's
const slope = (x: number) => 137 + Math.max(0, Math.min(26, (x - 2020) * 0.36));

describe('Taxås', () => {
    it('has its three trails on the ground, all within its area', () => {
        expect(ways).toHaveLength(TAXAS_TRAILS.length);
        for (const [x, z] of lines.flat()) expect(x > AREA.minX && x < AREA.maxX && z > AREA.minZ && z < AREA.maxZ).toBe(true);
        expect(hasTrail(2000, -9500, 250)).toBe(true);
        expect(hasTrail(0, 0, 250)).toBe(false);
    });
    it('has everything beside its trails, not on them', () => {
        expect(off(...KLINT.at)).toBeLessThan(5);
        expect(off(...PIER.from)).toBeLessThan(25);
        for (const p of [KLINT.table, KLINT.bench, CIST, ...REST]) { expect(off(p.x, p.z)).toBeGreaterThan(1.6); expect(off(p.x, p.z)).toBeLessThan(15); }
    });
    it('no tree stands between the railing and the shore, 25 degrees to each side', () => {
        const [x, z] = KLINT.at;
        for (let a = -25; a <= 25; a += 5) for (let d = 0; d < 200 / Math.cos(a * Math.PI / 180); d += 5) expect(cleared([TAXAS_CLEAR], x - d * Math.cos(a * Math.PI / 180), z + d * Math.sin(a * Math.PI / 180)), `${a}° ${d} m`).toBe(true);
        expect(cleared([TAXAS_CLEAR], ...PIER.from)).toBe(true);
    });
    it('the railing stands in no trail', () => {
        for (const r of KLINT.rails) for (let i = 0; i + 1 < r.length; i++) for (const l of lines) for (let k = 0; k + 1 < l.length; k++) expect(segsCross(r[i]!, r[i + 1]!, l[k]!, l[k + 1]!)).toBe(false);
    });
    it('is solid where it stands, and its seats each have a name', () => {
        const all = [klint(slope), cist(slope), pier(136, () => 134), ...REST.map((_, i) => rest(i, slope))];
        for (const a of all) { expect(a.m.triangles).toBeGreaterThan(20); expect(a.solid.triangles).toBeGreaterThan(0); }
        const keys = all.flatMap((a) => a.seats.map((s) => s.key));
        expect(new Set(keys).size).toBe(keys.length);
        expect(PIER_TOP).toBeGreaterThan(0.5);
    });
    it('a seat at a table faces the table', () => {
        const t = REST[0]!;
        for (const s of rest(0, slope).seats) { const d = Math.hypot(s.x - t.x, s.z - t.z), x = s.x - Math.sin(s.yaw) * 0.3, z = s.z - Math.cos(s.yaw) * 0.3; expect(Math.hypot(x - t.x, z - t.z)).toBeLessThan(d); }
    });
    it('a post stands beside the trail now and then', () => {
        const p = markPosts(file.trails.find((t) => t.id === TAXAS_TRAILS[0])!.lines[0]!);
        expect(p.length).toBeGreaterThan(1700 / MARKS - 5);
    });
    it('a footpath has no wheel tracks and no grass in its middle', () => {
        const a = across(1.3);
        expect(a[0]![1]).toEqual(a[1]![1]);
        expect(a[a.length - 1]![0]).toBeCloseTo(0.68);
        // (nor is it cleared as a road is: trodden snow, less than beside it)
        expect(a[0]![2]).toBeGreaterThan(across(3)[1]![2]); expect(a[0]![2]).toBeLessThan(a[2]![2]);
    });
});
