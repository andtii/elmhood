import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from './folkan.ts';
import { CELESTRAK_URL, ISS_FIRST_WAIT, ISS_FRESH, ISS_MAX_WAIT, IssFeed, issLines, launchOf, LAUNCHES, MOST_SATS, SATNOGS_URL, StarlinkFeed, starlinkLines, STARLINK_URL } from './iss.ts';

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

/** Whole lines of a satellite that came with a launch. */
function sat(launch: string, no: number): [string, string] {
    const end = (l: string) => { let n = 0; for (const c of l) n += c === '-' ? 1 : c >= '0' && c <= '9' ? Number(c) : 0; return l + n % 10; };
    const id = String(no).padStart(5, '0');
    return [end(`1 ${id}U ${launch}${L1.slice(14, 68)}`), end(`2 ${id}${L2.slice(7, 68)}`)];
}
const text = (sats: [string, string][]) => sats.map(([a, b], i) => `STARLINK-${i}   \r\n${a}\r\n${b}\r\n`).join('');

test('of Starlink only the newest launches are kept, the newest first, last year\'s behind', () => {
    const { sats } = starlinkLines(text(['25300', '26010', '26012', '26011', '26009', '26012'].map((l, i) => sat(l, 60000 + i))));
    assert.deepEqual(sats.map((s) => launchOf(s[0])), [26012, 26012, 26011, 26010, 26009]);
    assert.equal(new Set(sats.map((s) => launchOf(s[0]))).size, LAUNCHES);
    assert.equal(starlinkLines(text(Array.from({ length: 300 }, (_, i) => sat('26012', 60000 + i)))).sats.length, MOST_SATS);
    assert.throws(() => starlinkLines('No GP data found'));
});

test('they are asked for twice a day, from CelesTrak only, and left alone when it refuses', async () => {
    const asked: string[] = [], t = { now: 1_000_000 };
    let fine = true;
    const feed = new StarlinkFeed({ store: memoryStore(), clock: () => t.now, fetch: async (u) => { asked.push(u); return fine ? new Response(text([sat('26012', 60001)])) : no(); } });
    const a = await (await feed.reply()).json();
    assert.equal(a.sats.length, 1); assert.equal(a.source, 'CelesTrak');
    fine = false; t.now += ISS_FRESH;
    assert.deepEqual(await (await feed.reply()).json(), a);
    t.now += ISS_FIRST_WAIT - 1; await feed.reply();
    assert.deepEqual(asked, [STARLINK_URL, STARLINK_URL]);
});
