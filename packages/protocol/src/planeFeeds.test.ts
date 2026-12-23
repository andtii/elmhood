import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newQuota, spendCall } from './callQuota.ts';
import { PLANE_FEEDS, planeCallsLeft, planeWait, refusedFor } from './planeFeeds.ts';

const [lol, fi] = PLANE_FEEDS as [typeof PLANE_FEEDS[0], typeof PLANE_FEEDS[0]], MIN = 60_000, HOUR = 3_600_000, DAY = 24 * HOUR;

/** Asks as the server does (feedToAsk, nextWait) while somebody plays (`plays`, by the hour of the Swedish day in winter), from 00:00 Swedish on `days` days: when. */
function asked(days: number, plays: (hour: number) => boolean, planes = 5, players = 9, lolAnswers = true): { lol: number[]; fi: number[]; all: number[] } {
    const from = Date.parse('2026-12-13T23:00:00Z'), out = { lol: [] as number[], fi: [] as number[], all: [] as number[] }, q = newQuota(from);
    for (let t = from; t < from + days * DAY;) {
        const open = PLANE_FEEDS.filter((f) => f !== lol || lolAnswers), f = open.find((x) => planeCallsLeft(q, x, t) > 0);
        if (!plays(Math.floor(((t - from) % DAY) / HOUR)) || !f) { t += MIN; continue; }
        spendCall(q, f.name, t); out.all.push(t); out[f === lol ? 'lol' : 'fi'].push(t);
        t += planeWait(open.reduce((n, x) => n + planeCallsLeft(q, x, t), 0), planes, players, t);
    }
    return out;
}
/** The most in one of adsb.lol's days, which are 24 hours from 00:00 UTC. */
const most = (times: number[]) => { const n = new Map<number, number>(); for (const t of times) n.set(Math.floor(t / DAY), (n.get(Math.floor(t / DAY)) ?? 0) + 1); return Math.max(...n.values()); };

test('somebody there all day and night: never more than the feed allows in its own day, and planes to the end of it', () => {
    for (const answers of [true, false]) {
        const { lol: times, fi: second, all } = asked(3, () => true, 5, 9, answers);
        // (in summer their day begins an hour later still in ours)
        assert.ok(most(times) <= 480 && most(times.map((t) => t - HOUR)) <= 490, `${most(times)}`);
        assert.ok(most(second) <= 500, `${most(second)}`);
        let gap = 0;
        for (let i = 1; i < all.length; i++) gap = Math.max(gap, all[i]! - all[i - 1]!);
        assert.ok(gap < 10 * MIN, `${gap / MIN} min`);
    }
});
test('evenings alone get closer reports, still within it', () => {
    const { all, lol: times } = asked(3, (h) => h >= 15 && h < 23), evening = all.filter((t) => t < all[0]! + 8 * HOUR);
    assert.ok(most(times) <= 450);
    assert.ok(evening.length > 450, `${evening.length}`);
});
test('fewer players or an empty sky: less often', () => {
    const t = Date.parse('2026-12-14T17:00:00Z');
    assert.equal(planeWait(450, 4, 3, t), 60_000);
    assert.equal(planeWait(450, 4, 2, t), 120_000);
    assert.equal(planeWait(450, 0, 9, t), 180_000);
    assert.equal(planeWait(10, 4, 9, t), 6 * HOUR / 10);
    assert.equal(planeWait(0, 4, 9, t), 6 * HOUR);
});
test('how long a refusal lasts', () => {
    assert.equal(refusedFor('3600', '99', 5), HOUR);
    assert.equal(refusedFor('', '48960', 5), 48_960_000);
    // (a date, nonsense, a year: not taken)
    for (const x of ['Wed, 23 Dec 2026 00:00:00 GMT', '', '-4', '0', '31536000']) assert.equal(refusedFor(x, '', 5), 5);
});
test('adsb.lol first, then adsb.fi, each with a page to credit', () => {
    assert.deepEqual(PLANE_FEEDS.map((f) => [f.name, f.on]), [['adsb.lol', true], ['adsb.fi', true]]);
    // (it allows one a second: ours are a minute apart, and this many a day)
    assert.equal(planeCallsLeft(newQuota(0), fi, 0), 450);
    for (const f of PLANE_FEEDS) { assert.match(f.url, /^https:.*\{lat\}.*\{lon\}.*\{nm\}$/); assert.match(f.home, /^https:/); assert.match(f.name, /^[a-z.]{1,20}$/); }
});
