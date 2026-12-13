import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { townOf, whereAt, type Named } from './where.ts';
import type { GameSpot } from '../games/spots.ts';

const streets: Named[] = [{ x: 0, z: 0, name: 'Storgatan' }, { x: 200, z: 0, name: 'Järnvägsgatan' }];
const places: Named[] = [{ x: 5, z: 5, name: 'Konditoriet' }];
const games = [{ id: 'g', kind: 'arcade', name: 'Arkaden', icon: '🕹️', bg: '', ink: '', x: 100, z: 100, yaw: 0 }] as GameSpot[];
// vitest runs in apps/client: the town is two folders up
const town = (f: string) => JSON.parse(readFileSync(`${process.cwd()}/../../town/${f}`, 'utf8'));

describe('where am I', () => {
    it('says the game first, then the street and the place by it', () => {
        expect(whereAt(105, 98, streets, places, games)).toBe('Vid Arkaden');
        expect(whereAt(3, 3, streets, places, games)).toBe('Storgatan · vid Konditoriet');
        expect(whereAt(40, 0, streets, places, games)).toBe('Storgatan');
        expect(whereAt(190, 10, streets, places, games)).toBe('Järnvägsgatan');
    });
    it('says the nearest street a way off, and nothing between the towns', () => {
        expect(whereAt(100, -150, streets, places, games)).toBe('Nära Storgatan');
        expect(whereAt(3000, 3000, streets, places, games)).toBe('');
    });
    it('in Diö, Liatorp and Killeberg: their own streets, along their whole length', () => {
        for (const key of ['dio', 'liatorp', 'killeberg']) {
            const a = town(`areas/${key}/addresses.gen.json`), t = townOf(a, town(`areas/${key}/places.gen.json`).places);
            const first = a.addresses.find((q: { street?: string }) => q.street);
            expect(whereAt(first.x + 1, first.z, t.streets, t.places, []), key).toContain(first.street);
            // a long street without an address near its end: still its name
            const st = a.streets.toSorted((p: { len: number }, q: { len: number }) => q.len - p.len)[0];
            const ex = st.x + Math.sin(st.yaw) * st.len * 0.45, ez = st.z + Math.cos(st.yaw) * st.len * 0.45;
            expect(whereAt(ex, ez, t.streets, [], []), `${key}: ${st.s}`).toBe(st.s);
        }
    });
});
