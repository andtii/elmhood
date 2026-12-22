import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { resetClock, serverNow, syncClock } from './clock.ts';

beforeEach(() => { vi.useFakeTimers({ now: 1_000_000 }); resetClock(); });
afterEach(() => { vi.useRealTimers(); });

/** An answer that took `rtt` ms, the server `ahead` ms ahead of us, and `late` ms of it on our side
 *  only (a busy page reading it late: the server's `now` is that much older than it looks). */
function answer(ahead: number, rtt: number, late = 0) {
    const asked = Date.now();
    vi.advanceTimersByTime(rtt);
    syncClock(asked + ahead + (rtt - late) / 2, asked, Date.now());
}
const ahead = () => serverNow() - Date.now();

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
    syncClock(1_070_000, 1_000_000, 999_000);   // answered before it was asked
    expect(serverNow()).toBe(1_060_000);
});

test('a slow answer (a busy page, a slow line) doesn\'t move the clock: the quickest one counts (#838)', () => {
    answer(60_000, 40);
    expect(ahead()).toBe(60_000);
    for (let i = 0; i < 6; i++) {
        vi.advanceTimersByTime(30_000);
        answer(60_000, 400 + i * 100, 300 + i * 100);   // read up to 800 ms late, near the trains
        expect(ahead()).toBe(60_000);
    }
});

test('a small correction is glided in, at most 50 ms a second', () => {
    answer(60_000, 200);
    expect(ahead()).toBe(60_000);
    vi.advanceTimersByTime(30_000);
    answer(60_200, 20);                             // quicker, so better: 200 ms further on
    const start = ahead();
    expect(start).toBeLessThan(60_010);
    vi.advanceTimersByTime(1000);
    expect(ahead()).toBeCloseTo(start + 50, 5);
    vi.advanceTimersByTime(10_000);
    expect(ahead()).toBe(60_200);
});

test('the shared clock never runs backwards while it glides', () => {
    answer(60_500, 20);
    vi.advanceTimersByTime(30_000);
    answer(60_000, 5);                              // 500 ms back: glided, not jumped
    let last = serverNow();
    for (let i = 0; i < 240; i++) {
        vi.advanceTimersByTime(50);
        const t = serverNow();
        expect(t).toBeGreaterThan(last);
        last = t;
    }
    expect(ahead()).toBeCloseTo(60_000, 5);
});

test('a second or more off is a jump, and the older answers are forgotten', () => {
    answer(60_000, 20);
    vi.advanceTimersByTime(30_000);
    answer(65_000, 300);                            // the server's clock was set: a slower answer, but it counts
    expect(ahead()).toBe(65_000);
    vi.advanceTimersByTime(30_000);
    answer(65_000, 300);
    expect(ahead()).toBe(65_000);
});
