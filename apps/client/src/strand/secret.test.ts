// The portal is a secret: what the game lists, marks or tells of has nothing of it, nor of who is on the beach.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { friendRows } from '../friends/rules.ts';
import { STATIC_POIS } from '../map/marks.ts';
import { MID, WOOD } from './place.ts';
import { unseenThere } from './unseen.ts';

const SRC = join(import.meta.dirname, '..'), ROOT = join(SRC, '../../..');
const TELLS = /menorca|strandportal|hemlig portal|solhatt/i;

it('no mark on the map is near it, and none names it', () => {
    for (const p of STATIC_POIS) {
        expect(Math.hypot(p.x - WOOD.x, p.z - WOOD.z)).toBeGreaterThan(150);
        expect(JSON.stringify(p)).not.toMatch(TELLS);
    }
});

it('the news, the places and the texts of the search, the map, the menu, the games and the help say nothing of it', () => {
    const files = [join(ROOT, 'town/places.gen.json'), ...readdirSync(join(ROOT, 'news')).filter((f) => f.endsWith('.json')).map((f) => join(ROOT, 'news', f))];
    for (const dir of ['search', 'map', 'hud', 'games', 'start']) for (const f of readdirSync(join(SRC, dir))) if (/\.tsx?$/.test(f) && !f.includes('.test.')) files.push(join(SRC, dir, f));
    expect(files.length).toBeGreaterThan(50);
    expect(files.filter((f) => TELLS.test(readFileSync(f, 'utf8')))).toEqual([]);
});

it('where somebody on the beach is, nobody is told: not on the map, and no friend can jump there', () => {
    const roster = unseenThere([{ id: 1, pid: 'a', name: 'A', x: MID.x + 9, z: MID.z - 20, look: '' }, { id: 2, pid: 'b', name: 'B', x: 74, z: -60, look: '' }]);
    expect([roster[0]!.x, roster[0]!.z]).toEqual([NaN, NaN]);
    expect([roster[1]!.x, roster[1]!.z]).toEqual([74, -60]);
    const rows = friendRows([{ pid: 'a', name: 'A' }, { pid: 'b', name: 'B' }] as never, roster as never, [], 9);
    expect(rows.map((r) => [r.id, r.go])).toEqual([[1, 'Hittar inte hen just nu.'], [2, true]]);
});
