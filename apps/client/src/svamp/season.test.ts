import { describe, expect, it } from 'vitest';
import { foundText, growing, inSeason } from './season.ts';

describe('mushrooms: the season', () => {
    it('grows chanterelles in summer and autumn, yellowfoot into December, nothing in spring', () => {
        expect(growing('2026-07-15')).toEqual(['kantarell']);
        expect(growing('2026-09-10')).toEqual(['kantarell', 'trattkantarell', 'karljohan', 'flugsvamp']);
        expect(growing('2026-12-19')).toEqual(['trattkantarell']);
        expect(growing('2027-03-01')).toEqual([]);
        expect(inSeason('kantarell', '2026-06-20')).toBe(true);
        expect(inSeason('kantarell', '2026-06-19')).toBe(false);
    });
    it('says what was found, in Swedish', () => {
        expect(foundText('kantarell')).toBe('Du hittade en kantarell!');
        expect(foundText('karljohan')).toBe('Du hittade en Karl Johan!');
        expect(foundText('flugsvamp')).toBe('En flugsvamp! Den är giftig, så den får stå kvar.');
    });
});
