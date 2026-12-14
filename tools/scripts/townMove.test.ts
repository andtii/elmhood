// The town's move to the EU (deploy/cloudflare/src/move.ts) on a fake Durable Object storage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moveIn, pageOf, MOVED_KEY, MOVE_PAGE, type MoveSource, type MoveStorage, type Moved } from '../../deploy/cloudflare/src/move.ts';

/** A Durable Object's storage in memory: keys in order, a transaction that leaves nothing when it throws. */
class FakeStorage implements MoveStorage {
    data = new Map<string, unknown>();
    puts = 0;
    async get<T>(key: string) { return this.data.get(key) as T | undefined; }
    async put<T>(key: string, value: T) { this.data.set(key, structuredClone(value)); this.puts++; }
    async list<T>(o: { startAfter?: string; limit?: number }) {
        const keys = [...this.data.keys()].sort().filter((k) => o.startAfter === undefined || k > o.startAfter).slice(0, o.limit ?? Infinity);
        return new Map(keys.map((k) => [k, this.data.get(k) as T]));
    }
    async transaction<T>(fn: (txn: { get<V>(k: string): Promise<V | undefined>; put<V>(k: string, v: V): Promise<void> }) => Promise<T>) {
        // one at a time, as a Durable Object's are
        const run = this.lock.then(async () => {
            const copy = new Map(this.data);
            try { return await fn(this); } catch (e) { this.data = copy; throw e; }
        });
        this.lock = run.catch(() => undefined);
        return run;
    }
    private lock: Promise<unknown> = Promise.resolve();
}

/** The old object: its storage, retiring, pages; `failAt` makes the n-th page call throw. */
function oldObject(storage: FakeStorage, failAt = -1): MoveSource & { retired: number; pages: number } {
    const o = {
        retired: 0, pages: 0,
        async retire() { o.retired++; await storage.put('move:retired', { to: 'eu/town-eu', at: 1 }); },
        async movePage(after: string | null) {
            if (o.pages++ === failAt) throw new Error('old object unreachable');
            // through structuredClone, as an RPC message is
            return structuredClone(await pageOf(storage, after));
        },
    };
    return o;
}

function oldTown(): FakeStorage {
    const s = new FakeStorage();
    for (let i = 0; i < 150; i++) s.data.set(`note:n${String(i).padStart(3, '0')}`, { note: { id: `n${i}`, text: `idé ${i}` }, token: `tok${i}` });
    s.data.set('score:dart', [{ pid: 'p_aaaaaaaaaa', name: 'Ann', score: 300, at: 1 }]);
    s.data.set('games', '{"signed":"rounds"}');
    s.data.set('trains', '{"signed":"trains"}');
    s.data.set('busQuota', '{"day":"2026-12-14","krono":12,"skane":3}');
    s.data.set('events:state', { board: { events: [] }, at: 5 });
    s.data.set('events:robots', 'User-agent: *');
    for (let i = 0; i < 70; i++) s.data.set(`events:pic:${i}`, { type: 'image/webp', bytes: new Uint8Array(120_000).fill(i) });
    s.data.set('wishes', '{"planned":[]}');
    s.data.set('keyFingerprint', 'abc');
    return s;
}

test('everything comes over but the old container\'s fingerprint, pictures whole', async () => {
    const from = oldTown(), to = new FakeStorage(), old = oldObject(from);
    const n = await moveIn(to, old, 'town', 'eu/town-eu', 1000);
    for (const [k, v] of from.data) {
        if (k === 'keyFingerprint' || k === 'move:retired') assert.equal(to.data.get(k), undefined, k);
        else assert.deepEqual(to.data.get(k), v, k);
    }
    assert.equal(n, from.data.size - 2);
    assert.equal(old.retired, 1);
    assert.ok(old.pages > (from.data.size / MOVE_PAGE), 'read in pages');
    assert.deepEqual(to.data.get(MOVED_KEY), { from: 'town', at: 1000, keys: n } satisfies Moved);
    const pic = to.data.get('events:pic:69') as { bytes: Uint8Array };
    assert.equal(pic.bytes.length, 120_000);
    assert.equal(pic.bytes[0], 69);
});

test('twice is harmless: the second time asks nothing and overwrites nothing', async () => {
    const from = oldTown(), to = new FakeStorage(), old = oldObject(from);
    await moveIn(to, old, 'town', 'eu/town-eu', 1000);
    await to.put('note:n000', { note: { id: 'n0', text: 'newer' }, token: 'tok0' });
    from.data.set('note:n000', { note: { id: 'n0', text: 'older' }, token: 'tok0' });
    const pages = old.pages, puts = to.puts;
    assert.equal(await moveIn(to, old, 'town', 'eu/town-eu', 2000), 'done');
    assert.equal(old.pages, pages);
    assert.equal(to.puts, puts);
    assert.equal((to.data.get('note:n000') as { note: { text: string } }).note.text, 'newer');
});

test('two arrivals at once: the second transaction finds the mark and writes nothing', async () => {
    const from = oldTown(), to = new FakeStorage();
    const [a, b] = await Promise.all([moveIn(to, oldObject(from), 'town', 'eu/town-eu', 1), moveIn(to, oldObject(from), 'town', 'eu/town-eu', 2)]);
    assert.deepEqual([a, b].filter((x) => x === 'done').length, 1);
    assert.equal((to.data.get(MOVED_KEY) as Moved).at, typeof a === 'number' ? 1 : 2);
});

test('an old object that fails part way leaves nothing here, and a later try brings it all', async () => {
    const from = oldTown(), to = new FakeStorage();
    await assert.rejects(moveIn(to, oldObject(from, 2), 'town', 'eu/town-eu', 1), /unreachable/);
    assert.equal(to.data.size, 0);
    const n = await moveIn(to, oldObject(from), 'town', 'eu/town-eu', 2);
    assert.equal(n, from.data.size - 2);
});

test('a key the new home already has is kept', async () => {
    const from = oldTown(), to = new FakeStorage();
    await to.put('busQuota', 'mine');
    await moveIn(to, oldObject(from), 'town', 'eu/town-eu', 1);
    assert.equal(to.data.get('busQuota'), 'mine');
});

test('an empty old object: the mark alone', async () => {
    const to = new FakeStorage();
    assert.equal(await moveIn(to, oldObject(new FakeStorage()), 'town', 'eu/town-eu', 1), 0);
    assert.ok(to.data.has(MOVED_KEY));
});
