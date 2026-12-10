import { describe, it, expect } from 'vitest';
import { placeHit, search, type Hit } from './index.ts';

const hit = (label: string, kind: Hit['kind']): Hit => ({ label, kind, detail: kind, x: 0, z: 0, yaw: 0, key: label.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') });
const all = [hit('Källargatan 16', 'address'), hit('Källargatan', 'street'), hit('Storgatan 3', 'address'), hit('Storgatan', 'street'), hit('Älmhults station', 'place')];

describe('search', () => {
    it('matches without diacritics and partial words', () => {
        expect(search(all, 'kallarg 16').map((h) => h.label)).toEqual(['Källargatan 16']);
    });
    it('ranks addresses before streets for the same prefix', () => {
        expect(search(all, 'storgatan').map((h) => h.label)).toEqual(['Storgatan', 'Storgatan 3']);
    });
    it('falls back to the street when the number is not mapped', () => {
        const r = search(all, 'Storgatan 99');
        expect(r[0].label).toBe('Storgatan');
        expect(r[0].detail).toContain('not mapped');
    });
    it('finds shops by name and by what they are, in front of their door', () => {
        const salon = placeHit({ id: 'n1', name: 'Klippet', kind: 'hair', type: 'hairdresser', x: 0, z: 0, tile: '+0_+0', hours: 'off', door: { x: 10, z: 20, nx: 0, nz: 1 } });
        expect(search([...all, salon], 'klippet')[0].label).toBe('Klippet');
        expect(search([...all, salon], 'frisör').map((h) => h.label)).toEqual(['Klippet']);
        expect([salon.x, salon.z, salon.yaw]).toEqual([10, 23, 0]);      // looking north, at the door
        expect(search([...all, salon], 'klippet storgatan')).toEqual([]);
    });
    it('finds places', () => {
        expect(search(all, 'station')[0].label).toBe('Älmhults station');
    });
});
