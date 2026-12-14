import { afterEach, expect, test, vi } from 'vitest';
import { askTrains, reported, serverNow, timetable } from './timetable.ts';

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

test('a request that fails leaves the shared clock as it was', async () => {
    vi.useFakeTimers({ now: 1_000_000 });
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ now: 1_060_000, source: 'live', note: '', updated: 1_060_000, trains: [] })));
    await askTrains();
    expect(serverNow()).toBe(1_060_000);
    expect(timetable.online).toBe(true);
    vi.stubGlobal('fetch', async () => { throw new TypeError('no network'); });
    await askTrains();
    expect(timetable.online).toBe(false);
    expect(serverNow()).toBe(1_060_000);
});

test('a server that has just woken is asked again at once, and shows no trains meanwhile', async () => {
    const answer = (source: string, now: number, updated: number) => vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ now, source, note: '', updated, trains: [] })));
    vi.useFakeTimers({ now: 2_000_000 });
    answer('loading', 2_000_000, 0);
    expect(await askTrains()).toBeLessThan(5000);
    expect([timetable.source, reported()]).toEqual(['loading', false]);
    answer('live', 2_002_000, 2_001_000);
    expect(await askTrains()).toBeUndefined();
    expect(reported()).toBe(true);
    // the same trains, asked for later: still fresh word of them
    vi.setSystemTime(2_000_000 + 10 * 60_000);
    expect(reported()).toBe(false);
    answer('live', 2_000_000 + 10 * 60_000, 2_000_000 + 9.5 * 60_000);
    await askTrains();
    expect(reported()).toBe(true);
});
