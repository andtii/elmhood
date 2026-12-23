import { expect, it } from 'vitest';
import { X_ORDER, myTurn, setTurn, tapX, whose, xTap, type XWhat } from './xTurn.ts';

/** Whose X is with these offered. */
const of = (...here: XWhat[]) => whose(Object.fromEntries(X_ORDER.map((w) => [w, { here: () => here.includes(w) }])) as Record<XWhat, { here: () => boolean }>);

it('nobody has it with nothing here, and each has it alone', () => {
    expect(of()).toBe('');
    for (const w of X_ORDER) expect(of(w)).toBe(w);
    expect(new Set(X_ORDER).size).toBe(X_ORDER.length);
});

it('a bicycle left by a portal can be taken: the portal one can walk into (#1238)', () => {
    expect(of('fjall', 'bike')).toBe('bike');
    expect(of('flyg', 'bike')).toBe('bike');
    expect(of('fjall', 'board')).toBe('board');
});

it('a board under the arm gives way to what one has come up to, and goes before what is there to look at', () => {
    for (const w of ['fjall', 'flyg', 'linbana', 'glide', 'pool', 'vehicle'] as const) expect(of('carried', w)).toBe(w);
    for (const w of ['tramp', 'graffiti', 'konsert', 'tame'] as const) expect(of('carried', w)).toBe('carried');
});

it('on the way up with a bicycle or a board the lift comes first, and a door before all', () => {
    expect(of('linbana', 'bike')).toBe('linbana');
    expect(of('linbana', 'board')).toBe('linbana');
    for (const w of X_ORDER) expect(of(w, 'train')).toBe('train');
});

it('only the one whose turn it is shows, and a tap is that one\'s', () => {
    setTurn(of('fjall', 'bike'));
    expect([myTurn('bike'), myTurn('fjall')]).toEqual([true, false]);
    tapX('bike')();
    expect(xTap.what).toBe('bike');
    setTurn(''); xTap.what = '';
});
