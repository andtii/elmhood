import { describe, it, expect } from 'vitest';
import { placeHit, search, slopeHits, type Hit } from './index.ts';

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
        expect(r[0].detail).toContain('numret finns inte');
    });
    it('finds shops by name and by what they are, in front of their door', () => {
        const salon = placeHit({ id: 'n1', name: 'Klippet', kind: 'hair', type: 'hairdresser', x: 0, z: 0, tile: '+0_+0', hours: 'off', door: { x: 10, z: 20, nx: 0, nz: 1 } });
        expect(search([...all, salon], 'klippet')[0].label).toBe('Klippet');
        expect(search([...all, salon], 'frisör').map((h) => h.label)).toEqual(['Klippet']);
        expect([salon.x, salon.z, salon.yaw]).toEqual([10, 23, 0]);      // looking north, at the door
        expect(search([...all, salon], 'klippet storgatan')).toEqual([]);
    });
    it('finds the sledding hill and the ski track by name and by what one does there', () => {
        const hits = [...all, ...slopeHits()];
        for (const q of ['paradisbacken', 'pulka', 'mtb', 'pulkabacke']) expect(search(hits, q)[0]?.label, q).toBe('Paradisbacken');
        for (const q of ['klöxhultsrundan', 'skidor', 'elljusspår', 'skidspår']) expect(search(hits, q)[0]?.label, q).toBe('Klöxhultsrundan');
    });
    it('finds what the map has marks for, by name and by what one does there', async () => {
        const { markHits } = await import('./index.ts'), { STATIC_POIS } = await import('../map/marks.ts');
        const hits = [...all, ...markHits(STATIC_POIS)];
        for (const [q, name] of [['bangolf', 'Bangolfen i Haganäs'], ['minigolf', 'Bangolfen i Haganäs'], ['bowling', 'OakValley bowling'], ['arkaden', 'Arkaden i Lokstallarna'], ['vattentornet', 'Vattentornet'], ['taxi', 'Taxi'], ['älgparken', 'Älgparken'], ['shuffleboard', 'Two Guys'], ['vattenskidor', 'Vattenskidor']] as const) expect(search(hits, q)[0]?.label, q).toBe(name);
        expect(search(hits, 'biljard').map((h) => h.label).sort()).toEqual(['Blackbird', 'Two Guys']);
        expect(search([...hits, hit('Stationsplan 1', 'address')], 'station')[0]?.label).toMatch(/station$/);
        expect(search(hits, 'badplats').at(-1)?.label).not.toBe('Bökhults badplats');
        expect(search(hits, 'badplats', 8, 'dio')[0]?.label).toBe('Diö badplats');
        for (const q of ['badplats', 'simma']) expect(search(hits, q).map((h) => h.label), q).toContain('Bökhults badplats');
        expect(search(hits, 'skateboard')[0]).toMatchObject({ detail: 'Skatepark', beside: true });
        expect(search(hits, 'bat bokhult')[0]?.label).toBe('Båten, Bökhult');
    });
    it('a shop in the town one is in comes before one of the same name in another', () => {
        const ica: Hit[] = [{ ...hit('Ica Nära Liatorp', 'place'), town: 'liatorp', also: 'mataffar liatorp' }, hit('Maxi ICA Stormarknad Älmhult', 'place'), hit('IKEA Communication AB', 'place')];
        expect(search(ica, 'ica').map((h) => h.label)).toEqual(['Maxi ICA Stormarknad Älmhult', 'Ica Nära Liatorp', 'IKEA Communication AB']);
        expect(search(ica, 'ica', 8, 'liatorp')[0]!.label).toBe('Ica Nära Liatorp');
    });
    it('one place from two lists is there once', () => {
        const b = { ...hit('Blackbird', 'place'), detail: 'Biljard', x: 3 };
        expect(search([hit('Blackbird', 'place'), b, { ...b, x: 900 }], 'blackbird')).toHaveLength(2);
    });
    it('one letter that thousands have is compared only among the hits shown', () => {
        let read = 0;
        const many: Hit[] = Array.from({ length: 5000 }, (_, i) => { const h = hit(`Stigen ${i}`, 'address'), label = h.label; return Object.defineProperty(h, 'label', { get: () => { read++; return label; } }); });
        const found = search(many, 's');
        expect(read).toBeLessThan(200);
        expect(found).toHaveLength(8);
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
        expect(names).toEqual(['Delary', 'Diö', 'Eneryda', 'Göteryd', 'Hallaryd', 'Häradsbäck', 'Liatorp', 'Pjätteryd', 'Virestad']);
        // a town that isn't built (here: every one but Liatorp) gives no jump
        const only = (k: string) => k === 'liatorp';
        expect(search(townHits(undefined, only), 'dio')).toEqual([]);
        expect(townHits(undefined, only).map((h) => h.label)).toEqual(['Liatorp']);
    });
    it('a town\'s addresses say which town', async () => {
        const { addressHits } = await import('./index.ts');
        const h = addressHits({ addresses: [{ a: 'Storgatan 1', x: 1, z: 2, sx: 3, sz: 4, yaw: 0 }], streets: [{ s: 'Storgatan', x: 0, z: 0, yaw: 0, len: 9 }], places: [] }, 'Diö');
        expect(h.map((x) => x.detail)).toEqual(['Adress · Diö', 'Gata · Diö']);
        expect(search(h, 'storgatan 1')[0]).toMatchObject({ label: 'Storgatan 1', x: 3, z: 4 });
    });
});

