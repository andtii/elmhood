import { describe, expect, it } from 'vitest';
import { BUTTON } from './buttons.ts';
import * as games from './games.ts';
import type { Does } from './games.ts';

const pad = (...down: (keyof typeof BUTTON)[]) => ({ axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.some((b) => BUTTON[b] === i), value: 0 })) }) as unknown as Gamepad;
const tables = Object.entries(games).filter(([k, v]) => k === k.toUpperCase() && typeof v === 'object') as [string, Record<string, Does>][];

describe('the games\' buttons', () => {
    it.each(tables)('%s: no button does two things, and every shoulder button has another beside it', (name, t) => {
        const all = Object.values(t).flatMap((d) => d.slice(1));
        expect(new Set(all).size).toBe(all.length);
        // (on the mountains and the BMX the stick gives fart and brakes too, there are three more grabs, and the menu changes gear)
        const other = name === 'BERGET' ? [t.fast, t.slow, t.g4, t.gear] : name === 'FJALLET' ? [t.g4] : name === 'BMX' ? [t.fast, t.slow] : [];
        for (const [, ...b] of Object.values(t).filter((d) => !other.includes(d))) expect(b.some((x) => !/^[LR][BT]$/.test(x)) || b.join() === 'LB,RB' || b.join() === 'LB,RB,LT').toBe(true);
    });
    it('the hint names the first button of each, in the table\'s order', () => {
        expect(games.padLine({ a: ['kasta', 'A', 'RT'], b: ['', 'X'], c: ['sikta', 'LStick'] })).toBe('A kasta · Vänster spak sikta');
    });
    it('a press is told once, whichever of its buttons it was', () => {
        const hit = games.hits(), d: Does = ['', 'RB', 'X'];
        expect([hit(pad('X'), d), hit(pad('X'), d), hit(pad(), d), hit(pad('RB'), d)]).toEqual([true, false, false, true]);
        expect([games.holds(pad('X'), d), games.holds(pad('A'), d)]).toEqual([true, false]);
    });
    it('a meter\'s button held as the turn begins starts nothing until it was let go', () => {
        const a = games.holdOf('A');
        expect([a.look(pad('A')), a.look(pad('A')), a.look(pad()), a.look(pad('A')), a.look(pad('A')), a.look(pad())]).toEqual(['', '', '', 'down', '', 'up']);
        a.look(pad('A'));
        expect(a.look(null)).toBe('lost');
        a.rest();
        expect(a.look(pad('A'))).toBe('');
    });
    describe.each(['A', 'RT'] as const)('a throw with %s', (b) => {
        const held = () => { const p = pad(b); (p.buttons[BUTTON.RT] as { value: number }).value = b === 'RT' ? 1 : 0; return p; };
        const taken = () => { const pull = games.pullOf(); pull(pad(), true, false); expect(pull(held(), true, false)).toBe('down'); expect(pull(held(), true, true)).toBe(''); return pull; };
        it('is thrown as it is let go', () => { const pull = taken(); expect([pull(pad(), true, true), pull(pad(), true, false)]).toEqual(['up', '']); });
        it('is not thrown when Start gives the controller to the bar, nor by what is still held after it', () => {
            const pull = taken();
            expect([pull(null, true, true), pull(null, true, false), pull(pad(), true, false)]).toEqual(['lost', '', '']);
        });
        it('nor when a panel takes its buttons', () => { const pull = taken(); expect(pull({ axes: [0, 0, 0, 0], buttons: [] } as unknown as Gamepad, true, true)).toBe('lost'); });
        it('begins only where one may throw', () => { const pull = games.pullOf(); expect([pull(pad(), false, false), pull(held(), false, false)]).toEqual(['', '']); });
    });
});
