import assert from 'node:assert/strict';
import test from 'node:test';
import { addTime, noTimes, type Steps } from '../../protocol/src/loadSteps.ts';
import type { Row, Run } from './runTypes.ts';
import { beatOf, bottleneck, Follow, Tail, type Beat } from './steps.ts';

test('a snapshot\'s steps add up to how late it came after its update was due', () => {
    const f = new Follow();
    // made at 1000 and handed over 2 ms later, 10 ms on the way: the quickest
    assert.deepEqual(f.hear(1000, [1, 0, 0, 0, 2], 5012), []);
    // due 40 ms before it was handed over, and 30 ms later than the quickest on its way; a later one says that 20 of them were inside the server
    assert.deepEqual(f.hear(1067, [5, 25, 10, 0, 3, 1000, 0], 5110), [{ late: 1, steps: [1, 0, 0, 0, 0, 0] }]);
    // longer than until the next one: that one can't say it yet
    assert.deepEqual(f.hear(1134, [1, 0, 0, 0, 2], 5146), []);
    // both at once; longer inside the server than it was late is no more than it was late, and one from before we came is nobody's
    assert.deepEqual(f.hear(1200, [1, 0, 0, 0, 2, 933, 9, 1067, 20, 1134, 500], 5212), [{ late: 70, steps: [5, 25, 10, 0, 20, 10] }, { late: 1, steps: [1, 0, 0, 0, 0, 0] }]);
});

test('the latest twentieth, also of several groups and of a part of a step of lateness', () => {
    const a = new Tail(), b = new Tail();
    for (let i = 0; i < 95; i++) a.add(2, [2, 0, 0, 0, 0, 0]);
    for (let i = 0; i < 2; i++) a.add(300, [0, 300, 0, 0, 0, 0]);
    for (let i = 0; i < 3; i++) b.add(100, [0, 0, 0, 0, 0, 100]);
    a.join(JSON.parse(JSON.stringify(b.b)));
    assert.deepEqual(a.latest(0.05), [0, 120, 0, 0, 0, 60]);
    assert.deepEqual(a.latest(0.02), [0, 300, 0, 0, 0, 0]);
    assert.equal(new Tail().latest(0.05), null);
});

const BEAT: Beat = { n: 75, late: [0, 0, 0], work: [4, 5, 9], cpu: [4, 5, 8], waited: [0, 0, 0], writing: [0, 0, 0], news: [0, 0, 0], parts: [], readsSec: 1500, readCpuSec: 5, processSec: 100, stealSec: 0, costSec: 1, threads: [], workers: 1, cores: 1, unsent: 0, unread: 0 };
const run = (latestSteps: number[] | undefined, beat: Partial<Beat> = {}, row: Partial<Row> = {}, more: Partial<Run> = {}) => ({ latestSteps, slow: false, setup: { arrive: 5 }, cpuLimit: -1, rows: [{ at: 60, throttled: -1, beat: { ...BEAT, ...beat }, ...row }], ...more }) as unknown as Run;

