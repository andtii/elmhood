import { describe, expect, it } from 'vitest';
import { ALIVE, BACK_FOR, cameBack, keepPlaying, SHORT, stopPlaying, TRIES, type Playing } from './back.ts';

const T0 = 1_000_000_000, MIN = 60_000;
/** Played ten minutes in tab a, then this. */
const was = (o: Partial<Playing> = {}): Playing => ({ from: T0, at: T0 + 10 * MIN, tab: 'a', closed: false, hidden: false, quick: 0, errors: [], doing: '', ...o });
const at = T0 + 10 * MIN;

describe('a page loaded after one that was played', () => {
    it('the browser threw it away: straight back in, and it is told of', () => {
        const w = was(), b = cameBack(w, at + 3000, 'a', false);
        expect(b.in).toBe(true);
        expect(b.died).toBe(w);
        // some browsers call it a reload
        expect(cameBack(w, at + 3000, 'a', true)).toMatchObject({ in: true, died: w });
    });
    it('half an hour later it is a new visit', () => {
        expect(cameBack(was(), at + BACK_FOR, 'a', false).in).toBe(true);
        expect(cameBack(was(), at + BACK_FOR + 1, 'a', false)).toEqual({ in: false, died: null, quick: 0 });
        expect(cameBack(null, at, 'a', true).in).toBe(false);
        // the clock was set back
        expect(cameBack(was(), at - 1, 'a', true).in).toBe(false);
    });
    it('reloaded by the player: straight back in, nothing to tell', () => {
        expect(cameBack(was({ closed: true }), at + 1000, 'a', true)).toEqual({ in: true, died: null, quick: 0 });
    });
    it('closed, or gone elsewhere and come back: left on purpose, the title', () => {
        expect(cameBack(was({ closed: true }), at + 1000, 'b', false).in).toBe(false);
        expect(cameBack(was({ closed: true }), at + 1000, 'a', false).in).toBe(false);
        expect(cameBack(was({ closed: true }), at + 1000, 'b', true).in).toBe(false);
    });
    it('thrown away in the background: straight back in, without a word', () => {
        expect(cameBack(was({ hidden: true }), at + 5 * MIN, 'a', false)).toEqual({ in: true, died: null, quick: 0 });
    });
    it('a second tab doesn\'t take over from one that plays', () => {
        expect(cameBack(was(), at + 2000, 'b', false).in).toBe(false);
        expect(cameBack(was({ hidden: true }), at + 5 * MIN, 'b', false).in).toBe(false);
        // that one has gone quiet: the phone opened the page anew in another tab
        expect(cameBack(was(), at + ALIVE, 'b', false).in).toBe(true);
    });
    it('dying again and again right after going in ends at the title', () => {
        let quick = 0, n = 0;
        for (let b; (b = cameBack(was({ from: at - SHORT / 2, quick }), at + 1000, 'a', false)).in; quick = b.quick) n++;
        expect(n).toBe(TRIES - 1);
        // a longer while in the game in between starts the count anew
        expect(cameBack(was({ quick: TRIES }), at + 1000, 'a', false)).toMatchObject({ in: true, quick: 0 });
    });
});

describe('the line a page that plays writes', () => {
    const line = () => JSON.parse(localStorage.getItem('elmhood:playing') ?? 'null') as Playing | null;
    it('says closed when the page goes, also when the browser hides it after; and open again if it is shown again', () => {
        keepPlaying(() => ({ errors: ['e'], doing: 'vid 0, 0' }));
        expect(line()).toMatchObject({ closed: false, errors: ['e'], doing: 'vid 0, 0' });
        dispatchEvent(new Event('pagehide'));
        document.dispatchEvent(new Event('visibilitychange'));
        expect(line()!.closed).toBe(true);
        dispatchEvent(new Event('pageshow'));
        expect(line()!.closed).toBe(false);
    });
    it('is gone when the player leaves for good, and stays gone', () => {
        stopPlaying();
        dispatchEvent(new Event('pagehide'));
        expect(line()).toBeNull();
    });
});
