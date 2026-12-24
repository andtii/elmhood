// The Worker's tables made once per isolate (deploy/cloudflare/src/schema.ts), whatever becomes of
// the request that came first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onceSchema } from '../../deploy/cloudflare/src/schema.ts';

const db = {} as never;

test('a first request that ends before its tables are made holds nobody up', async () => {
    let runs = 0;
    const ensure = onceSchema(() => (++runs === 1 ? new Promise<void>(() => {}) : Promise.resolve()));
    void ensure(db);   // the visitor left: this one never settles
    const later = await Promise.race([ensure(db).then(() => 'made'), new Promise((ok) => setTimeout(ok, 200, 'stuck'))]);
    assert.equal(later, 'made');
    await ensure(db);
    assert.equal(runs, 2, 'made: not run again');
});

test('a failure is told, and the next request tries again', async () => {
    let runs = 0;
    const ensure = onceSchema(async () => { if (++runs === 1) throw new Error('no database'); });
    await assert.rejects(ensure(db), /no database/);
    await ensure(db);
    await ensure(db);
    assert.equal(runs, 2);
});
