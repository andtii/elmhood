// No made-up home looks the same as one over its tile's edge, and next to none had to change for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NEIGHBOURS, houseLook, isHouse, nearCopy, type GenBuilding } from '../../packages/town-kit/src/index.ts';
import { buildingsAsLoaded } from '../../apps/client/src/world/asLoaded.ts';
import { genOf, knownOf, seenOf, withGround } from './loadedTiles.ts';
import { lookAgain } from './lookAgain.ts';
import { meantAlike, twins } from './townRules.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const of = (known: typeof knownOf) => readdirSync(join(ROOT, 'town/tiles')).filter((d) => /^[+-]\d+_[+-]\d+$/.test(d)).flatMap((tile) => {
    const gen = genOf(ROOT, tile)!, k = known(ROOT, gen);
    return buildingsAsLoaded(withGround(ROOT, gen), k).filter((b) => isHouse(b) && !k.hand(b.id)).map((b) => ({ id: b.id, tile, x: b.obb.cx, z: b.obb.cz, b, seen: !!k.looks?.[b.id.split('~')[0]!] }));
});
const look = (b: GenBuilding) => { const l = houseLook(b); return JSON.stringify([l.type, l.style, l.wall.getHexString(), l.roof.getHexString(), b.porch, b.windows, b.garageDoor, b.chimney]); };

test('of each pair over an edge one takes another look, and nobody else', () => {
    const now = of(knownOf), was = new Map(of(seenOf).map((h) => [h.id, h])), again = new Set(Object.values(lookAgain(ROOT)).flatMap((o) => Object.keys(o)));
    assert.deepEqual(twins(now, NEIGHBOURS, (a, b) => nearCopy(a.b, b.b), (a, b) => meantAlike({ row: a.b.row, seen: a.seen }, { row: b.b.row, seen: b.seen })).map((f) => f.what), []);
    assert.deepEqual(now.filter((h) => look(h.b) !== look(was.get(h.id)!.b)).map((h) => h.id).sort(), [...again].sort());
    assert.ok(again.size < 60, `${again.size} homes`);
    // what somebody said of a home stays: only what is made up changes
    for (const h of now) if (again.has(h.id)) { const gen = genOf(ROOT, h.tile)!.buildings.find((b) => b.id === h.id)!; if (gen.colour) assert.equal(h.b.colour, was.get(h.id)!.b.colour); }
});
