import { describe, expect, it } from 'vitest';
import type { PoolCard, ShufCard } from '@elmhood/protocol';
import { onPoolCard, pool, poolCard } from '../pool/store.ts';
import { onShufCard, shuf, shufCard } from '../shuffle/store.ts';
import { Cards, cardsOnWelcome } from './cards.ts';

type Card = { game: number; v: number; who?: string };

describe('the card a page keeps', () => {
    it('the newest of its game, and any of another game', () => {
        let kept: Card | null = null;
        const cards = new Cards<Card>(() => kept, (c) => { kept = c; });
        expect(cards.on({ game: 1, v: 3 })).toBe(true);
        expect(cards.on({ game: 1, v: 2 })).toBe(false);
        expect(cards.on({ game: 1, v: 3, who: 'again' })).toBe(false);
        expect(cards.on({ game: 1, v: 4 })).toBe(true);
        expect(cards.on({ game: 2, v: 1 })).toBe(true);
        expect(kept).toEqual({ game: 2, v: 1 });
    });

    it('the first on a new connection whatever its number, told once, with the card in place', () => {
        let kept: Card | null = { game: 1, v: 40 };
        const told: unknown[] = [];
        const cards = new Cards<Card>(() => kept, (c) => { kept = c; });
        cards.back = (c) => { told.push([c.v, kept?.v]); };
        cardsOnWelcome();
        expect(cards.on({ game: 1, v: 2 })).toBe(true);
        expect(cards.on({ game: 1, v: 1 })).toBe(false);
        expect(cards.on({ game: 1, v: 3 })).toBe(true);
        expect(told).toEqual([[2, 2]]);
    });
});

describe('a new server at the tables', () => {
    it('a shot sent to the old one holds nobody up: the cue and the puck can be taken at once', () => {
        onPoolCard({ game: 1048576, v: 9 } as PoolCard);
        onShufCard({ game: 1048577, v: 7 } as ShufCard);
        pool.sentV = 9; shuf.sentV = 7;
        cardsOnWelcome();
        onPoolCard({ game: 1048576, v: 1 } as PoolCard);
        onShufCard({ game: 1048576, v: 1 } as ShufCard);
        expect([poolCard.card!.v, shufCard.card!.v]).toEqual([1, 1]);
        expect([pool.sentV, shuf.sentV]).toEqual([-1, -1]);
    });
});
