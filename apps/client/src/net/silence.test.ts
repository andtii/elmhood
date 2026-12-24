import { expect, it } from 'vitest';
import { DOUBT, SILENT, Silence, SPREAD, TICK } from './silence.ts';

let now = 0;
const tick = (s: Silence, owed = true, ms = TICK) => s.tick(owed, now += ms);
const until = (s: Silence, owed = true, ms = TICK) => { for (let i = 1; i < 100; i++) if (tick(s, owed, ms)) return i; return Infinity; };
/** One that has ticked once already. */
const made = (chance: number) => { const s = new Silence(chance); tick(s, false); return s; };

it('silence for some seconds, and the line is dead; not at the same moment for all', () => {
    expect(until(made(0))).toBe(SILENT);
    expect(until(made(0.999))).toBe(SILENT + SPREAD);
});
it('whatever comes begins it anew, and nothing owed is no silence', () => {
    const s = made(0);
    for (let i = 0; i < 50; i++) { expect(tick(s)).toBe(false); s.heard(); }
    expect(until(s, false)).toBe(Infinity);
    expect(until(s)).toBe(SILENT);
});
it('a page that is held up itself has not listened: ticks that come late are no silence', () => {
    const s = made(0);
    expect(until(s, true, 2500)).toBe(Infinity);
    expect(until(s)).toBe(SILENT);
});
it('with reason to doubt it takes less, and never longer than it would have', () => {
    const s = made(0);
    s.doubt();
    expect(until(s)).toBe(DOUBT);
    const t = made(0);
    for (let i = 1; i < SILENT; i++) tick(t);
    t.doubt();
    expect(tick(t)).toBe(true);
});
