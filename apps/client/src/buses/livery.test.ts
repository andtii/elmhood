import { describe, expect, it } from 'vitest';
import { liveryOf } from './livery.ts';

describe('which bus runs a line', () => {
    it('Skånetrafiken\'s yellow in its towns, and on 562 wherever it runs', () => {
        for (const l of ['539', '545', '920', '562']) expect(liveryOf('skane', l, false)).toBe('skane');
        expect(liveryOf(undefined, '562', false)).toBe('skane');        // in Älmhult's timetable (Kronoberg's feed)
    });
    it('Kronoberg\'s green otherwise: town lines light, regional lines dark', () => {
        expect(liveryOf(undefined, '1', true)).toBe('town');
        for (const l of ['123', '157', '130']) expect(liveryOf(undefined, l, false)).toBe('regional');
    });
});