describe('every town\'s addresses, from anywhere', () => {
    const town = (label: string, t: string, kind: Hit['kind'] = 'address'): Hit => ({ ...hit(label, kind), town: t, also: t, detail: `${kind} · ${t}` });
    it('a list that fails stops no other, and is fetched anew the next time', async () => {
        const { loadIndex, searchList: list } = await import('./index.ts');
        let tries = 0;
        const bad = list('Liatorp', () => { tries++; return Promise.reject(new Error('offline')); });
        const good = list('Diö', () => Promise.resolve([town('Storgatan 1', 'dio')]));
        const seen: number[] = [];
        const warn = console.warn; console.warn = () => {};
        try {
            expect((await loadIndex((h) => seen.push(h.length), [bad, good])).map((h) => h.label)).toEqual(['Storgatan 1']);
            await loadIndex(() => {}, [bad, good]);
        } finally { console.warn = warn; }
        expect(seen).toContain(1);
        expect(tries).toBe(2);
    });
    it('what has come is searched at once: a slow list holds back none', async () => {
        const { loadIndex, searchList: list } = await import('./index.ts');
        let release = () => {};
        const slow = list('Diö', () => new Promise((r) => { release = () => r([town('Storgatan 1', 'dio')]); }));
        const fast = list('Älmhult', () => Promise.resolve(all));
        const got: Hit[][] = [];
        const done = loadIndex((h) => got.push(h), [slow, fast]);
        await new Promise((r) => setTimeout(r, 0));
        expect(got.length).toBe(1);
        expect(search(got[0], 'storgatan 3')[0].label).toBe('Storgatan 3');
        release();
        expect((await done).length).toBe(all.length + 1);
    });
    it('the town you are in comes first, and a link to another town\'s address finds that one', async () => {
        const { atText } = await import('./index.ts');
        const hits = [...all, town('Storgatan 3', 'dio')];
        expect(search(hits, 'storgatan 3', 8, '')[0].town).toBeUndefined();
        expect(search(hits, 'storgatan 3', 8, 'dio')[0].town).toBe('dio');
        const there = hits[hits.length - 1];
        expect(atText(there)).toBe('Storgatan 3 Diö');
        expect(search(hits, atText(there), 1)[0]).toBe(there);
        expect(atText(all[2])).toBe('Storgatan 3');
    });
    it('the link after a jump says where, and a ?pos= from before doesn\'t win over it', async () => {
        const { linkAfter } = await import('./index.ts');
        const u = new URL(linkAfter('https://elmhood.com/?probe=1&pos=0,-20&at=x', town('Eriksgatan 2', 'dio')));
        expect(u.searchParams.get('pos')).toBeNull();
        expect(u.searchParams.get('at')).toBe('Eriksgatan 2 Diö');
        expect(u.searchParams.get('probe')).toBe('1');
    });
    it('the lists are every built town\'s, besides Älmhult\'s', async () => {
        const { addressHits, townAt, searchLists } = await import('./index.ts');
        expect(searchLists.map((l) => l.name).filter((n) => !n.includes(':')).sort()).toEqual(['Delary', 'Diö', 'Eneryda', 'Göteryd', 'Hallaryd', 'Häradsbäck', 'Liatorp', 'Pjätteryd', 'Virestad', 'Älmhult']);
        const h = addressHits({ addresses: [{ a: 'Storgatan 1', x: 1, z: 2, sx: 3, sz: 4, yaw: 0 }], streets: [], places: [] }, 'Diö');
        expect(h[0]).toMatchObject({ town: 'dio', also: 'dio' });
        expect(townAt(0, 0)).toBe('');
        expect(townAt(4760, -9160)).toBe('dio');
    });
});
