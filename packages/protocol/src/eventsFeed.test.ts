import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EventsFeed, siteBackoff, imageType, IDLE_MS, SITE_REFRESH_MS, SITE_MAX_BACKOFF_MS, KEEP_MS, ROBOTS_MS, IMAGE_GAP_MS, IMAGES_PER_ROUND, type FeedStore } from './eventsFeed.ts';
import { ALMHULT_LIST, USER_AGENT } from './almhult.ts';

// The almhult.se reader with a made-up site: the list page fixture, the site's robots.txt and a
// tiny WebP for every picture; the store is a Map (the Durable Object's storage on elmhood.com).
const HTML = readFileSync(join(import.meta.dirname, 'almhult.fixture.html'), 'utf8');
const ROBOTS = readFileSync(join(import.meta.dirname, 'almhult.robots.txt'), 'utf8');
const WEBP = new Uint8Array([82, 73, 70, 70, 10, 0, 0, 0, 87, 69, 66, 80, 1, 2]);
const NOW = Date.parse('2026-12-09T12:00:00Z');

type Site = { robots: string | number; list: string | number | Error; picture: Uint8Array | number };
function setup(site: Partial<Site> = {}) {
    const s: Site = { robots: ROBOTS, list: HTML, picture: WEBP, ...site };
    const asked: string[] = [];
    const data = new Map<string, unknown>();
    const store: FeedStore = {
        get: async <T>(k: string) => structuredClone(data.get(k)) as T | undefined,
        put: async (k, v) => { data.set(k, structuredClone(v)); },
        delete: async (k) => { data.delete(k); },
    };
    const fetch = async (url: string, init: { headers: Record<string, string> }) => {
        assert.equal(init.headers['user-agent'], USER_AGENT);
        const path = url.replace('https://www.almhult.se', '');
        asked.push(path);
        const answer = (v: string | number | Error | Uint8Array) => {
            if (v instanceof Error) throw v;
            if (typeof v === 'number') return new Response('nej', { status: v });
            return new Response(typeof v === 'string' ? v : new Uint8Array(v), { status: 200 });
        };
        if (path === '/robots.txt') return answer(s.robots);
        if (path === ALMHULT_LIST) return answer(s.list);
        if (path.startsWith('/appresource/')) return answer(s.picture);
        throw new Error(`asked for a page it shouldn't: ${path}`);
    };
    const later: Promise<unknown>[] = [];
    return { site: s, asked, data, feed: new EventsFeed({ fetch, store }), later: (p: Promise<unknown>) => { later.push(p); }, settle: () => Promise.all(later.splice(0)) };
}

/** Call nextPicture as the alarm would, until it says the round is done. */
async function allPictures(feed: EventsFeed, from: number) {
    let at = from;
    for (;;) {
        const w = await feed.nextPicture(at);
        if (w === null) return;
        at += w;
    }
}

test('the first ask reads robots.txt and the list, and waits for them', async () => {
    const t = setup();
    const b = await t.feed.board(NOW, t.later);
    assert.deepEqual(t.asked, ['/robots.txt', ALMHULT_LIST]);
    assert.equal(b.source, 'live');
    assert.equal(b.events.length, 13);
    assert.equal(b.events[0].image, '');
    assert.equal(b.from, 'Älmhults kommun');
});

test('at most every 30 minutes, and only while someone asks', async () => {
    const t = setup();
    await t.feed.board(NOW, t.later);
    await t.feed.board(NOW + SITE_REFRESH_MS - 1, t.later);
    await t.settle();
    assert.equal(t.asked.filter((p) => p === ALMHULT_LIST).length, 1);
    await t.feed.board(NOW + SITE_REFRESH_MS, t.later);
    await t.settle();
    assert.equal(t.asked.filter((p) => p === ALMHULT_LIST).length, 2);
    // robots.txt once a day
    assert.equal(t.asked.filter((p) => p === '/robots.txt').length, 1);
    await t.feed.board(NOW + ROBOTS_MS, t.later);
    await t.settle();
    assert.equal(t.asked.filter((p) => p === '/robots.txt').length, 2);
    // nobody asks: no requests at all (refreshes happen only on an ask)
    const n = t.asked.length;
    for (let i = 1; i <= 10; i++) assert.equal(await t.feed.nextPicture(NOW + ROBOTS_MS + IDLE_MS + i * 60000), null);
    assert.equal(t.asked.length, n);
});

test('the rules survive the store being all that is left (an evicted Durable Object)', async () => {
    const t = setup();
    await t.feed.board(NOW, t.later);
    await t.settle();
    const again = new EventsFeed({ fetch: async () => { throw new Error('no request may be made'); }, store: {
        get: async <T>(k: string) => structuredClone(t.data.get(k)) as T | undefined,
        put: async (k, v) => { t.data.set(k, structuredClone(v)); },
        delete: async (k) => { t.data.delete(k); },
    } });
    const b = await again.board(NOW + 60000, () => {});
    assert.equal(b.source, 'live');
    assert.equal(b.events.length, 13);
});

