import { expect, it } from 'vitest';
import { playPlaces } from './places.ts';

it('lists every place to play without a lobby once, by the season, with words and a landing', () => {
    for (const snow of [false, true]) {
        const list = playPlaces(snow), names = list.map((p) => p.poi.name);
        expect(names).toEqual(['Arkaden i Lokstallarna', 'Klöxhultsrundan: skidor & löpning', 'Paradisbacken', 'Paradisfjället', 'Kantarellen', 'Fabriken i Diö', 'Utegymmet', 'Vattentornet', 'Skateparken']);
        expect(new Set(list.map((p) => p.poi.id)).size).toBe(list.length);
        for (const p of list) expect(p.about.length > 5 && Number.isFinite(p.poi.land.x + p.poi.land.z + p.poi.land.yaw), p.poi.name).toBe(true);
        expect(list[2]!.about.startsWith('Pulka')).toBe(snow);
    }
});
