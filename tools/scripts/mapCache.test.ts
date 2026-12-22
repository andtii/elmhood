import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs, { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { mapFiles, mapInputs, mapKey } from './mapCache.ts';

const root = resolve(import.meta.dirname, '..', '..');
// the pixels are what counts here: packed quickly (mapimage.ts)
process.env.ELMHOOD_MAP_QUICK = '1';

test('every file the picture is drawn from is in its fingerprint', async () => {
    const { renderArea, renderTown } = await import('./mapimage.ts');
    const { renderCountrySync } = await import('./countrymap.ts');
    const { renderRegion } = await import('./regionmap.ts');
    const read = new Set<string>(), real = fs.readFileSync as (...a: unknown[]) => unknown;
    const spy = mock.method(fs, 'readFileSync', ((...a: unknown[]) => { read.add(resolve(String(a[0]))); return real(...a); }) as typeof fs.readFileSync);
    syncBuiltinESMExports();
    try {
        renderTown(root);
        renderArea(root, 'dio');
        // its workers draw with the same function, chunk by chunk: one chunk reads all that any of them does
        renderRegion(root, renderCountrySync(root, [], [[0, 0]]));
    } finally { spy.mock.restore(); syncBuiltinESMExports(); }
    assert.ok(read.size > 100, `only ${read.size} files read: the spy saw nothing`);
    const known = new Set(mapInputs(root));
    assert.deepEqual([...read].filter((f) => !known.has(f)), []);
});

test('kept under its fingerprint: drawn once, drawn again when something it is made from changes', async () => {
    const at = mkdtempSync(join(tmpdir(), 'elmhood-map-'));
    try {
        for (const d of ['town/tiles/+0_+0', 'town/far', 'tools/scripts']) mkdirSync(join(at, d), { recursive: true });
        writeFileSync(join(at, 'town/tiles/+0_+0/tile.gen.json'), '{}');
        writeFileSync(join(at, 'town/tiles/+0_+0/tile.tsx'), '1');
        writeFileSync(join(at, 'tools/scripts/mapimage.ts'), '1');
        let drawn = 0;
        const draw = async () => { drawn++; return new Map([['manifest.json', Buffer.from(`${drawn}`)], ['region/c0_0.png', Buffer.from([1, 2])]]); };
        const first = await mapFiles(at, 'kept', draw), again = await mapFiles(at, 'kept', draw);
        assert.equal(drawn, 1);
        assert.deepEqual([...again], [...first]);
        assert.equal(readdirSync(join(at, 'kept')).length, 1, 'nothing half written is left');

        const key = mapKey(at);
        writeFileSync(join(at, 'town/tiles/+0_+0/tile.tsx'), '2');
        assert.equal(mapKey(at), key, 'hand-made content is not on the map');
        for (const f of ['town/tiles/+0_+0/tile.gen.json', 'town/far/f0_0.bin', 'tools/scripts/mapimage.ts']) {
            const before = mapKey(at);
            writeFileSync(join(at, f), '3');
            assert.notEqual(mapKey(at), before, f);
        }
        assert.equal((await mapFiles(at, 'kept', draw)).get('manifest.json')!.toString(), '2');

        await mapFiles(at, '', draw);
        await mapFiles(at, '', draw);
        assert.equal(drawn, 4, 'without a folder it is drawn every time');
    } finally { rmSync(at, { recursive: true }); }
});
