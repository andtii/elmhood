import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { serverNow, syncClock } from './clock.ts';

beforeEach(() => { vi.useFakeTimers({ now: 1_000_000 }); });
afterEach(() => { vi.useRealTimers(); });

test('the clock follows the server, half the round trip added', () => {
    // asked at 999 800, answered now: the server read its clock 100 ms ago
    syncClock(1_060_000, 999_800, 1_000_000);
    expect(serverNow()).toBe(1_060_100);
    vi.advanceTimersByTime(5000);
    expect(serverNow()).toBe(1_065_100);
});

test('an answer without a clock changes nothing', () => {
    syncClock(1_060_000, 1_000_000, 1_000_000);
    syncClock(undefined as unknown as number, 1_000_000, 1_000_000);
    expect(serverNow()).toBe(1_060_000);
});
