import { describe, expect, it } from 'vitest';
import { lookSync } from './lookSync.ts';

describe('lookSync', () => {
    it('the profile wins over a stale device', () => {
        expect(lookSync('k2new0000000', 'k2old0000000', false)).toEqual({ kind: 'adopt', look: 'k2new0000000' });
    });
    it('a wardrobe save that never reached the profile is sent again', () => {
        expect(lookSync('k2old0000000', 'k2new0000000', true)).toEqual({ kind: 'push', look: 'k2new0000000' });
    });
    it('an empty profile takes the device look; an empty device takes the profile', () => {
        expect(lookSync('', 'k2dev0000000', false)).toEqual({ kind: 'push', look: 'k2dev0000000' });
        expect(lookSync('k2pro0000000', undefined, false)).toEqual({ kind: 'adopt', look: 'k2pro0000000' });
    });
    it('nothing to do when they agree or both are empty', () => {
        expect(lookSync('k2same000000', 'k2same000000', true)).toEqual({ kind: 'same' });
        expect(lookSync('', undefined, false)).toEqual({ kind: 'same' });
    });
});
