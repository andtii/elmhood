import { expect, test } from 'vitest';
import { BATHS } from '../swim/places.ts';
import { along, over } from '../swim/jetty.ts';
import { CAST, floatAt, spotAt, SPOTS } from './spots.ts';

test('one spot at the outer end of every bathing place\'s jetty, on its deck, facing out', () => {
    expect(SPOTS.map((s) => s.id)).toEqual(BATHS.map((b) => b.id));
    for (const s of SPOTS) {
        expect(over(s.deck, s.x, s.z)).toBe(true);
        expect(along(s.deck, s.x, s.z).a).toBeGreaterThan(s.deck.len - 1);
        // the float lands beyond the deck, out over the water
        const [fx, fz] = floatAt(s.x, s.z, s.yaw);
        expect(over(s.deck, fx, fz)).toBe(false);
        expect(along(s.deck, fx, fz).a).toBeCloseTo(along(s.deck, s.x, s.z).a + CAST, 6);
    }
});

test('fishing is offered at the end of a jetty, not on the shore nor halfway out', () => {
    const s = SPOTS.find((x) => x.id === 'mockeln')!;
    expect(spotAt(s.x, s.z)?.id).toBe('mockeln');
    expect(spotAt(s.x + 20, s.z)).toBeNull();
    expect(spotAt(s.deck.x, s.deck.z)).toBeNull();
});
