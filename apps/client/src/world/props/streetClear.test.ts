// The pipeline keeps mapped trees and street furniture off carriageways, kerbs, crossings, rails
// and out of buildings (packages/protocol/src/street.ts): check it in every generated tile.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { streetGround } from '../../physics/props/spawn.ts';

const TILES = resolve(process.cwd(), '../../town/tiles') + '/';   // tests run in apps/client
const ids = readdirSync(TILES).filter((d) => /^[+-]\d+_[+-]\d+$/.test(d));
const MAPPED_TREE = new Set(['t', 'tb', 'tn']);
const AT_CROSSING = new Set(['crossing', 'signals']);

describe('generated tiles', () => {
    it('have no mapped tree, bench, bin, lamp or sign in the road, on a crossing, by the rails or in a building', () => {
        const wrong: string[] = [];
        let n = 0;
        for (const id of ids) {
            const t = JSON.parse(readFileSync(`${TILES}${id}/tile.gen.json`, 'utf8')) as GenTile;
            const g = streetGround(t);
            const check = (what: string, x: number, z: number, crossingOk = false) => {
                n++;
                const why = g.why(x, z, { crossingOk });
                if (why.length) wrong.push(`${id} ${what} ${x},${z}: ${why.join('+')}`);
            };
            for (const [x, z, , hint] of t.trees as [number, number, number, string][]) if (MAPPED_TREE.has(hint)) check('tree', x, z);
            for (const p of t.props) {
                if (p.kind === 'school' || p.kind === 'kindergarten' || !['lamp', 'bench', 'waste_basket', 'bicycle_parking', 'bus_stop',
                    'stop', 'give_way', 'signals', 'crossing'].includes(p.kind)) continue;
                if (p.y !== undefined) continue;     // on a bridge's edge, over whatever runs below
                check(`${p.kind} ${p.id}`, p.p[0], p.p[1], AT_CROSSING.has(p.kind));
            }
        }
        expect(n).toBeGreaterThan(100);
        expect(wrong).toEqual([]);
    });
});
