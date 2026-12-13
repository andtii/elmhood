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

describe('the region\'s towns', () => {
    it('are found by name from anywhere, Älmhult not among them', async () => {
        const { townHits } = await import('./index.ts');
        const t = townHits();
        expect(t.map((h) => h.label)).toContain('Diö');
        expect(t.map((h) => h.label)).not.toContain('Älmhult');
        expect(search(t, 'dio')[0]).toMatchObject({ label: 'Diö', x: 4760, z: -9160 });
    });
    it('only the towns that are built: no jump to where there is no ground', async () => {
        const { townHits } = await import('./index.ts');
        const names = townHits().map((h) => h.label).sort();
        expect(names).toEqual(['Diö', 'Killeberg', 'Liatorp', 'Lönsboda', 'Osby']);
        // a town that isn't built (here: every one but Lönsboda) gives no jump
        const onlyLonsboda = (k: string) => k === 'lonsboda';
        expect(search(townHits(undefined, onlyLonsboda), 'osby')).toEqual([]);
        expect(townHits(undefined, onlyLonsboda).map((h) => h.label)).toEqual(['Lönsboda']);
    });
    it('a town\'s addresses say which town', async () => {
        const { addressHits } = await import('./index.ts');
        const h = addressHits({ addresses: [{ a: 'Storgatan 1', x: 1, z: 2, sx: 3, sz: 4, yaw: 0 }], streets: [{ s: 'Storgatan', x: 0, z: 0, yaw: 0, len: 9 }], places: [] }, 'Diö');
        expect(h.map((x) => x.detail)).toEqual(['address · Diö', 'street · Diö']);
        expect(search(h, 'storgatan 1')[0]).toMatchObject({ label: 'Storgatan 1', x: 3, z: 4 });
    });
});
