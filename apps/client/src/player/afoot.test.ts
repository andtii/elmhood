import { describe, expect, it } from 'vitest';
import { isAfoot, type Doing } from './afoot.ts';
import player from './Player.tsx?raw';

const still: Doing = { flying: false, bicycle: false, board: false, gear: false, pulka: false, trampoline: false, swimming: false };

describe('on foot', () => {
    it('is standing or walking, and nothing else', () => {
        expect(isAfoot(still)).toBe(true);
        for (const k of Object.keys(still) as (keyof Doing)[]) expect(isAfoot({ ...still, [k]: true }), k).toBe(false);
    });

    // the player itself needs a canvas and a physics world: that each offer and key asks is read from its source
    it('is asked by everything that takes or offers a bicycle, a board or a thing to carry', () => {
        const body = (from: string) => { const i = player.indexOf(from); expect(i, from).toBeGreaterThan(0); return player.slice(i, player.indexOf('\n    };', i)); };
        for (const f of ['const boardKey =', 'const pickBoard =', 'const boardPromptAt =', 'const bikeKey =', 'const bikePrompt =']) expect(body(f), f).toContain('afoot()');
        expect(player.match(/hands\.tick\(.*counting\(\)\);/)?.[0]).toContain('!afoot()');
    });

    it('a pulka is left behind when flying starts', () => {
        expect(player).toMatch(/if \(sledding\.sled && \([^\n]*flying[^\n]*standUp\(\)/);
    });
});
