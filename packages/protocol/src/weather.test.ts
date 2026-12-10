import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastSnow, trimForecast, WeatherCache, SNOW_URL } from './weather.ts';

const HOUR = 3_600_000;

test('the weather reply keeps the hours gone and 12 h ahead, and only what the game uses', () => {
    const now = Date.parse('2026-12-10T08:30:00Z');
    const rows = Array.from({ length: 60 }, (_, i) => ({ time: new Date(now - 30 * HOUR + i * HOUR).toISOString().replace('.000', ''),
        data: { air_temperature: i - 3, symbol_code: 7, wind_speed: 2, relative_humidity: 90, wind_speed_of_gust: 9 } }));
    const t = trimForecast({ timeSeries: [...rows, { time: 'x' }, null] }, now);
    assert.equal(t.timeSeries.length, 37);   // 24 h back .. 12 h ahead, both ends in
    assert.deepEqual(Object.keys(t.timeSeries[0].data).sort(), ['air_temperature', 'relative_humidity', 'symbol_code', 'wind_speed']);
    assert.deepEqual(trimForecast(null, now), { timeSeries: [] });
});

const smhi = (now: number) => JSON.stringify({ timeSeries: [{ time: new Date(now).toISOString(), data: { air_temperature: -2, symbol_code: 7, wind_speed: 3 } }] });

const SNOW = JSON.stringify({ value: [{ date: Date.parse('2026-12-09T06:00:00Z'), value: '0.05' }, { date: Date.parse('2026-12-10T06:00:00Z'), value: '0.12' }] });

test('the weather cache: one fetch for everyone, refreshed after 30 minutes, backing off on failures', async () => {
    let now = Date.parse('2026-12-10T08:00:00Z'), calls = 0, fail = false;
    const cache = new WeatherCache(async (u) => { if (u === SNOW_URL) return new Response(SNOW); calls++; if (fail) throw new Error('down'); return new Response(smhi(now)); }, () => now);
    const a = await (await cache.reply()).json();
    assert.equal(a.timeSeries[0].data.air_temperature, -2);
    assert.deepEqual(a.snow, { depth: 0.12, at: Date.parse('2026-12-10T06:00:00Z') });
    await cache.reply();
    assert.equal(calls, 1);
    now += 31 * 60_000;
    fail = true;
    // a failed refresh still answers with the last good forecast
    assert.equal((await (await cache.reply()).json()).timeSeries.length, 1);
    assert.equal(calls, 2);
    await cache.reply();
    assert.equal(calls, 2, 'waits after a failure');
    now += 61_000;
    await cache.reply();
    assert.equal(calls, 3);
    // after 6 hours without a good answer: no forecast (the DJ says the time only), still 200
    now += 6 * HOUR;
    const r = await cache.reply();
    assert.equal(r.status, 200);
    assert.deepEqual((await r.json()).timeSeries, []);
});

test('the hours SMHI no longer lists are kept: the ground is wet from what fell in them', async () => {
    let now = Date.parse('2026-12-10T08:00:00Z');
    const cache = new WeatherCache(async (u) => (u === SNOW_URL ? new Response('no', { status: 500 }) : new Response(smhi(now))), () => now);
    await cache.reply();
    for (let h = 1; h <= 30; h++) { now += HOUR; await cache.reply(); }
    const j = await (await cache.reply()).json();
    assert.equal(j.timeSeries.length, 25);   // this hour and the 24 before it
    assert.equal(j.snow, null);              // the station's service is down: no snow depth
});

test('the snow depth is the newest one measured, at most three days old', () => {
    const now = Date.parse('2026-12-10T08:00:00Z');
    assert.deepEqual(lastSnow(JSON.parse(SNOW), now), { depth: 0.12, at: Date.parse('2026-12-10T06:00:00Z') });
    assert.equal(lastSnow(JSON.parse(SNOW), now + 5 * 24 * HOUR), null);
    assert.equal(lastSnow({ value: [{ date: now, value: 'x' }] }, now), null);
    assert.equal(lastSnow(null, now), null);
});
