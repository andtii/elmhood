import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openWorkshop } from './hand-made.ts';
import { TOWN } from './paths.ts';

// The town's own check (pnpm audit:town) and pnpm build-places build the hand-made houses without a browser: a file of the client's that asks for more of one as it
// loads stops them both, and nothing else notices.
test('a hand-made house is built without a browser', async () => {
  const tile = JSON.parse(readFileSync(join(TOWN, 'tiles/+0_+0/tile.gen.json'), 'utf8')) as { buildings: { id: string; base: number }[] }, gen = tile.buildings.find((b) => b.id === 'w50062075')!;
  const shop = await openWorkshop();
  try {
    await shop.load(join(TOWN, '../apps/client/src/device.ts'));
    const made = await shop.build(join(TOWN, 'tiles/+0_+0/buildings/w50062075/building.tsx'), { gen, heightAt: () => gen.base, topAt: () => gen.base });
    assert.ok(made.meshes.length > 0);
  } finally { await shop.close(); }
});
