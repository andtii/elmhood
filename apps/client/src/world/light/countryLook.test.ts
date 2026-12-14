import { describe, expect, it } from 'vitest';
import { countryKind, countryLook, type GenBuilding } from '@elmhood/town-kit';

const b = (id: string, kind: string, area: number, extra: Partial<GenBuilding> = {}): GenBuilding => ({
    id, kind, area, footprint: [[0, 0], [10, 0], [10, 8], [0, 8]], base: 0, height: 3.6, levels: 1, roof: { shape: 'gabled', height: 2 },
    heightSource: 'default', rect: 1, obb: { cx: 5, cz: 4, angle: 0, len: 10, wid: 8 }, ...extra,
});
const red = (c: { r: number; g: number }) => c.r > c.g * 2;

describe('the countryside\'s look (town-kit country-look.ts)', () => {
    it('barns, small buildings and houses by their kind and size', () => {
        expect(countryKind(b('w1', 'barn', 90))).toBe('barn');
        expect(countryKind(b('w2', 'yes', 300))).toBe('barn');
        expect(countryKind(b('w3', 'garage', 30))).toBe('small');
        expect(countryKind(b('w4', 'yes', 25))).toBe('small');
        expect(countryKind(b('w5', 'house', 300))).toBe('house');
        expect(countryKind(b('w6', 'yes', 110))).toBe('house');
    });

    it('the same id, the same look; most houses falu red, barns always red', () => {
        expect(countryLook(b('w42', 'house', 100)).wall.getHexString()).toBe(countryLook(b('w42', 'house', 100)).wall.getHexString());
        const ids = Array.from({ length: 400 }, (_, i) => `w${1000 + i}`);
        const share = ids.filter((id) => red(countryLook(b(id, 'house', 100)).wall)).length / ids.length;
        expect(share).toBeGreaterThan(0.55);
        expect(share).toBeLessThan(0.85);
        for (const id of ids.slice(0, 50)) expect(red(countryLook(b(id, 'barn', 200)).wall)).toBe(true);
    });

    it('a flat-roofed box (a workshop, a shop) is clad, never falu red boards; a pitched barn stays red', () => {
        const flat = { roof: { shape: 'flat', height: 0 } };
        expect(countryKind(b('w7', 'industrial', 900, flat))).toBe('box');
        expect(countryKind(b('w8', 'barn', 400, flat))).toBe('box');
        expect(countryKind(b('w8', 'barn', 400))).toBe('barn');
        for (let i = 0; i < 60; i++) expect(red(countryLook(b(`w${2000 + i}`, 'industrial', 900, flat)).wall)).toBe(false);
    });

    it('a colour OSM gives wins', () => {
        expect(countryLook(b('w9', 'house', 100, { colour: '#00ff00' })).wall.getHexString()).toBe('00ff00');
    });
});
