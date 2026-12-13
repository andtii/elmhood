// The rails' layer hears the towns' tracks and the line between them, not only Älmhult's.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { rail, type RailData } from '../world/rail/railData.ts';
import { trackDist } from './tracks.ts';

const TOWN = resolve(process.cwd(), '../../town');
const read = (f: string) => JSON.parse(readFileSync(`${TOWN}/${f}`, 'utf8')) as RailData;
const mid = (d: RailData) => { const e = d.edges.find((x) => x.pts.length > 1)!; const p = e.pts[Math.floor(e.pts.length / 2)]!; return [p[0], p[2]] as const; };

describe('the nearest track', () => {
    it('is a town\'s own beside its tracks, where Älmhult\'s are far away', () => {
        for (const key of ['osby', 'killeberg', 'dio']) {
            const town = read(`areas/${key}/rail.gen.json`), [x, z] = mid(town);
            expect(trackDist(x + 10, z, 45, [rail])).toBe(Infinity);
            expect(trackDist(x + 10, z, 45, [rail, town])).toBeLessThan(11);
        }
    });
    it('is the line between the towns', () => {
        const line = read('line.gen.json');
        // a point of the line far from every town
        const e = line.edges.reduce((a, b) => (b.len > a.len ? b : a));
        const p = e.pts[Math.floor(e.pts.length / 2)]!;
        expect(trackDist(p[0] + 5, p[2], 45, [rail, null])).toBe(Infinity);
        expect(trackDist(p[0] + 5, p[2], 45, [rail, null, line])).toBeLessThan(6);
    });
    it('is Älmhult\'s by its station as before', () => {
        const [x, z] = mid(rail);
        expect(trackDist(x, z + 3, 45, [rail, null, null])).toBeLessThan(4);
    });
});
