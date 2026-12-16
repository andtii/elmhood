import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rowOf, type Sample, type ServerStats } from '../../protocol/src/serverStats.ts';
import { BEAT, KEPT, Leader, MOST, PER_OBJECT, readSetup, type GroupSpec, type LeaderIo, type Part, type Setup } from './index.ts';

const MB = 1024 * 1024;
const QUIET: Sample = {
    at: 0, span: 60_000, mem: 60 * MB, cpu: 0.01, throttled: 0, oom: 0, sockets: 1, players: 1, made: 0, ended: 0, refused: 0, ticks: 900, gap: 70, work: 1, workMax: 3, late: 0,
    inStates: 0, inStatesSize: 0, inRest: 0, inRestSize: 0, outSnaps: 0, outSnapsSize: 0, outCars: 0, outCarsSize: 0, outMatch: 0, outMatchSize: 0, outRest: 0, outRestSize: 0,
    matches: 0, inMatches: 0, matchLate: 0, cars: 0, bikes: 0, chats: 0, tests: 0,
};
const SETUP = readSetup({ name: 'Femtio', players: 60, minutes: 2, arrive: 10, at: 'torget' }) as Setup;

/** A town where every group has its players at once, and a server that says what it is told to. */
function town() {
    const t = {
        now: 1_000_000, sample: { ...QUIET }, answers: true, woken: 0, on: false, groups: new Map<number, GroupSpec>(), gone: new Set<number>(), deaf: new Set<number>(),
        kept: new Map<string, string>(), late: 1, size: 1000, leave: true, place: { x: 5, z: 6 } as { x: number; z: number } | null,
    };
    const tests = () => [...t.groups.values()].reduce((a, g) => a + g.count, 0);
    const io: LeaderIo = {
        now: () => t.now,
        sleep: async (ms) => { t.now += ms; },
        wake: async () => { t.woken++; },
        stats: async () => (t.answers ? { now: rowOf({ ...t.sample, tests: tests() }), memLimit: 256 * MB, cpuLimit: 0.0625, rows: [], feeds: [] } as unknown as ServerStats : null),
        start: async (i, s) => { t.groups.set(i, s); },
        beat: async (i) => {
            const g = t.groups.get(i);
            if (!g || t.gone.has(i)) return null;
            const late = Array<number>(60).fill(0);
            late[t.late]! += 100;
            return { here: g.count, wanted: g.count, lost: 0, inSize: t.size * g.count, outSize: 10, snapshots: 100, late, own: [100], steps: [], round: [0, 100], quickest: 9, out: [3, 1, 2], in: [], errors: 0, error: '' } satisfies Part;
        },
        stop: async (i) => { if (t.deaf.has(i)) throw new Error('no answer'); if (t.leave) t.groups.delete(i); },
        place: async () => t.place,
        beats: async (on) => { t.on = on; },
        get: async (k) => (t.kept.has(k) ? JSON.parse(t.kept.get(k)!) : undefined),
        put: async (k, v) => { t.kept.set(k, JSON.stringify(v)); },
        remove: async (k) => { t.kept.delete(k); },
    };
    const leader = new Leader(io);
    /** what the alarm does, `n` times */
    const beats = async (n: number, l = leader) => { for (let i = 0; i < n && t.on; i++) { t.now += BEAT; await l.beat(); } };
    return { t, io, leader, beats, tests };
}

test('a test runs its time, and nobody is left', async () => {
    const { t, leader, beats, tests } = town();
    assert.equal(await leader.start(SETUP, 'abc1234'), '');
    assert.equal(t.woken, 1);
    assert.equal(t.groups.size, Math.ceil(60 / PER_OBJECT));
    assert.equal(tests(), 60);
    assert.match(await leader.start(SETUP, 'abc1234'), /redan i gång/);
    await beats(10);
    assert.equal((await leader.view()).going, true);
    await beats(30);
    const v = await leader.view();
    assert.ok(!v.going && !t.on && tests() === 0);
    const r = v.run!;
    assert.deepEqual([r.why, r.left, r.rows.length, r.commit, r.first, r.slow], ['time', 0, 24, 'abc1234', null, false]);
    assert.equal(r.rows[3]!.real, 1);
    assert.equal(r.rows[3]!.down, 200);
    assert.deepEqual(r.rows[3]!.trip, { round: [9, 1, 1], out: 2, in: null });
    assert.equal(v.runs.length, 1);
    assert.ok(!('rows' in v.runs[0]!));
    // and then nothing is asked
    await leader.beat();
    assert.equal(t.on, false);
});

