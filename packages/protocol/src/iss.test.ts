import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from './folkan.ts';
import { CELESTRAK_URL, ISS_FIRST_WAIT, ISS_FRESH, ISS_MAX_WAIT, IssFeed, issLines, SATNOGS_URL } from './iss.ts';

const L1 = '1 25544U 98067A   26281.98258931  .00005946  00000+0  11685-3 0  9991', L2 = '2 25544  51.6313  96.9458 0006821 239.5445 120.4870 15.48782794589392';
const TLE = `ISS (ZARYA)             \r\n${L1}\r\n${L2}\r\n`;

/** A feed whose sources answer as told, and what was asked of them. */
function made(answers: Record<string, () => Response>, store = memoryStore()) {
    console.warn = () => {};
    const asked: string[] = [], t = { now: 1_000_000 };
    const feed = new IssFeed({ store, clock: () => t.now, fetch: async (u) => { asked.push(u); return answers[u]!(); } });
    return { asked, t, store, get: async () => (await feed.reply()).json() };
}
const no = () => new Response('', { status: 403 });

test('the elements are the two lines, whole', () => {
    assert.deepEqual(issLines(TLE), { line1: L1, line2: L2 });
    assert.throws(() => issLines('No GP data found'));
    assert.throws(() => issLines(TLE.replace('51.6313', '51.6314')));
});

test('they are asked for twice a day, by however many ask us', async () => {
    const f = made({ [CELESTRAK_URL]: () => new Response(TLE) });
    const [a] = await Promise.all([f.get(), f.get(), f.get()]);
    assert.equal(a.line1, L1); assert.equal(a.source, 'CelesTrak');
    f.t.now += ISS_FRESH - 1; await f.get();
    assert.deepEqual(f.asked, [CELESTRAK_URL]);
    f.t.now += 1; await f.get();
    assert.equal(f.asked.length, 2);
});

test('they come from SatNOGS when CelesTrak refuses, which is then left alone, longer each time', async () => {
    const f = made({ [CELESTRAK_URL]: no, [SATNOGS_URL]: () => new Response(JSON.stringify([{ tle0: '0 ISS', tle1: L1, tle2: L2 }])) });
    const a = await f.get();
    assert.equal(a.line2, L2); assert.equal(a.source, 'SatNOGS');
    const waits: number[] = [];
    for (let last = f.t.now, i = 0; i < 5; i++) {
        const n = f.asked.length;
        while (f.asked.length === n) { f.t.now += 60_000; await f.get(); }
        waits.push(f.t.now - last); last = f.t.now;
    }
    assert.deepEqual(waits, [ISS_FIRST_WAIT, 2 * ISS_FIRST_WAIT, 4 * ISS_FIRST_WAIT, ISS_MAX_WAIT, ISS_MAX_WAIT]);
    assert.equal(f.asked.filter((u) => u === SATNOGS_URL).length, 1);
});

test('a restart asks for nothing, whether the last time went well or not', async () => {
    for (const answer of [() => new Response(TLE), no]) {
        const f = made({ [CELESTRAK_URL]: answer, [SATNOGS_URL]: no });
        const was = await f.get();
        const again = made({}, f.store);
        again.t.now = f.t.now + 60_000;
        assert.deepEqual(await again.get(), was);
    }
});
