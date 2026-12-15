import { beforeEach, describe, expect, it, vi } from 'vitest';

// the game itself is far too much to load here: what matters is the order of things round it
vi.mock('../Game.tsx', () => ({ Game: () => null, walkIn: vi.fn() }));

type Load = typeof import('./load.ts');
let L: Load;
const fake = { Game: () => null, walkIn: () => {} } as unknown as Awaited<ReturnType<Parameters<Load['makeWalkIn']>[0]['load']>>;
const tick = () => new Promise((r) => setTimeout(r, 5));

beforeEach(async () => {
    vi.resetModules();
    L = await import('./load.ts');
});

describe('walkInWith', () => {
    it('keeps waiting until the player is in, so the title screen never comes back in between', async () => {
        const seen: boolean[] = [];
        let done!: () => void;
        const walked = new Promise<void>((ok) => { done = ok; });
        L.walkInWith(() => { seen.push(L.game.waiting, L.game.ready); done(); });
        expect(L.game.waiting).toBe(true);
        await walked;
        // while walking in: still waiting (the title's Gate would walk in a second time), and the module is here
        expect(seen).toEqual([true, true]);
        expect(L.game.waiting).toBe(false);
        expect(L.game.failed).toBe(false);
        expect(L.gameModule()).not.toBeNull();
        // once it is here: at once
        let n = 0;
        L.walkInWith(() => { n++; });
        expect(n).toBe(1);
    });
});

describe('a game file that does not come', () => {
    it('is tried again, and the player walks in when it comes', async () => {
        let calls = 0;
        const reload = vi.fn(() => true);
        const walkIn = L.makeWalkIn({ load: () => (++calls === 1 ? Promise.reject(new Error('net')) : Promise.resolve(fake)), reload, retryMs: 0 });
        const walk = vi.fn();
        walkIn(walk);
        await tick(); await tick();
        expect(calls).toBe(2);
        expect(walk).toHaveBeenCalledTimes(1);
        expect(reload).not.toHaveBeenCalled();
        expect([L.game.waiting, L.game.failed]).toEqual([false, false]);
    });

    it('then loads the page anew (a deploy replaced it), still saying "Kliver på…"', async () => {
        const reload = vi.fn(() => true);
        const walkIn = L.makeWalkIn({ load: () => Promise.reject(new Error('404')), reload, retryMs: 0 });
        const walk = vi.fn();
        walkIn(walk);
        await tick(); await tick();
        expect(reload).toHaveBeenCalledTimes(1);
        expect(walk).not.toHaveBeenCalled();
        expect([L.game.waiting, L.game.failed]).toEqual([true, false]);
    });

    it('and says so when the page may not be loaded anew (it was once already)', async () => {
        const walkIn = L.makeWalkIn({ load: () => Promise.reject(new Error('404')), reload: () => false, retryMs: 0 });
        walkIn(vi.fn());
        await tick(); await tick();
        expect([L.game.waiting, L.game.failed]).toEqual([false, true]);
    });
});
