import { expect, it } from 'vitest';
import { heard } from './heard.ts';

it('rolls another player\'s putt once, and leaves its end to them', () => {
    const a = heard(1, { id: 7, at: 500 }, 8, false, '');
    expect(a).toMatchObject({ roll: true, mine: false });
    expect(heard(1, { id: 7, at: 500 }, 8, false, a.key).roll).toBe(false);
    expect(heard(1, { id: 7, at: 900 }, 8, false, a.key).roll).toBe(true);
});
it('our own is rolled by the stroke itself, not by the card, nor again while the answer is on its way', () => {
    const a = heard(1, { id: 8, at: 500 }, 8, true, '');
    expect(a.roll).toBe(false);
    expect(heard(1, { id: 8, at: 500 }, 8, false, a.key).roll).toBe(false);
});
it('back on a new connection with our putt still on the card: rolled again, and its end is ours to tell', () => {
    const a = heard(1, { id: 8, at: 500 }, 8, true, '');
    expect(heard(1, { id: 9, at: 500 }, 9, false, a.key)).toMatchObject({ roll: true, mine: true });
    expect(heard(1, { id: 9, at: 500 }, 9, true, a.key).roll).toBe(false);       // it never stopped rolling here
});
