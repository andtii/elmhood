import { expect, test } from 'vitest';
import { KEPT, SignalBox } from './signalBox.ts';

const box = () => {
    const got: string[] = [], b = new SignalBox(() => {});
    return { b, got, listen: () => { b.onSignal = (from, data) => { got.push(`${from} ${data}`); }; } };
};

test('a call that comes before the voice chat is there is handed to it, once and in order', () => {
    const { b, got, listen } = box();
    b.take(4, 'offer'); b.take(4, 'ice'); b.take(5, 'offer');
    listen();
    expect(got).toEqual(['4 offer', '4 ice', '5 offer']);
    b.take(4, 'ice 2');
    b.onSignal = null; listen();
    expect(got).toEqual(['4 offer', '4 ice', '5 offer', '4 ice 2']);
});

test('calls to the id we had before a reconnect are forgotten', () => {
    const { b, got, listen } = box();
    b.take(4, 'offer'); b.take(-1, ''); b.take(6, 'offer');
    listen();
    expect(got).toEqual(['6 offer']);
    b.take(-1, '');
    expect(got).toEqual(['6 offer', '-1 ']);   // (the voice chat hears of a new id itself)
});

test('only the latest are kept', () => {
    const { b, got, listen } = box();
    for (let i = 0; i < KEPT + 5; i++) b.take(4, `${i}`);
    listen();
    expect(got.length).toBe(KEPT);
    expect(got[0]).toBe('4 5');
});
