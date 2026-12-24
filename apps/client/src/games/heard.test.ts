import { expect, it } from 'vitest';
import { heard } from './heard.ts';

const NONE = { rolling: false, as: -1 };
it('plays another player\'s stroke once, and leaves its end to them', () => {
    const a = heard(1, { id: 7, at: 500 }, 8, NONE, '');
    expect(a).toMatchObject({ roll: true, mine: false });
    expect(heard(1, { id: 7, at: 500 }, 8, NONE, a.key).roll).toBe(false);
    expect(heard(1, { id: 7, at: 900 }, 8, NONE, a.key).roll).toBe(true);
});
it('our own is played by the stroke itself, not by the card: nor when it was over and told before the card came', () => {
    expect(heard(1, { id: 8, at: 500 }, 8, { rolling: true, as: 8 }, '').roll).toBe(false);
    expect(heard(1, { id: 8, at: 500 }, 8, { rolling: false, as: 8 }, '').roll).toBe(false);
});
it('back on a new connection with our stroke still on the card: played again, and its end is ours to tell', () => {
    const seen = heard(1, { id: 8, at: 500 }, 8, { rolling: true, as: 8 }, '').key;
    expect(heard(1, { id: 9, at: 500 }, 9, { rolling: false, as: 8 }, seen)).toMatchObject({ roll: true, mine: true });
    expect(heard(1, { id: 9, at: 500 }, 9, NONE, '')).toMatchObject({ roll: true, mine: true });      // the page loaded anew
    expect(heard(1, { id: 9, at: 500 }, 9, { rolling: true, as: 8 }, seen).roll).toBe(false);          // it never stopped rolling here
});
