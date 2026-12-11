import { afterEach, expect, test, vi } from 'vitest';
import { askTrains, serverNow, timetable } from './timetable.ts';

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
