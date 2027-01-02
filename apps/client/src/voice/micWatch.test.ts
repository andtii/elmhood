import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { LOST_AGAIN, MicWatch, MUTED_FOR } from './micWatch.ts';

const newTrack = () => ({ muted: false, readyState: 'live' as MediaStreamTrackState, onended: null, onmute: null, onunmute: null }) as
    { muted: boolean; readyState: MediaStreamTrackState } & Record<'onended' | 'onmute' | 'onunmute', (() => void) | null>;
const ends = (t: ReturnType<typeof newTrack>) => { t.readyState = 'ended'; t.onended?.(); };
const mutes = (t: ReturnType<typeof newTrack>, on = true) => { t.muted = on; if (on) t.onmute?.(); else t.onunmute?.(); };

let hidden = false, opened = 0, gaveUp = 0, track = newTrack();
let w: MicWatch;
beforeEach(() => {
    vi.useFakeTimers();
    hidden = false; opened = 0; gaveUp = 0;
    w = new MicWatch(() => hidden, () => { opened++; w.watch((track = newTrack()) as never); }, () => { gaveUp++; w.leave(); });
    w.watch((track = newTrack()) as never);
});
afterEach(() => { vi.useRealTimers(); });

test('a mic the system ends is opened anew at once', () => {
    ends(track);
    expect([opened, gaveUp]).toEqual([1, 0]);
});

test('a muted mic gets a moment to come back, then it is opened anew', () => {
    mutes(track); vi.advanceTimersByTime(MUTED_FOR / 2); mutes(track, false); vi.advanceTimersByTime(MUTED_FOR * 2);
    expect(opened).toBe(0);
    mutes(track); vi.advanceTimersByTime(MUTED_FOR);
    expect([opened, gaveUp]).toEqual([1, 0]);
});

test('lost again soon after: given up, not tried for ever; later, or turned on by hand, it is tried again', () => {
    ends(track); ends(track);
    expect([opened, gaveUp]).toEqual([1, 1]);
    w.fresh(); w.watch((track = newTrack()) as never); ends(track);
    expect([opened, gaveUp]).toEqual([2, 1]);
    vi.advanceTimersByTime(LOST_AGAIN); ends(track);
    expect([opened, gaveUp]).toEqual([3, 1]);
});

test('one that is muted from the start, and stays so when opened anew, is given up', () => {
    w = new MicWatch(() => false, () => { opened++; w.watch({ ...newTrack(), muted: true } as never); }, () => { gaveUp++; w.leave(); });
    w.watch({ ...newTrack(), muted: true } as never);
    vi.advanceTimersByTime(MUTED_FOR * 5);
    expect([opened, gaveUp]).toEqual([1, 1]);
});

test('lost in a hidden page, it waits until the page is shown', () => {
    hidden = true; ends(track); w.shown();
    expect(opened).toBe(0);
    hidden = false; w.shown(); w.shown();
    expect(opened).toBe(1);
});

test('muted while hidden, it may come back by itself when the page is shown', () => {
    hidden = true; mutes(track); vi.advanceTimersByTime(60_000);
    hidden = false; w.shown(); vi.advanceTimersByTime(500); mutes(track, false); vi.advanceTimersByTime(60_000);
    expect(opened).toBe(0);
});

test('a closed mic is left alone', () => {
    mutes(track); w.leave(); vi.advanceTimersByTime(60_000);
    ends(track);
    expect([opened, gaveUp]).toEqual([0, 0]);
});
