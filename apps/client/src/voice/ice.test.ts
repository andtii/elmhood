import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { STUN_SERVERS, type TurnReply } from '@elmhood/protocol';
import { IceServers } from './ice.ts';

const RELAY = { urls: ['turn:relay:3478?transport=udp'], username: 'u', credential: 'c' };
const WITH: TurnReply = { iceServers: [...STUN_SERVERS, RELAY], relay: true, ttl: 86400 };
const WITHOUT: TurnReply = { iceServers: STUN_SERVERS, relay: false, ttl: 60 };
const H = 3600_000;

/** an IceServers with a clock and a server of its own; `answer` may change between calls */
function setUp(first: unknown) {
    const w = { t: 1_000_000, calls: 0, answer: first, ice: null as unknown as IceServers };
    w.ice = new IceServers((async () => { w.calls++; if (w.answer instanceof Error) throw w.answer; return w.answer instanceof Response ? w.answer : Response.json(w.answer); }) as typeof fetch, () => w.t);
    return w;
}

describe('the ICE servers', () => {
    beforeEach(() => { vi.stubGlobal('RTCPeerConnection', class { close() {} }); });
    afterEach(() => { vi.unstubAllGlobals(); });

    test('the first call waits for them; one fetch for a page', async () => {
        const w = setUp(WITH);
        expect(w.ice.ready()).toBe(false);
        expect(w.ice.ready()).toBe(false);
        await w.ice.whenReady();
        expect(w.ice.ready()).toBe(true);
        expect(w.ice.servers).toEqual(WITH.iceServers);
        expect(w.ice.state).toBe('relay');
        w.t += 11 * H;
        expect(w.ice.ready()).toBe(true);
        expect(w.calls).toBe(1);
    });

    test('new credentials half way through their life, with calls going on meanwhile', async () => {
        const w = setUp(WITH);
        await w.ice.whenReady();
        w.t += 12 * H;
        w.answer = { ...WITH, iceServers: [{ ...RELAY, username: 'u2' }] };
        expect(w.ice.ready()).toBe(true);
        await vi.waitFor(() => expect(w.ice.servers[0].username).toBe('u2'));
        expect(w.calls).toBe(2);
    });

    test('a failed renewal keeps the relay while its credentials last, then drops it', async () => {
        for (const bad of [new Error('offline'), WITHOUT]) {
            const w = setUp(WITH);
            await w.ice.whenReady();
            w.answer = bad;
            w.t += 13 * H;
            expect(w.ice.ready()).toBe(true);
            await vi.waitFor(() => expect(w.calls).toBe(2));
            await new Promise((r) => setTimeout(r));
            expect(w.ice.state).toBe('relay');
            expect(w.ice.servers).toEqual(WITH.iceServers);
            w.t += 11 * H;
            expect(w.ice.ready()).toBe(false); // run out: asked for first
            await w.ice.whenReady();
            expect(w.ice.ready()).toBe(true);
            expect(w.ice.servers).toEqual(STUN_SERVERS);
        }
    });

    test('anything wrong gives STUN, and it is asked again in half a minute', async () => {
        for (const bad of [new Error('offline'), Response.json({ error: 'x' }, { status: 429 }), new Response('<!doctype html>'), {}, { ...WITH, ttl: 0 }]) {
            const w = setUp(bad);
            await w.ice.whenReady();
            expect(w.ice.ready()).toBe(true);
            expect(w.ice.servers).toEqual(STUN_SERVERS);
            expect(w.ice.state).toBe('failed');
            w.t += 29_000;
            w.ice.ready();
            expect(w.calls).toBe(1);
            w.answer = WITH;
            w.t += 2_000;
            expect(w.ice.ready()).toBe(true);
            await vi.waitFor(() => expect(w.ice.state).toBe('relay'));
        }
    });

    test('a late answer: the first call goes without it, the next ones have it', async () => {
        let answer!: (r: Response) => void;
        let t = 1_000_000;
        const s = new IceServers(() => new Promise((r) => { answer = r; }), () => t);
        expect(s.ready()).toBe(false);
        t += 4_900;
        expect(s.ready()).toBe(false);
        t += 200;
        expect(s.ready()).toBe(true);
        expect(s.servers).toEqual(STUN_SERVERS);
        answer(Response.json(WITH));
        await vi.waitFor(() => expect(s.state).toBe('relay'));
        expect(s.servers).toEqual(WITH.iceServers);
    });

    test('servers this browser can\'t use are not used', async () => {
        const made: RTCConfiguration[] = [];
        vi.stubGlobal('RTCPeerConnection', class { constructor(c: RTCConfiguration) { made.push(c); if (c.iceServers!.length > STUN_SERVERS.length) throw new SyntaxError('bad url'); } });
        const w = setUp(WITH);
        await w.ice.whenReady();
        expect(made).toEqual([]);   // none before a call: making one takes a while
        w.ice.connection({ iceTransportPolicy: 'all' });
        expect(made.at(-1)).toEqual({ iceTransportPolicy: 'all', iceServers: STUN_SERVERS });
        expect(w.ice.servers).toEqual(STUN_SERVERS);
        expect(w.ice.state).toBe('failed');
    });

    test('no relay there: voice as before', async () => {
        const w = setUp(WITHOUT);
        await w.ice.whenReady();
        expect(w.ice.ready()).toBe(true);
        expect(w.ice.state).toBe('no relay');
    });
});
