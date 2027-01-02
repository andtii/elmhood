import { expect, test } from 'vitest';
import { afterRecording, beforeRecording, callsWhenRecording, MIC_IDLE_DESK, micIdle } from './audioSession.ts';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

test('on a phone or a tablet the mic closes as soon as it is switched off; on a computer it stays open a while', () => {
    expect(callsWhenRecording(IPHONE, 5)).toBe(true);
    expect(callsWhenRecording(IPAD, 5)).toBe(true);    // (iPadOS says it is a Mac)
    expect(callsWhenRecording(ANDROID, 5)).toBe(true);
    expect(callsWhenRecording(IPAD, 0)).toBe(false);   // a real Mac
    expect(callsWhenRecording(WINDOWS, 0)).toBe(false);
    expect(micIdle(IPHONE, 5)).toBe(0);
    expect(micIdle(WINDOWS, 0)).toBe(MIC_IDLE_DESK);
});

test('on a phone the page asks for media when the mic closes, and gives the choice back to Safari before it opens; a computer is left alone', () => {
    const nav = (agent: string, touch: number) => ({ userAgent: agent, maxTouchPoints: touch, audioSession: { type: 'play-and-record' } });
    const pad = nav(IPAD, 5);
    afterRecording(pad);
    expect(pad.audioSession.type).toBe('playback');
    beforeRecording(pad);
    expect(pad.audioSession.type).toBe('auto');
    const desk = nav(WINDOWS, 0);
    afterRecording(desk);
    expect(desk.audioSession.type).toBe('play-and-record');
    expect(() => afterRecording({ userAgent: IPHONE, maxTouchPoints: 5 })).not.toThrow();   // (no audioSession)
});

test('nothing asks for play-and-record by hand: Safari then sends the sound to the quiet earpiece (an iPad hears almost nothing)', () => {
    const files = import.meta.glob(['./*.ts', './*.tsx', '!./*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(Object.keys(files).length).toBeGreaterThan(5);
    for (const [f, text] of Object.entries(files)) {
        expect(text, f).not.toMatch(/audioSession[^\n]*\.type\s*=\s*['"]play-and-record/);
        expect(text, f).not.toMatch(/set\([^)]*'play-and-record'/);
    }
});
