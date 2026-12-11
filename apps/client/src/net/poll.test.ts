import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { poll, type Poller } from './poll.ts';

let hidden = false;
let p: Poller | null = null;
const show = (visible: boolean) => { hidden = !visible; document.dispatchEvent(new Event('visibilitychange')); };

beforeEach(() => {
    hidden = false;
    vi.useFakeTimers();
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
});
afterEach(() => { p?.stop(); p = null; vi.restoreAllMocks(); vi.useRealTimers(); });

test('asks at once, then every so often, until it is stopped', async () => {
    const ask = vi.fn(async () => {});
    p = poll(ask, 30_000);
    expect(ask).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(29_000);
    expect(ask).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(31_000);
    expect(ask).toHaveBeenCalledTimes(3);
    p.stop();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(ask).toHaveBeenCalledTimes(3);
});

test('a hidden page asks for nothing; it asks when it is shown again, if it is time', async () => {
    const ask = vi.fn(async () => {});
    p = poll(ask, 30_000);
    show(false);
    await vi.advanceTimersByTimeAsync(10_000);
    show(true);
    expect(ask).toHaveBeenCalledTimes(1); // only 10 s later
    show(false);
    await vi.advanceTimersByTimeAsync(600_000);
    expect(ask).toHaveBeenCalledTimes(1);
    show(true);
    expect(ask).toHaveBeenCalledTimes(2);
});

test('a page that starts hidden asks first when it is shown', () => {
    const ask = vi.fn(async () => {});
    hidden = true;
    p = poll(ask, 30_000);
    expect(ask).not.toHaveBeenCalled();
    show(true);
    expect(ask).toHaveBeenCalledTimes(1);
});

test('an answer can ask to be asked again sooner, once', async () => {
    const ask = vi.fn<() => Promise<number | void>>(async () => {});
    ask.mockResolvedValueOnce(60_000);
    p = poll(ask, 300_000);
    await vi.advanceTimersByTimeAsync(61_000);
    expect(ask).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(200_000);
    expect(ask).toHaveBeenCalledTimes(2);
});

test('an interval that changes; Infinity is not now, not even after a failure', async () => {
    let every = Infinity;
    const ask = vi.fn(async () => 5000);
    p = poll(ask, () => every);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(ask).not.toHaveBeenCalled();
    every = 8000;
    await vi.advanceTimersByTimeAsync(1000);
    expect(ask).toHaveBeenCalledTimes(1);
    every = Infinity;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(ask).toHaveBeenCalledTimes(1);
});

test('refresh asks when the last answer is old, or failed', async () => {
    const ask = vi.fn<() => Promise<number | void>>(async () => {});
    p = poll(ask, 300_000);
    await vi.advanceTimersByTimeAsync(10_000);
    p.refresh(60_000);
    expect(ask).toHaveBeenCalledTimes(1);
    ask.mockResolvedValueOnce(60_000);
    await vi.advanceTimersByTimeAsync(50_000);
    p.refresh(60_000);
    expect(ask).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1000);
    p.refresh(60_000);
    expect(ask).toHaveBeenCalledTimes(3);
});
