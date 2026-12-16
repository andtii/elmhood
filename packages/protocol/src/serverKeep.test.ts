import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Order } from './jointoken.ts';
import { Quiet, ServerHistory, serverView, SLEEP_MS, type Standing } from './serverKeep.ts';
import { feedAfter, rowOf, sampleOf, type Sample, type ServerStats } from './serverStats.ts';

const MIN = 60_000, HOUR = 60 * MIN, T0 = Date.parse('2026-12-15T10:00:00Z');

const sample = (at: number, more: Partial<Sample> = {}): number[] => rowOf({ ...sampleOf([]), at, span: MIN, mem: 100, gap: 67, throttled: 0, oom: 0, sockets: 1, players: 1, ...more });

/** A server that has sampled every minute from `from`, and storage that counts its writes. */
function made(from = T0) {
    const store = new Map<string, string>();
    const t = {
        store, now: from, writes: 0, asked: [] as number[], answers: true, emptyMs: -1, last: {} as Partial<Sample>,
        io: {
            sign: async () => '', get: async (k: string) => store.get(k),
            put: async (k: string, v: string) => { t.writes++; store.set(k, v); },
            delete: async (k: string) => { t.writes++; store.delete(k); },
            order: async (o: Order) => {
                assert.ok(o.act === 'stats');
                t.asked.push(o.since);
                if (!t.answers) return null;
                const rows: number[][] = [];
                for (let at = Math.max(from, t.now - HOUR) + MIN; at <= t.now; at += MIN) if (at > o.since) rows.push(sample(at));
                const s: ServerStats = { now: sample(t.now, t.last), rows, feeds: [], started: from, emptyMs: t.emptyMs, memLimit: 1000, cpuLimit: 0.0625, memFrom: 'container', cpuFrom: 'container', region: 'EEUR', country: 'CZ', city: '' };
                return { status: 200, text: JSON.stringify(s) };
            },
        },
    };
    return t;
}
const standing = (more: Partial<Standing> = {}): Standing => ({ running: true, starting: false, answered: true, feeds: [], commit: 'abc', size: 'lite', colo: 'PRG', ...more });

test('a day is kept, an hour to a value, with few writes, and is there for the next object', async () => {
    const t = made(), h = new ServerHistory(t.io);
    for (let i = 0; i < 30 * 12; i++) { t.now += 5 * MIN; assert.ok(await h.hear(t.now)); await h.keep(); }
    const all = (await h.told(0))!.stats.rows;
    assert.equal(all.length, 24 * 60);
    assert.equal(new Set(all.map((r) => r[0])).size, all.length);
    assert.ok([...t.store.values()].every((v) => v.length < 128 * 1024));
    assert.equal([...t.store.keys()].filter((k) => k.startsWith('stats:')).length, 25);
    // five minutes: at most the hour before, this hour, an hour that goes and the last answer
    assert.ok(t.writes <= 360 * 2 + 30 * 2 + 10, `${t.writes} writes in 30 h`);
    const next = new ServerHistory(t.io);
    assert.deepEqual((await next.told(0))!.stats.rows, all);
    assert.equal((await next.told(t.now - 3 * MIN))!.stats.rows.length, 3);
    // and it goes on from there
    t.now += MIN;
    await next.hear(t.now);
    assert.equal(t.asked.at(-1), t.now - MIN);
});

test('a limit the server does not see is the one its size has', async () => {
    const t = made(), order = t.io.order, limits = async (cpuLimit: number, size?: string) => {
        const h = new ServerHistory({ ...t.io, order: async (o: Order) => { const r = (await order(o))!; return { ...r, text: JSON.stringify({ ...JSON.parse(r.text), cpuLimit, memLimit: cpuLimit }) }; } }, size);
        const s = (await h.hear(t.now))!;
        assert.equal((await h.told(0))!.stats.cpuLimit, s.cpuLimit);
        assert.equal(!!s.unseen, cpuLimit < 0 && size === 'lite');
        return [s.cpuLimit, s.memLimit];
    };
    assert.deepEqual([await limits(-1, 'lite'), await limits(0.5, 'lite'), await limits(-1, 'huge'), await limits(-1)], [[1 / 16, 256 * 1_048_576], [0.5, 0.5], [-1, -1], [-1, -1]]);
});

test('looking writes nothing, and no answer loses nothing', async () => {
    const t = made(), h = new ServerHistory(t.io);
    t.now += 10 * MIN;
    await h.hear(t.now);
    t.answers = false;
    assert.equal(await h.hear(t.now + MIN), null);
    assert.equal(t.writes, 0);
    assert.equal((await h.told(0))!.stats.rows.length, 10);
});

test('every start and why', async () => {
    const t = made(), h = new ServerHistory(t.io);
    await h.started(1, 'a');
    await h.started(2, 'b', 'version');
    await h.ended(3, 137, false);
    await h.started(4, 'b');
    await h.ended(5, 0, true);
    await h.started(6, 'b');
    await h.started(7, 'b');                 // nobody saw it stop
    t.now += MIN; t.emptyMs = 1000;
    await h.hear(t.now);
    await h.started(8, 'b');                 // nor this time, but it was empty
    assert.deepEqual((await h.starts()).map((s) => [s.why, s.code]), [['unknown', null], ['version', null], ['crash', 137], ['sleep', null], ['unknown', null], ['sleep', null]]);
});