test('robots.txt is obeyed', async () => {
    const t = setup({ robots: 'User-agent: *\nDisallow: /upplevgora/\n' });
    const b = await t.feed.board(NOW, t.later);
    assert.deepEqual(t.asked, ['/robots.txt']);
    assert.equal(b.source, 'down');
    assert.equal(b.events.length, 0);
    assert.match(b.note, /robots\.txt does not allow/);
    // no robots.txt at all (404): everything is allowed
    const u = setup({ robots: 404 });
    assert.equal((await u.feed.board(NOW, u.later)).source, 'live');
    // robots.txt failing otherwise: nothing is read
    const v = setup({ robots: 503 });
    assert.equal((await v.feed.board(NOW, v.later)).source, 'down');
    assert.deepEqual(v.asked, ['/robots.txt']);
});

test('failures: the last list for 6 hours, then "down" with no events; backoff 30 min to 4 h', async () => {
    const t = setup();
    await t.feed.board(NOW, t.later);
    t.site.list = new Error('connect timeout');
    await t.feed.board(NOW + SITE_REFRESH_MS, t.later);
    await t.settle();
    const kept = await t.feed.board(NOW + SITE_REFRESH_MS + 1000, t.later);
    assert.equal(kept.source, 'live');
    assert.match(kept.note, /kept from 30 min ago: connect timeout/);
    // the next try waits 30 min after the failure, not sooner
    const n = t.asked.length;
    await t.feed.board(NOW + 2 * SITE_REFRESH_MS - 1, t.later);
    await t.settle();
    assert.equal(t.asked.length, n);
    // long after: down, no made-up events
    await t.feed.board(NOW + KEEP_MS + SITE_REFRESH_MS * 8, t.later);
    await t.settle();
    const down = await t.feed.board(NOW + KEEP_MS + SITE_REFRESH_MS * 8 + 1, t.later);
    assert.equal(down.source, 'down');
    assert.deepEqual(down.events, []);
    assert.match(down.note, /can't be read: connect timeout/);
    assert.equal(siteBackoff(1), SITE_REFRESH_MS);
    assert.equal(siteBackoff(2), 2 * SITE_REFRESH_MS);
    assert.equal(siteBackoff(20), SITE_MAX_BACKOFF_MS);
    // a page that isn't the calendar any more is a failure too
    const u = setup({ list: '<html>Sidan finns inte</html>' });
    assert.equal((await u.feed.board(NOW, u.later)).source, 'down');
});

test('pictures: one at a time, 3 s apart, only while someone looks; served once held', async () => {
    const t = setup();
    await t.feed.board(NOW, t.later);
    // nine events with pictures (the advent calendar is listed four times, the gala has none)
    let at = NOW;
    const times: number[] = [];
    for (;;) {
        const n = t.asked.length;
        const wait = await t.feed.nextPicture(at);
        if (t.asked.length > n) times.push(at);
        if (wait === null) break;
        at += wait;
    }
    assert.equal(t.asked.filter((p) => p.startsWith('/appresource/')).length, 9);
    assert.ok(times.every((v, i) => i === 0 || v - times[i - 1] >= IMAGE_GAP_MS), 'at least 3 s apart');
    // all held: nothing more this round
    const n = t.asked.length;
    assert.equal(await t.feed.nextPicture(at + IMAGE_GAP_MS), null);
    assert.equal(t.asked.length, n);
    const b = await t.feed.board(at, t.later);
    assert.equal(b.events[0].image, '/events?img=6b06b7a149299e35629984ec');
    assert.equal(b.events.find((e) => e.title.startsWith('Nyårskonsert'))!.image, '');
    const p = await t.feed.picture('6b06b7a149299e35629984ec');
    assert.equal(p!.type, 'image/webp');
    assert.deepEqual([...p!.bytes], [...WEBP]);
    assert.equal(await t.feed.picture('ffffffffffffffffffffffff'), null);
    // nobody looking: no pictures fetched
    const u = setup();
    await u.feed.board(NOW, u.later);
    assert.equal(await u.feed.nextPicture(NOW + IDLE_MS), null);
    assert.ok(!u.asked.some((q) => q.startsWith('/appresource/')));
    assert.ok(IMAGES_PER_ROUND >= 9);
});

test('pictures: not a picture, an error page, or an event gone: not kept', async () => {
    const t = setup({ picture: new TextEncoder().encode('<html>fel</html>') });
    await t.feed.board(NOW, t.later);
    await allPictures(t.feed, NOW);
    assert.ok((await t.feed.board(NOW + 60000, t.later)).events.every((e) => e.image === ''));
    // a held picture goes when its event leaves the list
    const u = setup();
    await u.feed.board(NOW, u.later);
    await allPictures(u.feed, NOW);
    assert.ok(u.data.has('events:pic:6aec003b69a907380d9b0ab8'));
    u.site.list = HTML.replace(/6aec003b69a907380d9b0ab8/g, 'a1a1a1a1a1a1a1a1a1a1a1a1');
    await u.feed.board(NOW + SITE_REFRESH_MS, u.later);
    await u.settle();
    assert.ok(!u.data.has('events:pic:6aec003b69a907380d9b0ab8'));
    assert.equal(imageType(WEBP), 'image/webp');
});
