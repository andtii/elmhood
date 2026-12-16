// The game server asks every source outside the game through askFeed (server/src/feeds.velt), which has
// a time limit: with a bare fetch one that accepts and then says nothing stops its loop for good.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

test('only askFeed fetches in the game server', () => {
    const dir = join(import.meta.dirname, '../../server/src');
    const bare = readdirSync(dir).filter((f) => f.endsWith('.velt') && /\bfetch\(/.test(readFileSync(join(dir, f), 'utf8')));
    assert.deepEqual(bare, ['feeds.velt']);
    assert.match(readFileSync(join(dir, 'feeds.velt'), 'utf8'), /fetch\(url, \{ \.\.\.init, signal: AbortSignal\.timeout\(most\) \}\)/);
});
