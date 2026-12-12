import { describe, expect, it } from 'vitest';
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
});
