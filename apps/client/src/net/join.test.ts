import { afterEach, describe, expect, it, vi } from 'vitest';
import { NO_NAME } from '@elmhood/protocol';
import { joinAgain } from './join.ts';

const replies = (...r: [number, object][]) => {
    const sent: object[] = [];
    vi.stubGlobal('fetch', async (_: string, o: RequestInit) => { sent.push(JSON.parse(o.body as string)); const [status, body] = r.shift()!; return new Response(JSON.stringify(body), { status }); });
    return sent;
};
afterEach(() => { vi.unstubAllGlobals(); });

describe('joining again', () => {
    it('is whoever the cookie says: no name is sent', async () => {
        const sent = replies([200, { token: 't', name: 'Anna', pid: 'p_1' }]);
        expect(await joinAgain('Anna')).toMatchObject({ kind: 'token', name: 'Anna' });
        expect(sent).toEqual([{}]);
    });
    it('with no cookie a guest goes on under the name they had', async () => {
        const sent = replies([400, { error: NO_NAME }], [201, { token: 't', name: 'Anna', pid: 'p_2' }]);
        expect(await joinAgain('Anna', 'k2x')).toMatchObject({ kind: 'token', pid: 'p_2' });
        expect(sent).toEqual([{ look: 'k2x' }, { name: 'Anna', look: 'k2x' }]);
    });
    it('any other refusal stands', async () => {
        const sent = replies([403, { error: 'Du är avstängd.' }]);
        expect(await joinAgain('Anna')).toEqual({ kind: 'refused', error: 'Du är avstängd.' });
        expect(sent.length).toBe(1);
    });
});
