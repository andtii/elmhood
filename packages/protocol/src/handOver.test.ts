import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepRounds, OWED_KEY, SAVE_KEY, type KeeperIo } from './gameSave.ts';
import { handOver, oweHandOver } from './handOver.ts';
import { keepTrains, TRAINS_KEY } from './trainKeep.ts';

const NOW = 1_800_000_000_000, rounds = JSON.stringify({ v: 1, at: NOW, rounds: [{}] });
function server(answer: (act: string) => { status: number; text: string } | null) {
  const store = new Map<string, string>([[SAVE_KEY, rounds]]), acts: string[] = [];
  const io: KeeperIo = {
    order: async (o) => { acts.push(o.act); return answer(o.act); }, sign: async () => 'sum',
    get: async (k) => store.get(k), put: async (k, v) => { store.set(k, v); }, delete: async (k) => { store.delete(k); },
  };
  return { io, store, acts };
}
const ok = () => ({ status: 200, text: '{"rounds":1}' });

test('what is owed is handed over once', async () => {
  const s = server(ok);
  assert.equal(await handOver(s.io, NOW), null, 'nothing owed');
  assert.deepEqual(s.acts, []);
  await oweHandOver(s.io, NOW);
  assert.equal(await handOver(s.io, NOW), 1);
  assert.equal(s.store.has(OWED_KEY), false);
  assert.equal(await handOver(s.io, NOW), null);
  assert.deepEqual(s.acts, ['restore']);
});

test('until then the new server isn\'t asked for its own, which would wipe what is kept', async () => {
  const s = server(() => ({ status: 200, text: JSON.stringify({ v: 1, at: NOW, rounds: [] }) }));
  s.store.set(TRAINS_KEY, 'the trains');
  await oweHandOver(s.io, NOW);
  assert.equal(await keepRounds(s.io), false);
  assert.equal(await keepTrains(s.io), false);
  assert.deepEqual([s.acts, s.store.get(SAVE_KEY), s.store.get(TRAINS_KEY)], [[], rounds, 'the trains']);
});

test('a part that fails doesn\'t stop the rest, nor is it tried for ever', async () => {
  const s = server(ok), sign = s.io.sign;
  let first = true;
  s.io.sign = async (t) => { if (first) { first = false; throw new Error('no key'); } return sign(t); };
  await oweHandOver(s.io, NOW);
  assert.equal(await handOver(s.io, NOW), 0);
  assert.equal(s.store.has(OWED_KEY), false);
});