test('stopped by hand, or before a deploy: everybody out at once', async () => {
    for (const why of ['asked', 'deploy'] as const) {
        const { t, leader, beats, tests } = town();
        await leader.start(SETUP, 'c');
        await beats(3);
        await Promise.all([leader.end(why, 'Eva stoppade det.'), leader.end(why, 'två gånger'), leader.beat()]);
        assert.ok(tests() === 0 && !t.on);
        const r = (await leader.view()).run!;
        assert.deepEqual([r.why, r.text, r.left], [why, 'Eva stoppade det.', 0]);
        assert.equal((await leader.view()).runs.length, 1);
    }
});

test('too strained for fifteen seconds: it stops and says which limit; without the guard it goes on', async () => {
    const strain: [(t: ReturnType<typeof town>['t']) => void, RegExp][] = [
        [(t) => { t.sample.late = 300; }, /33 % av stans uppdateringar/],
        [(t) => { t.late = 35; }, /ms sent \(gräns 250 ms\)/],
        [(t) => { t.sample.mem = 250 * MB; }, /minnet var fullt till 98 %/],
    ];
    for (const [make, says] of strain) {
        const { t, leader, beats } = town();
        await leader.start(SETUP, 'c');
        await beats(2);
        make(t);
        await beats(3);
        assert.ok((await leader.view()).going, 'not at once');
        await beats(1);
        const r = (await leader.view()).run!;
        assert.equal(r.why, 'strained');
        assert.match(r.text, says);
    }
    const { t, leader, beats } = town();
    await leader.start({ ...SETUP, guard: false }, 'c');
    t.sample.late = 300;
    await beats(10);
    assert.ok((await leader.view()).going);
    // a moment's strain is none
    const b = town();
    await b.leader.start(SETUP, 'c');
    for (let i = 0; i < 5; i++) { b.t.sample.late = i % 2 ? 0 : 300; await b.beats(2); }
    assert.ok((await b.leader.view()).going);
});

test('the first limit of "Servern" that is passed is noted, not what was so before', async () => {
    const { t, leader, beats } = town();
    t.sample.gap = 180;
    await leader.start(SETUP, 'c');
    await beats(2);
    assert.equal((await leader.view()).run!.first, null);
    t.sample.gap = 70;
    await beats(1);
    t.sample.throttled = 0.5;
    await beats(2);
    const { first } = (await leader.view()).run!;
    assert.ok(first && first.at === 20 && first.here === 60 && /Processorn bromsas 50 %/.test(first.text));
});

test('a server that doesn\'t answer twice ends it, and is not started again', async () => {
    const { t, leader, beats } = town();
    await leader.start(SETUP, 'c');
    await beats(2);
    t.answers = false;
    await beats(2);
    const r = (await leader.view()).run!;
    assert.deepEqual([r.why, r.left, t.woken], ['gone', -1, 1]);
    assert.equal(t.groups.size, 0);
    assert.notEqual(await leader.start(SETUP, 'c'), '');
    assert.ok(!t.on);
});

test('an answer lost on the way is asked for again, and is no strain', async () => {
    const { t, io, beats } = town();
    let n = 0;
    const leader = new Leader({ ...io, stats: async () => { if (n++ % 2 === 0) throw new Error('connection lost'); return io.stats(); } });
    await leader.start(SETUP, 'c');
    await beats(6, leader);
    const v = await leader.view();
    assert.ok(v.going && v.run!.rows.every((r) => r.gap === 70));
    assert.ok(t.on);
});