test('the bottleneck is the step with more than half of it, and nothing else is said', () => {
    const name = (r: Run) => { const b = bottleneck(r); return `${b.neck} ${b.ms}/${b.late}`; };
    assert.equal(name(run([5, 0, 1, 0, 0, 10])), 'none 0/16');
    assert.equal(name(run([5, 100, 90, 0, 60, 45], { work: [48, 190, 300] })), 'still 250/300');
    assert.equal(name(run([5, 100, 90, 0, 60, 45], {}, { throttled: 0.5 })), 'still 250/300');
    assert.equal(name(run([5, 100, 90, 0, 60, 45], { stealSec: 800 })), 'still 250/300');
    // a run on a lite, 100 spread, as it was measured when writing was cut off at the next update: the kernel held it back 96 % of the time
    const lite = [3, 54, 1.6, 119, 115, 708], held = { work: [42, 199, 199], cpu: [3, 5.6, 5.6], processSec: 62 } satisfies Partial<Beat>;
    assert.deepEqual(bottleneck(run(lite, held, { throttled: 0.96 })), { neck: 'still', ms: 292.6, late: 1000.6 });
    // the same where the kernel's count can't be seen, but what its size gives it is known: also when it takes the time it stood still for its own
    assert.equal(name(run(lite, held, {}, { cpuLimit: 1 / 16 })), 'still 292.6/1000.6');
    assert.equal(name(run(lite, { ...held, processSec: 600 }, {}, { cpuLimit: 1 / 16 })), 'still 292.6/1000.6');
    // and where nothing but its own clock says it, or it was held back a part of the time: no more than that it can't be told
    assert.deepEqual(bottleneck(run(lite, held)), { neck: 'unsure', ms: 708, late: 1000.6, but: 'way' });
    assert.equal(bottleneck(run(lite, held, { throttled: 0.41 }, { cpuLimit: 1 / 4 })).but, 'way');
    // a slow way to a server that has what it needs is still the way
    assert.equal(name(run([0.7, 0, 8.7, 0, 3.4, 276], { processSec: 119 })), 'way 276/288.8');
    // nothing says that the server stood still: then it isn't said
    assert.equal(name(run([5, 0, 90, 0, 60, 45])), 'queue 150/200');
    assert.equal(name(run([180, 0, 0, 0, 10, 10])), 'work 180/200');
    assert.equal(name(run([5, 0, 0, 190, 0, 5])), 'receiver 190/200');
    assert.equal(name(run([5, 0, 5, 0, 10, 280])), 'way 280/300');
    assert.equal(name(run([100, 0, 0, 0, 0, 100])), 'unsure 100/200');
    assert.equal(name(run([5, 0, 5, 0, 10, 280], {}, {}, { slow: true })), 'test 0/300');
    assert.equal(name(run(undefined)), 'unsure 0/0');
});

test('at Cloudflare, where the limit is set outside the server\'s machine: three real runs on a lite with the kernel\'s count hidden', () => {
    const size = { cpuLimit: 1 / 16 };
    for (const [players, steps, processSec, work, cpu] of [[100, [5.4, 103.3, 2.6, 219.9, 438.2, 236], 56, 59.8, 3.1], [50, [10.1, 107, 19.1, 88.5, 209, 108.4], 48.2, 29.5, 2.2], [25, [18.5, 58.9, 18.7, 69.4, 102.9, 14.4], 46.5, 22.1, 1.6]] as const) {
        // the thread's clock stops while it stands still
        assert.equal(bottleneck(run([...steps], { work: [work, 99, 199], cpu: [cpu, 5, 9], processSec }, {}, size)).neck, 'still', `${players}`);
        // it takes that time for its own: work is all one sees, and more processor than it gets
        const [w, stood, ...rest] = steps;
        assert.equal(bottleneck(run([w + stood, 0, ...rest], { work: [work, 99, 199], cpu: [work, 99, 199], processSec: 600 }, {}, size)).neck, 'still', `${players}`);
    }
    assert.equal(bottleneck(run([1.4, 0, 8, 0, 5.1, 269], { processSec: 181 }, {}, { cpuLimit: 1 })).neck, 'way');
});

test('a beat of the server, per update and second', () => {
    const work = noTimes(), none = noTimes();
    for (const v of [2, 2, 2, 10]) addTime(work, v);
    const s: Steps = { span: 2000, late: none, work, cpu: work, waited: none, writing: none, parts: [{ name: 'cars', clock: 8, cpu: -1, max: 5 }], news: none, real: work, reads: 60, readCpu: 4, gap: 70, tardy: 0, process: 50, system: 12, threads: [{ name: 'w', n: 2, run: 40, ready: 400 }], workers: 4, cores: 4, periods: 20, held: 1, steal: -1, unsent: 0, unread: 0, cost: 1 };
    const b = beatOf(s);
    assert.deepEqual([b.n, b.work, b.late, b.parts, b.readsSec, b.processSec, b.systemSec, b.stealSec, b.threads], [4, [4, 10, 10], [-1, -1, -1], [['cars', 2, -1, 5]], 30, 25, 6, -1, [['w', 2, 20, 200]]]);
    assert.deepEqual(b.real, [4, 10, 10]);
    // a server from before it told of it
    assert.deepEqual(beatOf({ ...s, real: undefined } as unknown as Steps).real, [-1, -1, -1]);
});
