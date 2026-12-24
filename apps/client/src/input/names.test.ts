import { afterEach, describe, expect, it } from 'vitest';
import { keyName, keyText } from '../hud/Key.tsx';
import { buttonName, isSony } from './names.ts';
import { playing } from './playing.ts';

describe('the name a button shows', () => {
    afterEach(() => { playing.by = 'keys'; playing.sony = false; });

    it('is the key on a keyboard, whatever the controller has', () => {
        expect([keyName('X'), keyName('T'), keyName('Z', null), keyText('J')]).toEqual(['X', 'T', 'Z', ' (J)']);
    });
    it('is the controller\'s button that does the same, and nothing where none does', () => {
        playing.by = 'pad';
        expect([keyName('X'), keyName('Z'), keyName('J', 'X'), keyName('T'), keyName('Z', null), keyText('T')]).toEqual(['RB', 'Y', 'X', '', '', '']);
    });
    it('is nothing where one taps the button itself, as on a computer\'s screen touched it isn\'t', () => {
        playing.by = 'touch';
        expect(keyName('X')).toBe('X'); // (this device has a keyboard: a finger on its screen takes no hint away)
    });
    it('is PlayStation\'s own on its controllers', () => {
        expect([isSony('DualSense Wireless Controller (Vendor: 054c)'), isSony('Wireless Controller'), isSony('Xbox Wireless Controller')]).toEqual([true, true, false]);
        expect([buttonName('A', true), buttonName('RB', true), buttonName('Left', true), buttonName('A')]).toEqual(['✕', 'R1', '✛ ←', 'A']);
    });
});
