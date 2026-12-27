import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { musicTaken, takeMusic } from '../radio/ownMusic.ts';
import { air, AIR_CHANNELS, AirRadio, airUrl, RETRY } from './airRadio.ts';

class Fake {
    src = ''; volume = 1; plays: string[] = [];
    onplaying: (() => void) | null = null; onerror: (() => void) | null = null; onended: (() => void) | null = null;
    play() { this.plays.push(this.src); return Promise.resolve(); }
    pause() {} load() {}
    removeAttribute() { this.src = ''; }
}
let el: Fake, r: AirRadio;
beforeEach(() => { vi.useFakeTimers(); el = new Fake(); r = new AirRadio(() => el as never); air.channel = AIR_CHANNELS[0].id; });
afterEach(() => { r.stop(); vi.useRealTimers(); });

describe('the air radio', () => {
    it('is off until asked for, plays one channel at a time, and lets the stream go when turned off', () => {
        expect(air.state).toBe('off');
        r.toggle(); el.onplaying!();
        expect(air.state).toBe('on');
        r.listen(AIR_CHANNELS[1].id);
        expect(el.src).toBe(airUrl(AIR_CHANNELS[1].id));
        r.toggle();
        expect([air.state, el.src]).toEqual(['off', '']);
    });
    it('has the radio and the music player wait, and gives the music back', () => {
        r.listen();
        expect(musicTaken()).toBe(true);
        r.stop();
        expect(musicTaken()).toBe(false);
    });
    it('is quiet while the page is hidden or a game has its own music, and comes back after', () => {
        r.listen(); el.onplaying!();
        r.check(true);
        expect([air.state, el.src]).toEqual(['waiting', '']);
        const game = takeMusic();
        r.check(false);
        expect(air.state).toBe('waiting');
        game(); r.check(false);
        expect(el.src).toBe(airUrl(AIR_CHANNELS[0].id));
    });
    it('asks a broken stream again a few times, longer and longer apart, and then no more', () => {
        r.listen();
        for (const ms of RETRY) { el.onerror!(); expect(air.state).toBe('opening'); vi.advanceTimersByTime(ms + 1); }
        el.onerror!();
        expect(air.state).toBe('failed');
        vi.advanceTimersByTime(600_000);
        expect(el.plays).toHaveLength(1 + RETRY.length);
        r.listen();
        expect(el.plays).toHaveLength(2 + RETRY.length);
    });
});
