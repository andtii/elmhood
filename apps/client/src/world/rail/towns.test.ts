import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import region from '../../../../../town/region.json';
import { townOfTile, type TownBox } from '../stream/towns.ts';
import { buildRailTile } from './trackMesh.ts';
import type { RailData } from './railData.ts';

const towns = region.towns as TownBox[];
const read = (f: string) => JSON.parse(readFileSync(resolve(process.cwd(), '../../town', f), 'utf8'));

describe('the towns\' tracks', () => {
    it('a tile belongs to the town whose box it lies in, as the pipeline cuts them', () => {
        expect(townOfTile(towns, 19, 36)).toBe('dio');
        expect(townOfTile(towns, 16, 35)).toBe('dio');
        expect(townOfTile(towns, 24, 44)).toBe('dio');
        expect(townOfTile(towns, 15, 35)).toBe('');
        expect(townOfTile(towns, 31, 49)).toBe('liatorp');
        expect(townOfTile(towns, 0, 0)).toBe('');
        expect(townOfTile(towns, -7, -6)).toBe('');
    });
    it('Diö\'s station tile draws Diö\'s tracks; with Älmhult\'s graph it has none', () => {
        const t = read('tiles/+19_+36/tile.gen.json') as GenTile;
        const dio = read('areas/dio/rail.gen.json') as RailData;
        const own = buildRailTile(t, dio);
        expect(own).not.toBeNull();
        let tris = 0;
        own!.object.traverse((o) => { const g = (o as { geometry?: { index: { count: number } | null; attributes: { position: { count: number } } } }).geometry; if (g) tris += (g.index?.count ?? g.attributes.position.count) / 3; });
        expect(tris).toBeGreaterThan(1000);
        own!.dispose();
        expect(buildRailTile(t)).toBeNull();
    });
});
