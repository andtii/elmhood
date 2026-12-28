import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { musicTaken, takeMusic } from '../radio/ownMusic.ts';
import type { Plane } from '@elmhood/protocol';
import { air, AIR_CHANNELS, AirRadio, airUrl, HIGH, planesNear, RETRY } from './airRadio.ts';

// (the planes are asked for from our own server: not in a test)
vi.mock('./sky.ts', () => ({ planeSky: { planes: [] }, watchPlanes: () => () => {} }));

class Fake {
    src = ''; volume = 1; plays: string[] = [];
    onplaying: (() => void) | null = null; onerror: (() => void) | null = null; onended: (() => void) | null = null;
    play() { this.plays.push(this.src); return Promise.resolve(); }
    pause() {} load() {}
    removeAttribute() { this.src = ''; }
}
let el: Fake, r: AirRadio, near: string[];
beforeEach(() => { vi.useFakeTimers(); el = new Fake(); near = ['SAS612']; r = new AirRadio(() => el as never, () => near); air.channel = AIR_CHANNELS[0].id; });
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
    it('is heard only while there is a plane to listen for', () => {
        r.listen(); el.onplaying!();
        near = []; r.check(false);
        expect([air.state, el.src, air.near]).toEqual(['empty', '', '']);
        near = ['FIN2L', 'KLC93C']; r.check(false);
        expect([air.state, el.src, air.near]).toEqual(['opening', airUrl(air.channel), 'FIN2L, KLC93C']);
    });
    it('listens for planes high up within 40 NM, the nearest first, moved on from their last report', () => {
        const p = (call: string, lat: number, alt: number, trk = 0): Plane => ({ id: call, call, type: '', cat: 'A3', lat, lon: 14.137, alt, gs: 230, trk, vs: 0, at: 0 });
        const sky = [p('FAR', 57.3, 11000), p('NEAR', 56.6, 11000), p('LOW', 56.55, HIGH - 100), p('IN', 57.2, 11000), p('LEAVING', 57.2, 11000), p('COMING', 57.25, 11000, 180)];
        expect(planesNear(sky, 0)).toEqual(['NEAR', 'IN', 'LEAVING']);
        expect(planesNear(sky, 60_000)).toEqual(['NEAR', 'COMING']);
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
