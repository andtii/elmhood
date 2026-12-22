import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Deck, RETRIES, RETRY_AFTER, unlockDecks } from './deck.ts';
import { musicTaken, takeMusic } from './ownMusic.ts';

/** An <audio> as Safari has it: play() is refused outside a tap unless it has played from one before. */
let tap = false;
class SafariAudio extends EventTarget {
    preload = ''; playbackRate = 1; paused = true; private free = false; private attr: string | null = null;
    get src() { return this.attr ?? ''; } set src(v: string) { this.attr = v; this.paused = true; }
    getAttribute() { return this.attr; } removeAttribute() { this.attr = null; }
    load() {} pause() { this.paused = true; }
    play() {
        if (tap) this.free = true;
        if (!this.free) return Promise.reject(Object.assign(new Error('refused'), { name: 'NotAllowedError' }));
        this.paused = false;
        return Promise.resolve();
    }
}
const ac = { createMediaElementSource: () => ({ connect() {}, disconnect() {} }) } as unknown as AudioContext;
const settle = async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); };

describe('the radio\'s decks', () => {
    beforeEach(() => { tap = false; vi.useFakeTimers(); vi.stubGlobal('Audio', SafariAudio); });
    afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

    it('play a song long after the last tap, once a tap has unlocked them; both decks', async () => {
        const decks = [new Deck(ac, {} as AudioNode), new Deck(ac, {} as AudioNode)], page = new EventTarget();
        const stop = unlockDecks(decks, page);
        await settle();
        expect(decks.some((d) => d.unlocked)).toBe(false);
        tap = true; page.dispatchEvent(new Event('touchend')); tap = false;
        await settle();
        for (const d of decks) {
            d.load('/radio/songs/a.mp3'); d.play();
            await settle();
            expect([d.el.paused, d.refused]).toEqual([false, false]);
            d.free(); d.load('/radio/songs/b.mp3'); d.play();
            await settle();
            expect(d.el.paused).toBe(false);
        }
        stop();
    });
    it('say so when the browser refuses, and play from the next tap', async () => {
        const d = new Deck(ac, {} as AudioNode), page = new EventTarget();
        d.load('/radio/songs/a.mp3'); d.play();
        await settle();
        expect(d.refused).toBe(true);
        const stop = unlockDecks([d], page);
        tap = true; page.dispatchEvent(new Event('click')); tap = false;
        await settle();
        expect([d.el.paused, d.refused, d.unlocked]).toEqual([false, false, true]);
        stop();
    });
    it('ask for a file again when it did not come, a few times', () => {
        const d = new Deck(ac, {} as AudioNode), load = vi.spyOn(d.el, 'load');
        d.load('/radio/songs/a.mp3');
        for (let i = 0; i < RETRIES + 3; i++) { d.el.dispatchEvent(new Event('error')); vi.advanceTimersByTime(RETRY_AFTER); }
        expect(load).toHaveBeenCalledTimes(RETRIES);
        d.free();
        d.el.dispatchEvent(new Event('error')); vi.advanceTimersByTime(RETRY_AFTER);
        expect(d.src).toBe('');
    });
    it('begin a new song once, not again when the one before it had failed', () => {
        const d = new Deck(ac, {} as AudioNode), load = vi.spyOn(d.el, 'load');
        d.load('/radio/songs/a.mp3'); d.el.dispatchEvent(new Event('error')); d.load('/radio/songs/b.mp3');
        vi.advanceTimersByTime(RETRY_AFTER);
        expect(load).not.toHaveBeenCalled();
    });
    it('play without an AudioContext, for a game with music of its own', async () => {
        const d = new Deck(), page = new EventTarget();
        d.load('/radio/songs/a.mp3'); d.play();
        await settle();
        const stop = unlockDecks([d], page);
        tap = true; page.dispatchEvent(new Event('click')); tap = false;
        await settle();
        expect(d.el.paused).toBe(false);
        stop(); d.dispose();
        expect([d.el.paused, d.src]).toEqual([true, '']);
    });
});

describe('a game with music of its own', () => {
    it('has it until it gives it back, once', () => {
        const a = takeMusic(), b = takeMusic();
        a(); a();
        expect(musicTaken()).toBe(true);
        b();
        expect(musicTaken()).toBe(false);
    });
});