test('the line on top', async () => {
    const t = made(), h = new ServerHistory(t.io);
    assert.equal((await serverView(h, standing({ answered: false }), 0)).state, 'down');
    t.now += MIN;
    await h.hear(t.now);
    assert.deepEqual([(await serverView(h, standing(), 0)).state, (await serverView(h, standing(), 0)).why], ['good', []]);
    const fails = feedAfter(feedAfter(feedAfter({ name: 'Prognosen', ok: 1, failed: 0, tried: 1 }, false, 2), false, 3), false, 4);
    assert.equal((await serverView(h, standing({ feeds: [fails] }), 0)).state, 'strained');
    t.last = { mem: 900 };
    await h.hear(t.now);
    const v = await serverView(h, standing(), 0);
    assert.deepEqual([v.state, v.why.length], ['strained', 1]);
    assert.equal((await serverView(h, standing({ starting: true }), 0)).state, 'starting');
    // asleep: what was last known, and when
    const z = await serverView(h, standing({ running: false }), 0);
    assert.deepEqual([z.state, z.heard, z.stats!.rows.length], ['asleep', t.now, 1]);
    // stopped by itself is not asleep, until it has started again
    await h.ended(t.now, 137, false);
    assert.deepEqual((await serverView(h, standing({ running: false }), 0)).state, 'down');
    await h.started(t.now, 'abc');
    assert.deepEqual((await serverView(h, standing({ running: false }), 0)).state, 'asleep');
});

test('a server nobody uses is not asked again, until somebody comes', () => {
    const q = new Quiet(0);
    assert.equal(q.empty, false);
    q.heard(10, -1);
    assert.equal(q.empty, false, 'somebody is connected');
    q.heard(20, 5);
    assert.equal(q.empty, true);
    q.enter(30);
    assert.equal(q.empty, false);
    q.heard(31, 5);
    assert.equal(q.empty, false, 'an answer from while somebody comes in says nothing');
    q.leave(40);
    q.heard(35, 5);
    assert.equal(q.empty, false, 'nor one to a question from before they were in');
    q.heard(41, 5);
    assert.equal(q.empty, true);
});

/** A container, and somebody coming in as the Durable Object lets them (`pass` in worker.ts). */
function container(q: Quiet, at: () => number) {
    const c = {
        running: true, stops: 0, log: [] as string[], says: SLEEP_MS as number | null,
        ask: async () => c.says,
        save: async () => { c.log.push('saved'); },
        stop: async () => { c.stops++; c.log.push('stop'); await new Promise((ok) => setTimeout(ok, 5)); c.running = false; },
        come: async () => {
            q.enter(at());
            await q.ready();
            if (!c.running) { c.running = true; c.log.push('start'); }
            c.log.push('in');
            q.leave(at());
        },
    };
    return c;
}

test('it is stopped after ten minutes without anybody, the rounds kept first', async () => {
    let now = 0;
    const q = new Quiet(0), c = container(q, () => now);
    await c.come();
    now = 1000;
    q.heard(now, 0);
    now = SLEEP_MS;
    assert.equal(await q.sleep(() => now, c), false, 'not yet');
    now = 1000 + SLEEP_MS;
    assert.equal(await q.sleep(() => now, c), true);
    assert.deepEqual(c.log, ['in', 'saved', 'stop']);
});

test('somebody connected, or somebody on the way in: never stopped', async () => {
    let now = 0;
    const q = new Quiet(0), c = container(q, () => now);
    q.heard(now, -1);
    now = 5 * SLEEP_MS;
    assert.equal(await q.sleep(() => now, c), false);
    q.heard(now, 4 * SLEEP_MS);
    q.enter(now);
    assert.equal(await q.sleep(() => now, c), false);
    assert.equal(c.stops, 0);
});

test('a player who comes just as it is stopped gets in', async () => {
    for (const when of ['while the rounds are kept', 'while it stops'] as const) {
        const now = SLEEP_MS * 2, q = new Quiet(0), c = container(q, () => now);
        q.heard(now, SLEEP_MS * 2);
        let player: Promise<void> | undefined;
        const io = when === 'while it stops'
            ? { save: c.save, ask: c.ask, stop: () => { const s = c.stop(); player = new Promise<void>((ok) => setTimeout(ok, 1)).then(c.come); return s; } }
            : { save: async () => { await c.save(); player = c.come(); }, ask: c.ask, stop: c.stop };
        assert.equal(await q.sleep(() => now, io), when === 'while it stops');
        await player;
        assert.equal(c.running, true, when);
        assert.deepEqual(c.log, when === 'while it stops' ? ['saved', 'stop', 'start', 'in'] : ['saved', 'in'], when);
    }
});

test('asked once more before it is stopped: somebody after all, or no answer, and it runs on', async () => {
    const now = SLEEP_MS * 2;
    for (const says of [-1, 5000, null]) {
        const q = new Quiet(0), c = container(q, () => now);
        q.heard(now, SLEEP_MS * 2);
        c.says = says;
        assert.equal(await q.sleep(() => now, c), false);
        assert.deepEqual([c.running, c.stops], [true, 0], String(says));
        assert.equal(q.empty, says !== -1, 'somebody: it is asked again from now on');
    }
});

test('a stop that fails lets the next one in all the same', async () => {
    const now = SLEEP_MS * 2, q = new Quiet(0), c = container(q, () => now);
    q.heard(now, SLEEP_MS * 2);
    await assert.rejects(q.sleep(() => now, { save: c.save, ask: c.ask, stop: async () => { throw new Error('no'); } }));
    await c.come();
    assert.deepEqual(c.log, ['saved', 'in']);
});
