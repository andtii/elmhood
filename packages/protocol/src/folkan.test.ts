import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comingWeek, FOLKAN_AGENT, FOLKAN_FRESH, FOLKAN_IMG_GAP, FOLKAN_IMG_MAX, FOLKAN_KEEP, FOLKAN_PAGE, FOLKAN_PATH, FOLKAN_ROBOTS, FolkanFeed, memoryStore, parseFolkan, plain, robotsAllow, showTime, type FolkanReply } from './folkan.ts';

const page = readFileSync(new URL('./folkan.fixture.html', import.meta.url), 'utf8');
/** the day the fixture was read: Thursday 17 December 2026, noon in Älmhult */
const NOW = Date.UTC(2026, 11, 17, 11);
const DAY = 86400000;

test('the start page gives the programme in time order, film and stage apart', () => {
    const shows = parseFolkan(page, NOW);
    assert.ok(shows.length > 40, `${shows.length} shows`);
    const first = shows[0];
    assert.equal(first.title, 'Hjärtat mitt');
    assert.equal(first.kind, 'film');
    assert.equal(first.at, Date.UTC(2026, 11, 17, 18));            // 19:00 in winter
    assert.equal(first.url, `${FOLKAN_PAGE}?pg=19&film=1615`);
    const stage = shows.find((s) => s.title === 'Ugly Christmas Sweater AW');
    assert.equal(stage?.kind, 'scen');
    for (let i = 1; i < shows.length; i++) assert.ok(shows[i].at >= shows[i - 1].at);
    // into the new year
    const jan = shows.find((s) => s.title === 'Lapplandskriget');
    assert.equal(jan?.at, Date.UTC(2027, 0, 13, 18));
    // a label's <br> and entities read as text
    assert.equal(shows.find((s) => s.title === 'Avengers: Doomsday')?.label, 'MARVEL! 16:00 film!');
    for (const s of shows) assert.ok(!/[<>]/.test(s.title + s.label), s.title);
});

test('a page without the programme is a failure, not an empty week', () => {
    assert.throws(() => parseFolkan('<html><body>Underhåll</body></html>', NOW), /no programme/);
    assert.throws(() => parseFolkan('<script>var vueData_sessions={"sessions":', NOW));
});

test('the year is the one nearest now, and the weekday must agree', () => {
    assert.equal(showTime('fredag 1 jan', '16:00', NOW), Date.UTC(2027, 0, 1, 15));
    assert.equal(showTime('måndag 30 nov', '19:00', NOW), Date.UTC(2026, 10, 30, 18));
    // summer time
    assert.equal(showTime('lördag 5 jun', '19:30', NOW), Date.UTC(2027, 5, 5, 17, 30));
    assert.equal(showTime('tisdag 17 dec', '19:00', NOW), null);      // 17 Dec is a Thursday in 2026, a Friday in 2027
    assert.equal(showTime('17 dec', '25:00', NOW), null);
    assert.equal(showTime('nonsens', '19:00', NOW), null);
});

test('the coming week: from two hours ago to seven days ahead', () => {
    const week = comingWeek(parseFolkan(page, NOW), NOW);
    assert.deepEqual(week.map((s) => s.title).slice(0, 3), ['Hjärtat mitt', 'Ugly Christmas Sweater AW', 'Avengers: Doomsday']);
    assert.ok(week.every((s) => s.at < NOW + 7 * DAY));
    assert.ok(!week.some((s) => s.title === 'Dubbelfel'));
});

test('text from the site is plain, one line and capped', () => {
    assert.equal(plain('Sv. tal!<br>\nFamiljefilm!', 40), 'Sv. tal! Familjefilm!');
    assert.equal(plain('Rock &amp; <b>roll</b>&#33;', 40), 'Rock & roll!');
    assert.equal(plain('a‮b', 40), 'a b');
    assert.equal(plain('x'.repeat(50), 10).length, 10);
    assert.equal(plain(42, 10), '');
});

test('robots.txt is obeyed', () => {
    const site = readFileSync(new URL('./folkan.robots.txt', import.meta.url), 'utf8');
    assert.ok(robotsAllow(site, '/'));
    assert.ok(robotsAllow('', '/'));
    assert.ok(!robotsAllow('User-agent: *\nDisallow: /', '/'));
    assert.ok(!robotsAllow('User-agent: ElmhoodBot\nDisallow: /\n', '/'));
    assert.ok(robotsAllow('User-agent: Googlebot\nDisallow: /\n', '/'));
    assert.ok(robotsAllow('User-agent: *\nDisallow: /admin\n', '/'));
});

type Call = { url: string; agent: string };
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
function site(o: { page?: () => Response; robots?: () => Response; picture?: () => Response } = {}) {
    const calls: Call[] = [];
    const pictures: Call[] = [];
    const fetch = async (url: string, init?: RequestInit) => {
        const c = { url, agent: (init?.headers as Record<string, string>)['user-agent'] };
        if (url === FOLKAN_PAGE || url === FOLKAN_ROBOTS) calls.push(c);
        else {
            pictures.push(c);
            return o.picture?.() ?? new Response(JPEG, { headers: { 'content-type': 'image/jpeg' } });
        }
        if (url === FOLKAN_ROBOTS) return o.robots?.() ?? new Response('User-agent: *\n');
        return o.page?.() ?? new Response(page);
    };
    return { calls, pictures, fetch };
}
const read = async (f: FolkanFeed) => (await (await f.reply()).json()) as FolkanReply;

