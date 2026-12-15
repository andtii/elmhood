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

test('a missed answer leaves the trains as they were; ten minutes without one, and they are made up', async () => {
    const c = { id: '1', ident: '1033', kind: 'oresund', product: '', operator: '', from: '', to: '', dir: 'S', track: '1', dep: 9_000_000 };
    vi.useFakeTimers({ now: 8_000_000 });
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ now: 8_000_000, source: 'live', note: '', updated: 8_000_000, trains: [c] })));
    await askTrains();
    const was = timetable.version;
    vi.stubGlobal('fetch', async () => { throw new TypeError('no network'); });
    vi.setSystemTime(8_000_000 + 30_000);
    expect(await askTrains()).toBeLessThan(30_000);
    expect([timetable.version, timetable.source, timetable.online, timetable.trains[0]!.id]).toEqual([was, 'live', false, '1']);
    vi.setSystemTime(8_000_000 + 11 * 60_000);
    await askTrains();
    expect(timetable.source).toBe('sample');
});

test('a server that has just started, and knows no trains yet, takes none away from under those who ride them', async () => {
    const c = { id: '7', ident: '17564', kind: 'krosatag', product: '', operator: '', from: '', to: '', dir: 'N', track: '2', dep: 20_000_000 };
    const answer = (source: string, now: number, updated: number, trains: unknown[]) => vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ now, source, note: '', updated, trains })));
    vi.useFakeTimers({ now: 20_000_000 });
    answer('live', 20_000_000, 20_000_000, [c]);
    await askTrains();
    vi.setSystemTime(20_030_000);
    answer('loading', 20_030_000, 0, []);
    expect(await askTrains()).toBeLessThan(5000);
    expect([timetable.source, timetable.trains.length]).toEqual(['live', 1]);
    // but not for ever: what we know is too old to go by
    vi.setSystemTime(20_000_000 + 11 * 60_000);
    answer('loading', 20_000_000 + 11 * 60_000, 0, []);
    await askTrains();
    expect([timetable.source, timetable.trains.length]).toEqual(['loading', 0]);
});
