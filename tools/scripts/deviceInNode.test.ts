// The tools read the client's modules in Node, some with a small document of their own (townaudit): device.ts and the
// start's trace behind it must load there, and start nothing.
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('device.ts loads in Node, with a document and no window', async () => {
    const g = globalThis as { document?: unknown };
    g.document ??= { createElement: () => ({}) };
    const { TOUCH, LITE } = await import('../../apps/client/src/device.ts'), { before, lightest, stepped } = await import('../../apps/client/src/start/trace.ts');
    assert.deepEqual([TOUCH, LITE, before.died, lightest], [false, false, null, false]);
    stepped('titeln');   // (nothing to write to, and nothing left running: this test would hang)
});
