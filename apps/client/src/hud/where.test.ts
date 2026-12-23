import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { platformAt, townOf, whereAt, type Named, type Platform } from './where.ts';

const streets: Named[] = [{ x: 0, z: 0, name: 'Storgatan' }, { x: 200, z: 0, name: 'Järnvägsgatan' }];
const places: Named[] = [{ x: 5, z: 5, name: 'Konditoriet' }];
const games = [{ id: 'g', kind: 'arcade', name: 'Arkaden', icon: '🕹️', bg: '', ink: '', x: 100, z: 100, yaw: 0 }];
// vitest runs in apps/client: the town is two folders up
const town = (f: string) => JSON.parse(readFileSync(`${process.cwd()}/../../town/${f}`, 'utf8'));

describe('where am I', () => {
    it('says the game first, then the street and the place by it', () => {
        expect(whereAt(105, 98, streets, places, games)).toBe('Vid Arkaden');
        expect(whereAt(3, 3, streets, places, games)).toBe('Storgatan · vid Konditoriet');
        expect(whereAt(40, 0, streets, places, games)).toBe('Storgatan');
        expect(whereAt(190, 10, streets, places, games)).toBe('Järnvägsgatan');
    });
    it('says the game\'s own places by name: the tower, a bathing place, the skatepark', () => {
        const by = (x: number, z: number) => whereAt(x, z, streets, places);
        expect(by(702, 118)).toBe('Vid Vattentornet');
        expect(by(-425, -1985)).toBe('Vid Bökhults badplats');
        expect(by(483, -770)).toBe('Vid Skateparken');
        expect(by(853, -1112)).toBe('Vid Älgparken');
    });
    it('says the nearest street a way off, and nothing between the towns', () => {
        expect(whereAt(100, -150, streets, places, games)).toBe('Nära Storgatan');
        expect(whereAt(3000, 3000, streets, places, games)).toBe('');
    });
    it('in Diö and Liatorp: their own streets, along their whole length', () => {
        for (const key of ['dio', 'liatorp']) {
            const a = town(`areas/${key}/addresses.gen.json`), t = townOf(a, town(`areas/${key}/places.gen.json`).places);
            const first = a.addresses.find((q: { street?: string }) => q.street);
            expect(whereAt(first.x + 1, first.z, t.streets, t.places, []), key).toContain(first.street);
            // a long street without an address near its end: still its name
            const st = a.streets.toSorted((p: { len: number }, q: { len: number }) => q.len - p.len)[0];
            const ex = st.x + Math.sin(st.yaw) * st.len * 0.45, ez = st.z + Math.cos(st.yaw) * st.len * 0.45;
            expect(whereAt(ex, ez, t.streets, [], []), `${key}: ${st.s}`).toBe(st.s);
        }
    });
    it("on a platform: its station, not the street behind it", () => {
        const line = town('line.gen.json').stops as Platform[], own = town('rail.gen.json').stops as Platform[];
        const dio = town('areas/dio/addresses.gen.json'), t = townOf(dio, []);
        // where a train puts a rider off in Diö, and where one gets on in Älmhult
        expect(platformAt(4891.8, -9132.8, line)).toBe('Diö');
        expect(whereAt(4891.8, -9132.8, t.streets, [], [], line)).toBe('Diö station');
        expect(whereAt(-4, 42, streets, [], [], own)).toBe('Älmhult station');
        // a street in Diö, off the platforms
        const st = dio.streets.find((s: { x: number; z: number }) => Math.hypot(s.x - 4891.8, s.z + 9132.8) > 250);
        expect(platformAt(st.x, st.z, line)).toBe('');
        expect(whereAt(st.x, st.z, t.streets, [], [], line)).toBe(st.s);
    });
});
