import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import region from '../../../../../town/region.json';
import { townOfTile, type TownBox } from '../stream/towns.ts';
import { buildRailTile } from './trackMesh.ts';
import type { RailData } from './railData.ts';
import { TownRails } from './towns.ts';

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

    it('a tile made before its town\'s tracks came has none, and is told of when they come after failures', async () => {
        const tracks = { edges: [] } as unknown as RailData, waits: number[] = [];
        let tries = 0, ready = () => {};
        const online = new Promise<void>((r) => { ready = r; });
        const rails = new TownRails(async () => { if (++tries < 3) throw new Error('offline'); return tracks; }, async (ms) => { waits.push(ms); await online; });
        const told: string[] = [];
        rails.late = (id) => told.push(id);
        expect(await rails.fetch('dio')).toBeNull();                  // the first try failed: the tile isn't held up
        expect(rails.draw('dio', '+19_+36')).toBeNull();
        expect(rails.draw('dio', '+19_+35')).toBeNull();
        expect(await rails.fetch('dio')).toBeNull();                  // another tile: no fetch of its own
        expect(tries).toBe(1);
        ready();
        await new Promise((r) => setTimeout(r));
        expect(tries).toBe(3);
        expect(waits).toEqual([2000, 4000]);
        expect(told).toEqual(['+19_+36', '+19_+35']);                 // each made again, once
        expect(rails.draw('dio', '+19_+36')).toBe(tracks);
    });
});
