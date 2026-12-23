// The bathing places on the real lakes: a jetty begins on land, ends over water one can jump into, and stands clear.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { inKommun, tileId, type Kommun } from '@elmhood/protocol';
import { windowOf } from '../world/water/farFiles.ts';
import { lakeDepth } from '../world/water/lake.ts';
import { cellCorner, lakesOf } from '../world/light/lightWork.ts';
import { along, onJetty } from './jetty.ts';
import { findsBy } from './finds.ts';
import { BATHS } from './places.ts';
import { DIVE_AT, REACH } from './rules.ts';

const root = resolve(process.cwd(), '../..');
const kommun = JSON.parse(readFileSync(resolve(root, 'town/kommun.gen.json'), 'utf8')) as Kommun;

it('every jetty goes from the shore out to where it is deep enough', async () => {
    expect(BATHS.length).toBeGreaterThan(2);
    expect(new Set(BATHS.map((b) => b.id)).size).toBe(BATHS.length);
    for (const { name, decks } of BATHS) {
        const fieldAt = async ([x, z]: [number, number]) => {
            const tx = Math.floor(x / 250), ty = Math.floor(-z / 250), c = cellCorner(tx, ty);
            return lakesOf(null, null, c.x, c.z, await windowOf(tx, ty)).at(x, z);
        };
        const j = decks[0]!, foot = await fieldAt(onJetty(j, 0, 0)), last = decks.at(-1)!, end = await fieldAt(onJetty(last, last.len, 0));
        expect(foot && foot.d, `${name}: the foot on land`).toBeGreaterThan(0);
        expect(foot && foot.d, `${name}: the foot by the shore`).toBeLessThan(6);
        expect(end && lakeDepth(-end.d), `${name}: deep at its end`).toBeGreaterThan(DIVE_AT);
        expect(inKommun(kommun, j.x, j.z), name).toBe(true);
        const finds = findsBy(last);
        expect(finds.map((f) => f.kind)).toEqual(['stone', 'paddle', 'boat']);
        for (const f of finds) {
            const lake = await fieldAt([f.x, f.z]);
            expect(lake && lakeDepth(-lake.d), name + ' ' + f.kind).toBeGreaterThan(DIVE_AT);
            expect(lake && -lake.d, name + ' ' + f.kind).toBeLessThan(REACH);
        }
        // no house on it
        const [mx, mz] = onJetty(j, j.len / 2, 0), f = resolve(root, 'town/tiles', tileId(Math.floor(mx / 250), Math.floor(-mz / 250)), 'tile.gen.json');
        if (!existsSync(f)) continue;
        for (const h of (JSON.parse(readFileSync(f, 'utf8')) as { buildings: { footprint: [number, number][] }[] }).buildings) for (const [x, z] of h.footprint) {
            const { a, b } = along(j, x, z);
            expect(a > -2 && a < j.len && Math.abs(b) < j.wid, `${name}: a house on it`).toBe(false);
        }
    }
}, 30_000);
