import { describe, expect, it } from 'vitest';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { tileId } from '@elmhood/protocol';
import { genOf } from '../../../../../tools/scripts/loadedTiles.ts';
import { DRIVE } from '../ground/carriageway.ts';
import { pondGap, tileLevels, withPonds } from './tileLevels.ts';
import { OUTSIDE } from './townLakes.ts';

const grid = (x = 0) => ({ origin: [x, 0] as XZ, n: 5, step: 5, heights: Array<number>(25).fill(100) });
const pond = () => ({
    id: 'test', bounds: { minX: 0, minZ: 0, maxX: 20, maxZ: 20 },
    terrain: [grid()], roads: [], rails: [],
    areas: [{ kind: 'water', ring: [[2, 5], [18, 5], [18, 17], [2, 17]] }],
}) as unknown as GenTile;

describe('small water', () => {
    it('finds the low point between corners and leaves a mapped level alone', () => {
        const t = pond();
        t.terrain[0]!.heights[7] = 99;
        const table = [null];
        expect(withPonds(t, table)).toEqual([99 - OUTSIDE]);
        expect(table).toEqual([null]);
        expect(withPonds(t, [98])).toEqual([98]);
    });

    it('leaves a clipped pond or a crossing path alone', () => {
        const t = pond();
        t.areas[0]!.ring[0]![0] = 0;
        expect(withPonds(t)).toBeUndefined();
        t.areas[0]!.ring[0]![0] = 2;
        t.roads.push({ kind: 'path', width: 1, edge: 'p', pts: [[0, 10], [20, 10]] });
        expect(withPonds(t)).toBeUndefined();
    });

    it('keeps the new beds clear of mapped buildings, paths and hedges, including across tile edges', () => {
        const root = resolve(process.cwd(), '../..');
        let count = 0, building = Infinity, path = Infinity, road = Infinity, hedge = Infinity;
        for (const id of readdirSync(resolve(root, 'town/tiles'))) {
            const t = genOf(root, id);
            if (!t) continue;
            const old = tileLevels(id), levels = withPonds(t, old);
            if (!levels || levels === old) continue;
            const areas = t.areas.filter((a) => a.kind === 'water');
            for (const [k, l] of levels.entries()) {
                if (l === null || old?.[k] != null) continue;
                count++;
                const { ring } = areas[k]!;
                for (let x = t.tx - 1; x <= t.tx + 1; x++) for (let y = t.ty - 1; y <= t.ty + 1; y++) {
                    const n = genOf(root, tileId(x, y));
                    if (!n) continue;
                    for (const b of n.buildings) building = Math.min(building, pondGap(ring, b.footprint, true));
                    for (const b of n.barriers ?? []) if (b.kind === 'hedge') hedge = Math.min(hedge, pondGap(ring, b.pts));
                    for (const r of n.roads) if (!r.tunnel && !r.bridge) {
                        const gap = pondGap(ring, r.pts) - r.width / 2;
                        if (DRIVE.has(r.kind)) road = Math.min(road, gap);
                        else path = Math.min(path, gap);
                    }
                }
            }
        }
        console.log({ count, building, path, hedge, road });
        expect(count).toBeGreaterThan(0);
        expect(Math.min(building, path, hedge, road)).toBeGreaterThan(0);
    }, 60_000);
});
