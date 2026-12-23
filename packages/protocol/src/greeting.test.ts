import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, GREETING_PATH, handleGreeting, isDay, memoryGreetingStore, greetingDay, type Greeting } from './greeting.ts';

const NOW = Date.parse('2026-12-23T10:00:00Z');
const URL0 = `https://elmhood.com${GREETING_PATH}`;
const admin = async () => 'Kim';
const nobody = async () => new Response(JSON.stringify({ error: 'nej' }), { status: 403 });
const JPEG = () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).buffer;
const req = (path: string, method = 'GET', body?: BodyInit, json = false) => new Request(URL0 + path, {
    method, body, headers: { origin: 'https://elmhood.com', ...(json ? { 'content-type': 'application/json' } : {}) },
});
const TEXT = { title: 'Grattis på bröllopsdagen', big: '37 år', names: 'Anna & Erik', banner: '37 år – grattis!', fireworks: true };
const put = (store: ReturnType<typeof memoryGreetingStore>, day = '2026-12-23') => handleGreeting(req(`/${day}`, 'PUT', JSON.stringify(TEXT), true), store, NOW, admin);
const greetingOf = async (r: Response) => ((await r.json()) as { greeting: Greeting | null }).greeting;

test('days and text', () => {
    assert.equal(isDay('2026-12-23'), true);
    assert.equal(isDay('2026-02-30'), false);
    assert.equal(isDay('26-12-23'), false);
    assert.equal(greetingDay(Date.parse('2026-12-22T23:30:00Z')), '2026-12-23');
    assert.deepEqual(cleanText({ title: '  Hej\u202e  där ', big: '' }), { title: 'Hej där', big: '', names: '', banner: '', fireworks: false });
    assert.equal(cleanText({ names: 'bara namn' }), null);
    assert.equal(cleanText({ title: 'x'.repeat(99), big: '1' })!.title.length, 40);
});

test('an admin writes a greeting with a photo; everybody sees it on its day', async () => {
    const store = memoryGreetingStore();
    let r = await put(store);
    assert.equal(r.status, 200);
    const g = (await greetingOf(r))!;
    assert.equal(g.day, '2026-12-23'); assert.equal(g.photo, false); assert.equal(g.by, 'Kim'); assert.equal(g.big, '37 år');
    r = await handleGreeting(req('/2026-12-23/photo', 'PUT', JPEG()), store, NOW, admin);
    const p = (await greetingOf(r))!;
    assert.equal(p.photo, true); assert.equal(p.v, 1);
    // the public side
    const pub = (await greetingOf(await handleGreeting(req(''), store, NOW)))!;
    assert.equal(pub.names, 'Anna & Erik');
    assert.equal('by' in pub || 'at' in pub, false, 'who wrote it is not for everybody');
    r = await handleGreeting(req('/photo'), store, NOW);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'image/jpeg');
    // not the day before
    const before = Date.parse('2026-12-22T10:00:00Z');
    assert.equal(await greetingOf(await handleGreeting(req(''), store, before)), null);
    assert.equal((await handleGreeting(req('/photo'), store, before)).status, 404);
});

test('the day after, the greeting and its photo are gone', async () => {
    const store = memoryGreetingStore();
    await put(store);
    await handleGreeting(req('/2026-12-23/photo', 'PUT', JPEG()), store, NOW, admin);
    assert.equal(store.jpegs.size, 1);
    assert.equal(await greetingOf(await handleGreeting(req(''), store, Date.parse('2026-12-24T08:00:00Z'))), null);
    assert.equal(store.rows.size, 0);
    assert.equal(store.jpegs.size, 0);
});

test('only admins write, from our own pages, for today or later, a real JPEG', async () => {
    const store = memoryGreetingStore();
    const body = JSON.stringify(TEXT);
    assert.equal((await handleGreeting(req('/2026-12-23', 'PUT', body, true), store, NOW, nobody)).status, 403);
    assert.equal((await handleGreeting(req('/2026-12-23', 'PUT', body, true), store, NOW)).status, 401);
    assert.equal((await handleGreeting(new Request(URL0 + '/2026-12-23', { method: 'PUT', body }), store, NOW, admin)).status, 403);
    assert.equal((await handleGreeting(req('/2026-12-22', 'PUT', body, true), store, NOW, admin)).status, 400);
    assert.equal((await handleGreeting(req('/2029-12-22', 'PUT', body, true), store, NOW, admin)).status, 400);
    assert.equal((await handleGreeting(req('/2026-12-24/photo', 'PUT', JPEG()), store, NOW, admin)).status, 404);   // the text first
    await put(store, '2026-12-24');
    assert.equal((await handleGreeting(req('/2026-12-24/photo', 'PUT', new Uint8Array([1, 2, 3]).buffer), store, NOW, admin)).status, 400);
    assert.equal((await handleGreeting(req('/all'), store, NOW, nobody)).status, 403);
    const all = (await (await handleGreeting(req('/all'), store, NOW, admin)).json()) as { greetings: Greeting[] };
    assert.deepEqual(all.greetings.map((g) => g.day), ['2026-12-24']);
});

test('Radera takes the photo, or the whole greeting, at once', async () => {
    const store = memoryGreetingStore();
    await put(store);
    await handleGreeting(req('/2026-12-23/photo', 'PUT', JPEG()), store, NOW, admin);
    assert.equal((await greetingOf(await handleGreeting(req('/2026-12-23/photo', 'DELETE'), store, NOW, admin)))!.photo, false);
    assert.equal(store.jpegs.size, 0);
    await handleGreeting(req('/2026-12-23/photo', 'PUT', JPEG()), store, NOW, admin);
    assert.equal((await handleGreeting(req('/2026-12-23', 'DELETE'), store, NOW, admin)).status, 200);
    assert.equal(store.rows.size + store.jpegs.size, 0);
});

test('without a store: nothing today, and no writing', async () => {
    assert.equal(await greetingOf(await handleGreeting(req(''), null, NOW)), null);
    assert.equal((await handleGreeting(req('/2026-12-23', 'PUT', '{}', true), null, NOW, admin)).status, 503);
});
