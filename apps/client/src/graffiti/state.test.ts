// The wall's list on the page: an answer that was on its way when one sprayed doesn't take the new tag down again.
import { afterEach, expect, it, vi } from 'vitest';
import type { Tag } from '@elmhood/protocol';
import { graffiti, spray, watchWall } from './state.ts';

afterEach(() => { vi.unstubAllGlobals(); });

it('a late answer from before a change is left out', async () => {
    const mine: Tag = { id: 1, pid: 'p_a', name: 'A', at: 5, slot: 3, parts: [] };
    let late: (r: Response) => void = () => {};
    vi.stubGlobal('fetch', (_: string, init?: RequestInit) => (init?.method === 'POST'
        ? Promise.resolve(Response.json({ tags: [mine], can: true, done: true }))
        : new Promise<Response>((ok) => { late = ok; })));
    const stop = watchWall(() => true);
    expect(await spray(3, [])).toBe(true);
    late(Response.json({ tags: [], can: true, done: false }));
    await new Promise((r) => setTimeout(r, 5));
    stop();
    expect([graffiti.tags.length, graffiti.done, graffiti.note]).toEqual([1, true, '']);
});
it('what the server says when it refuses is shown, with the wall as it is now', async () => {
    vi.stubGlobal('fetch', (_: string, init?: RequestInit) => Promise.resolve(init?.method === 'POST'
        ? Response.json({ error: 'Någon hann före.' }, { status: 409 }) : Response.json({ tags: [], can: true, done: false })));
    expect(await spray(3, [])).toBe(false);
    expect([graffiti.tags.length, graffiti.done, graffiti.note, graffiti.busy]).toEqual([0, false, 'Någon hann före.', false]);
});
