// The tools make the tiles with the client's own code (town-audit.ts and others), which node runs with the types only taken away:
// a constructor's `private readonly x` or a JSON import without `with { type: 'json' }` anywhere in it stops them all.
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('what makes a tile runs in plain node', async () => {
    const { workTile } = await import('../../apps/client/src/world/tileWork.ts');
    assert.equal(typeof workTile, 'function');
});
