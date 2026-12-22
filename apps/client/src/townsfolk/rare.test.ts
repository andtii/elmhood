import { describe, expect, it } from 'vitest';
import { buildFigure } from '../kuller/figure.ts';
import { DEFAULT_LOOK, validLook } from '../kuller/look.ts';
import { sightingLine } from '../sightings.ts';
import { FOLK_WORDS, ONE_IN, RARE_FOLK, rareFolk } from './rare.ts';

describe('the rare townsfolk', () => {
    it('are about one grown resident in 120, each kind of them, the same ones for good', () => {
        const n = RARE_FOLK.map(() => 0), all = 60_000;
        for (let id = 0; id < all; id++) {
            const r = rareFolk(id, false, false, null);
            expect(rareFolk(id, false, false, null)).toBe(r);
            if (r >= 0) n[r]!++;
        }
        const sum = n.reduce((a, b) => a + b, 0);
        expect(sum / all).toBeGreaterThan(0.75 / ONE_IN);
        expect(sum / all).toBeLessThan(1.3 / ONE_IN);
        for (const k of n) expect(k).toBeGreaterThan(sum / 8);
    });

    it('are never children, on a bicycle or in company', () => {
        for (let id = 0; id < 2000; id++) {
            expect(rareFolk(id, true, false, null)).toBe(-1);
            expect(rareFolk(id, false, true, null)).toBe(-1);
            expect(rareFolk(id, false, false, 'dog')).toBe(-1);
        }
    });

    it('have figures that can be made', () => {
        for (const r of RARE_FOLK) {
            const look = { ...DEFAULT_LOOK, ...r.look };
            expect(validLook(look), r.id).not.toBeNull();
            const f = buildFigure(look, false, r.costume);
            expect([...f.mesh.geometry.attributes.position!.array].every(Number.isFinite), r.id).toBe(true);
        }
    });

    it('are told of the first time', () => {
        expect(sightingLine(RARE_FOLK, FOLK_WORDS, [], 'krakan')).toBe('Där går Kråkan! Ovanlig bybo 1 av 4');
        expect(sightingLine(RARE_FOLK, FOLK_WORDS, ['krakan', 'glittret', 'rymdis'], 'sportisen')).toBe('Där går Sportisen! Nu har du sett alla 4 ovanliga bybor');
    });
});
