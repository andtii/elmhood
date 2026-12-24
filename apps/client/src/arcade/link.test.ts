import { describe, expect, it, vi } from 'vitest';
import type { ClientMessage } from '@elmhood/protocol';
import { decodePad, encodePad, EVERY, Link } from './link.ts';
import { NO_PAD } from './games/types.ts';

const P = (o: Partial<typeof NO_PAD>) => ({ ...NO_PAD, ...o });

function link(me: number) {
    const sent: ClientMessage[] = [];
    const l = new Link('lokstallarna:m3', (m) => sent.push(m), () => me);
    return { l, sent };
}

describe('arcade link', () => {
    it('packs a pad in two small numbers', () => {
        const s = encodePad(P({ left: true, a: true }), P({ a: true }));
        expect(s).toBe('17,16');
        expect(decodePad(s)).toEqual({ held: P({ left: true, a: true }), hits: P({ a: true }) });
        expect(decodePad('x')).toBeNull();
        expect(decodePad('999,1')).toBeNull();
    });

    it('the first seat taken hosts, and the game\'s seats are the taken ones in order', () => {
        const { l } = link(7);
        expect(l.host).toBe(true);               // alone, not seated yet
        l.onMsg({ type: 'arcade', machine: 'lokstallarna:m3', seats: [0, 4, 0, 7] });
        expect(l.together).toBe(true);
        expect(l.host).toBe(false);
        expect(l.seat).toBe(1);
        l.onMsg({ type: 'arcade', machine: 'lokstallarna:m3', seats: [0, 0, 0, 7] });
        expect(l.host).toBe(true);
        expect(l.seat).toBe(0);
        // refused: alone against the machine, and why
        l.onMsg({ type: 'arcade', machine: 'lokstallarna:m3', seats: [], data: 'the machine is full' });
        expect(l.refused).toBe('the machine is full');
        expect(l.host).toBe(true);
    });

    it('the host gets the others\' pads, their presses once; empty seats are the machine\'s', () => {
        const { l } = link(1);
        l.onMsg({ type: 'arcade', machine: 'lokstallarna:m3', seats: [1, 0, 2, 0] });
        l.onMsg({ type: 'arcade', machine: 'lokstallarna:m3', seats: [], from: 2, data: encodePad(P({ right: true }), P({ right: true })) });
        const a = l.pads(P({ up: true }), NO_PAD, 4);
        expect(a.pads).toEqual([P({ up: true }), P({ right: true }), null, null]);
        expect(a.hits[1]).toEqual(P({ right: true }));
        expect(l.pads(NO_PAD, NO_PAD, 4).hits[1]).toEqual(NO_PAD);
        // a pad from somebody not seated is ignored by the seats; a frame isn't for the host
        let frames = 0;
        l.onFrame = () => { frames++; };
        l.onMsg({ type: 'arcade', machine: 'lokstallarna:m3', seats: [], from: 2, data: 'p|[]' });
        expect(frames).toBe(0);
    });

    it('the others hear frames from the host only; pads go when they change, 20 a second at most', () => {
        const { l, sent } = link(2);
        l.onMsg({ type: 'arcade', machine: 'lokstallarna:m3', seats: [1, 2] });
        const got: string[] = [];
        l.onFrame = (d) => got.push(d);
        l.onMsg({ type: 'arcade', machine: 'lokstallarna:m3', seats: [], from: 1, data: 'p|{}' });
        l.onMsg({ type: 'arcade', machine: 'other', seats: [], from: 1, data: 'p|{}' });
        expect(got).toEqual(['p|{}']);
        l.pad(P({ left: true }), P({ left: true }), 0);
        l.pad(P({ left: true }), NO_PAD, 10);              // too soon
        l.pad(P({ left: true }), P({ a: true }), 20);      // too soon, but the press is kept
        l.pad(P({ left: true }), NO_PAD, EVERY + 1);
        l.pad(P({ left: true }), NO_PAD, 2 * EVERY + 2);   // nothing new
        expect(sent.map((m) => (m.type === 'arcade' ? m.data : ''))).toEqual(['1,1', '1,16']);
        // a guest sends no frames
        l.frame(() => 'x', 10_000);
        expect(sent.length).toBe(2);
    });

    describe('a line that breaks', () => {
        const seated = (me: number) => {
            let id = me;
            const sent: ClientMessage[] = [], news: string[] = [];
            const l = new Link('m', (m) => sent.push(m), () => id);
            l.onNews = (what, who) => news.push(`${what} ${who}`);
            l.sit(2, 10, 20);
            l.onMsg({ type: 'arcade', machine: 'm', seats: [1, 2] });
            sent.length = 0;
            return { l, sent, news, to: (n: number) => { id = n; } };
        };
        it('the host plays on with the machine, and is the host again with a new id', () => {
            const { l, sent, news, to } = seated(1);
            l.line(false, 0); l.line(false, 10); to(-1);
            expect([l.host, l.waits, l.pads(NO_PAD, NO_PAD, 2).pads[1]]).toEqual([true, false, null]);
            to(7); l.line(true, 9000);
            expect(sent).toEqual([{ type: 'arcade', action: 'sit', machine: 'm', seats: 2, x: 10, z: 20, first: true }]);
            l.onMsg({ type: 'arcade', machine: 'm', seats: [7, 2] });
            expect([l.host, l.together, news]).toEqual([true, true, ['away -1', 'back -1']]);
        });
        it('a guest waits: never the host of a game that isn\'t theirs', () => {
            const { l, sent, news, to } = seated(2);
            l.line(false, 0); to(-1);
            expect([l.host, l.waits]).toEqual([false, true]);
            to(8); l.line(true, 60_000);
            expect(sent).toEqual([{ type: 'arcade', action: 'sit', machine: 'm', seats: 2, x: 10, z: 20, first: undefined }]);
            l.onMsg({ type: 'arcade', machine: 'm', seats: [1, 8] });
            expect([l.host, l.waits, news]).toEqual([false, false, ['away -1', 'back -1']]);
        });
        it('the host back too late plays on alone: the other has a game of their own', () => {
            const { l, sent, news, to } = seated(1);
            l.line(false, 0); to(7); l.line(true, 60_000);
            expect([sent.length, l.host, l.together, news]).toEqual([0, true, false, ['away -1', 'gone -1']]);
        });
        it('sits down again as soon as the server knows where we stand', () => {
            vi.useFakeTimers();
            const { l, sent, to } = seated(1);
            l.line(false, 0); to(7); l.line(true, 5000);
            l.onMsg({ type: 'arcade', machine: 'm', seats: [], data: 'no place yet' });
            vi.advanceTimersByTime(400);
            expect(sent.length).toBe(2);
            expect(l.refused).toBe('');
            vi.useRealTimers();
        });
        it('the other\'s line: told when it breaks, is back or was given up', () => {
            const { l, news } = seated(2);
            l.onMsg({ type: 'arcade', machine: 'm', seats: [1, 2], away: [1] });
            expect(l.waits).toBe(true);
            l.onMsg({ type: 'arcade', machine: 'm', seats: [9, 2], away: [] });
            expect(l.waits).toBe(false);
            l.onMsg({ type: 'arcade', machine: 'm', seats: [9, 2], away: [9] });
            l.onMsg({ type: 'arcade', machine: 'm', seats: [2, 0], away: [] });
            expect([l.host, news]).toEqual([true, ['away 1', 'back 1', 'away 9', 'gone 9']]);
        });
        it('the machine plays for one who is away', () => {
            const { l } = seated(1);
            l.onMsg({ type: 'arcade', machine: 'm', seats: [], from: 2, data: encodePad(P({ up: true }), NO_PAD) });
            expect(l.pads(NO_PAD, NO_PAD, 2).pads[1]).toEqual(P({ up: true }));
            l.onMsg({ type: 'arcade', machine: 'm', seats: [1, 2], away: [2] });
            expect(l.pads(NO_PAD, NO_PAD, 2).pads[1]).toBeNull();
        });
        it('somebody who gets up is no news', () => {
            const { l, news } = seated(2);
            l.onMsg({ type: 'arcade', machine: 'm', seats: [2, 0], away: [] });
            expect(news).toEqual([]);
        });
    });
});
