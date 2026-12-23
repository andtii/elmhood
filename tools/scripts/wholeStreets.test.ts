// A street's pavements are the same in every tile it passes, in all of the towns.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { GenTile } from '../../packages/town-kit/src/index.ts';
import { BUILT_UP_LAND, onBuiltUp } from '../../packages/protocol/src/frontage.ts';
import { pavementsOn } from '../../packages/protocol/src/pavements.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';
import { tileId } from '../../packages/protocol/src/grid.ts';
import { DRIVE } from '../../apps/client/src/world/ground/carriageway.ts';
import { almhultTileIds, townKeys, townTileIds } from '../pipeline/src/town-tiles.ts';
import { cutPavements, type Road } from './townRules.ts';
import { wholeStreets } from './wholeStreets.ts';

const ROOT = resolve(import.meta.dirname, '../..');

test('no pavement stops where a tile ends, and by their own pieces many would', () => {
    const cut = (whole: boolean) => ['', ...townKeys(ROOT)].flatMap((town) => {
        const pieces = (town ? townTileIds(ROOT, town) : almhultTileIds(ROOT)).flatMap((tile) => {
            const t = tiles.get(tile) ?? tiles.set(tile, JSON.parse(readFileSync(join(ROOT, 'town/tiles', tile, 'tile.gen.json'), 'utf8')) as GenTile).get(tile)!, says = whole ? wholeStreets(ROOT, t, town) : {};
            const land = t.areas.filter((a) => BUILT_UP_LAND.has(a.kind)), roads = pavementsOn(town, (t.roads as Road[]).filter((r) => DRIVE.has(r.kind) && r.pts.length > 1).map((r) => ({ ...r, ...says[r.edge] })), DRIVE);
            return roads.map((r) => ({ tile, r, land: onBuiltUp(r.pts, ([x, z]) => land.some((a) => inRing(a.ring, x, z) && !a.holes?.some((h) => inRing(h, x, z)))) }));
        });
        return cutPavements(pieces, ([x, z]) => tileId(Math.floor(x / 250), Math.floor(-z / 250)));
    });
    const tiles = new Map<string, GenTile>();
    assert.deepEqual(cut(true).map((f) => f.what), []);
    assert.ok(cut(false).length > 100);
});
