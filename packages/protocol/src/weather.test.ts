import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trimForecast, WeatherCache } from './weather.ts';

const HOUR = 3_600_000;

test('the weather reply keeps 3 h back to 12 h ahead and only what the radio needs', () => {
    const now = Date.parse('2026-12-10T08:30:00Z');
    const rows = Array.from({ length: 30 }, (_, i) => ({ time: new Date(now - 6 * HOUR + i * HOUR).toISOString().replace('.000', ''),
        data: { air_temperature: i - 3, symbol_code: 7, wind_speed: 2, relative_humidity: 90 } }));
    const t = trimForecast({ timeSeries: [...rows, { time: 'x' }, null] }, now);
    assert.equal(t.timeSeries.length, 16);   // 05:30 .. 20:30, both ends in
    assert.deepEqual(Object.keys(t.timeSeries[0].data).sort(), ['air_temperature', 'symbol_code', 'wind_speed']);
    assert.deepEqual(trimForecast(null, now), { timeSeries: [] });
});

const smhi = (now: number) => JSON.stringify({ timeSeries: [{ time: new Date(now).toISOString(), data: { air_temperature: -2, symbol_code: 7, wind_speed: 3 } }] });

test('the weather cache: one fetch for everyone, refreshed after 30 minutes, backing off on failures', async () => {
    let now = Date.parse('2026-12-10T08:00:00Z'), calls = 0, fail = false;
    const cache = new WeatherCache(async () => { calls++; if (fail) throw new Error('down'); return new Response(smhi(now)); }, () => now);
    const a = await (await cache.reply()).json();
    assert.equal(a.timeSeries[0].data.air_temperature, -2);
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