test('a group whose object was made anew ends it', async () => {
    const { t, leader, beats, tests } = town();
    await leader.start(SETUP, 'c');
    await beats(1);
    t.gone.add(1);
    await beats(1);
    assert.equal((await leader.view()).run!.why, 'failed');
    assert.equal(tests(), 0);
});

test('a leader made anew goes on where the old one was, and finishes what it had begun to end', async () => {
    const { t, io, leader, beats, tests } = town();
    await leader.start(SETUP, 'c');
    await beats(2);
    const second = new Leader({ ...io, sleep: () => new Promise(() => { /* its object dies here */ }) });
    await beats(2, second);
    assert.equal((await second.view()).run!.rows.length, 4);
    t.leave = false;
    void second.end('asked', 'Stopp');
    await new Promise((r) => setTimeout(r));
    // gone in the middle: what is kept says it was ending
    t.leave = true;
    await beats(1, new Leader(io));
    const r = (await new Leader(io).view()).run!;
    assert.deepEqual([r.why, r.left, tests()], ['asked', 0, 0]);
});

test('a run that is over is written down, and one that can not be is kept as before', async () => {
    const { t, io } = town(), down: string[] = [];
    const leader = new Leader({ ...io, over: async (r) => { down.push(`${r.why} ${r.ended !== null} ${r.left}`); } });
    await leader.start(SETUP, 'c');
    await leader.end('asked', 'Stopp');
    t.now += 1000;
    const failing = new Leader({ ...io, over: async () => { throw new Error('no such table'); } });
    await failing.start(SETUP, 'c');
    await failing.end('asked', 'Stopp');
    assert.deepEqual([down, await failing.active(), (await failing.view()).runs.length], [['asked true 0'], false, 2]);
});

test('an object that doesn\'t hear the stop: the leader waits for its players to go, and tells if they don\'t', async () => {
    const { t, leader } = town();
    await leader.start(SETUP, 'c');
    t.deaf.add(2);
    const from = t.now;
    await leader.end('asked', 'Stopp');
    assert.ok(t.now - from >= 29_000);
    assert.equal((await leader.view()).run!.left, 20);
});

test('it never sends more than the most', async () => {
    const { t, leader, beats } = town();
    await leader.start(SETUP, 'c');
    t.size = MOST.gigabytes * 1e9 / 60 / 3;
    await beats(3);
    assert.equal((await leader.view()).run!.why, 'traffic');
});

test('near a player: where they are at the start; not when they are not on the map', async () => {
    const { t, leader } = town(), s = { ...SETUP, at: 'player', pid: 'p_abcdefghij' } as Setup;
    t.place = null;
    assert.match(await leader.start(s, 'c'), /kartan/);
    assert.ok(!t.on && t.groups.size === 0);
    t.place = { x: 5, z: 6 };
    assert.equal(await leader.start(s, 'c'), '');
    assert.equal(t.groups.get(0)!.around!.x, 5);
    assert.ok(![...t.kept.values()].some((v) => v.includes('p_abcdefghij')), 'who it was is not kept');
});

test('setups are kept by name, and only the last runs', async () => {
    const { t, leader, beats } = town();
    await leader.keep(SETUP);
    await leader.keep({ ...SETUP, players: 10 });
    await leader.keep({ ...SETUP, name: 'Annan' });
    assert.deepEqual((await leader.view()).setups.map((s) => [s.name, s.players]), [['Annan', 60], ['Femtio', 10]]);
    await leader.forget('Annan');
    assert.equal((await leader.view()).setups.length, 1);
    for (let i = 0; i < KEPT.runs + 3; i++) { await leader.start(SETUP, 'c'); await beats(1); await leader.end('asked', ''); t.now += 1000; }
    const { runs } = await leader.view();
    assert.equal(runs.length, KEPT.runs);
    assert.equal([...t.kept.keys()].filter((k) => k.startsWith('run:')).length, KEPT.runs);
    assert.equal((await leader.kept(runs.at(-1)!.id))!.rows.length, 1);
});