test('the site is read at most once a week, by name, and kept through a restart', async () => {
    let now = NOW;
    const s = site();
    const io = { fetch: s.fetch, clock: () => now, store: memoryStore() };
    const feed = new FolkanFeed(io);
    const a = await read(feed);
    assert.equal(a.source, 'live');
    assert.equal(a.shows[0].title, 'Hjärtat mitt');
    assert.equal(s.calls.length, 2);                                    // robots.txt, the page
    assert.ok(s.calls.every((c) => c.agent === FOLKAN_AGENT));
    now += 6 * DAY;
    await read(feed);
    assert.equal(s.calls.length, 2);
    // a restart within the week reads nothing either
    const again = new FolkanFeed(io);
    assert.equal((await read(again)).source, 'live');
    assert.equal(s.calls.length, 2);
    now = NOW + FOLKAN_FRESH;
    await read(again);
    assert.equal(s.calls.length, 4);
});

test('a site that fails: backed off, the last programme kept for three weeks, then down', async () => {
    let now = NOW, up = true;
    const s = site({ page: () => (up ? new Response(page) : new Response('nej', { status: 503 })) });
    const feed = new FolkanFeed({ fetch: s.fetch, clock: () => now });
    await read(feed);
    up = false;
    now += FOLKAN_FRESH;
    const b = await read(feed);
    assert.equal(b.source, 'live');                                     // still the week-old read
    const n = s.calls.length;
    now += 30 * 60000;
    await read(feed);
    assert.equal(s.calls.length, n, 'waits an hour after a failure');
    now = NOW + FOLKAN_KEEP + 1;
    const c = await read(feed);
    assert.equal(c.source, 'down');
    assert.deepEqual(c.shows, []);
});

test('never read: loading, then down when the site does not answer', async () => {
    const feed = new FolkanFeed({ fetch: async () => { throw new Error('offline'); }, clock: () => NOW });
    const r = await read(feed);
    assert.equal(r.source, 'down');
    assert.deepEqual(r.shows, []);
});

test('robots.txt that says no stops the read', async () => {
    const s = site({ robots: () => new Response('User-agent: *\nDisallow: /\n') });
    const r = await read(new FolkanFeed({ fetch: s.fetch, clock: () => NOW }));
    assert.equal(r.source, 'down');
    assert.equal(s.calls.length, 1);
});

test('the posters\' pictures: fetched by the server one at a time, kept and served', async () => {
    let now = NOW;
    const s = site();
    const io = { fetch: s.fetch, clock: () => now, store: memoryStore() };
    const feed = new FolkanFeed(io);
    const a = await read(feed);
    assert.equal(s.pictures.length, 1, 'one picture a request');
    assert.ok(s.pictures.every((c) => c.agent === FOLKAN_AGENT));
    assert.ok(a.shows.every((x) => !('src' in x)), 'the site\'s addresses stay on the server');
    const withImage = (r: FolkanReply) => r.shows.filter((x) => x.image);
    await read(feed);
    assert.equal(s.pictures.length, 1, 'not again within FOLKAN_IMG_GAP');
    for (let i = 0; i < 40; i++) { now += FOLKAN_IMG_GAP; await read(feed); }
    const b = await read(feed);
    assert.ok(withImage(b).length > 0);
    assert.equal(b.more, undefined, 'all there');
    const ids = new Set(s.pictures.map((c) => c.url));
    assert.equal(ids.size, s.pictures.length, 'each picture fetched once');
    const one = withImage(b)[0];
    assert.equal(one.image, `${FOLKAN_PATH}?img=${one.id}`);
    const res = await feed.reply(one.image);
    assert.equal(res.headers.get('content-type'), 'image/jpeg');
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()), JPEG);
    assert.equal((await feed.reply(`${FOLKAN_PATH}?img=999999`)).status, 404);
    assert.equal((await feed.reply(`${FOLKAN_PATH}?img=x`)).status, 404);
    // kept through a restart
    const again = new FolkanFeed(io);
    assert.equal((await again.reply(one.image)).status, 200);
});

test('a picture that is not a picture, or too large, is not kept', async () => {
    let now = NOW;
    const s = site({ picture: () => new Response('<html>', { headers: { 'content-type': 'text/html' } }) });
    const feed = new FolkanFeed({ fetch: s.fetch, clock: () => now });
    await read(feed);
    for (let i = 0; i < 5; i++) { now += FOLKAN_IMG_GAP; await read(feed); }
    assert.ok((await read(feed)).shows.every((x) => !x.image));
    const big = site({ picture: () => new Response(new Uint8Array(FOLKAN_IMG_MAX + 1), { headers: { 'content-type': 'image/jpeg' } }) });
    const f2 = new FolkanFeed({ fetch: big.fetch, clock: () => NOW });
    assert.ok((await read(f2)).shows.every((x) => !x.image));
});
