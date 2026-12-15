import { describe, expect, it, vi } from 'vitest';

// the game itself is far too much to load here: what matters is the order of things round it
vi.mock('../Game.tsx', () => ({ Game: () => null, walkIn: vi.fn() }));

describe('walkInWith', () => {
    it('keeps waiting until the player is in, so the title screen never comes back in between', async () => {
        const { game, gameModule, walkInWith } = await import('./load.ts');
        const seen: boolean[] = [];
        let done!: () => void;
        const walked = new Promise<void>((ok) => { done = ok; });
        walkInWith(() => { seen.push(game.waiting, game.ready); done(); });
        expect(game.waiting).toBe(true);
        await walked;
        // while walking in: still waiting (the title's Gate would walk in a second time), and the module is here
        expect(seen).toEqual([true, true]);
        expect(game.waiting).toBe(false);
        expect(game.failed).toBe(false);
        expect(gameModule()).not.toBeNull();
    });

    it('walks in at once once the module is here', async () => {
        const { game, walkInWith } = await import('./load.ts');
        let n = 0;
        walkInWith(() => { n++; });
        expect(n).toBe(1);
        expect(game.waiting).toBe(false);
    });
});
