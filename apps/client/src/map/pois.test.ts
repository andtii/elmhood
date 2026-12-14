import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import type { TownPlace } from '@elmhood/protocol';
import { rinkAt, type Rink } from '../skating/rink.ts';
import { EXTRA, gamePois, isMade, parkPois, rinkPois, layoutPois, MARK, placePois, sightOf, STATIONS, stationPois, type Poi } from './pois.ts';
import { GAME_SPOTS, TABLE_DOORS, gameSpots } from '../games/spots.ts';
import { BOARDS } from '../games/boards.ts';

// vitest runs in apps/client: the town is two folders up
const town = (f: string) => JSON.parse(readFileSync(`${process.cwd()}/../../town/${f}`, 'utf8'));
const places = (f: string) => (town(f) as { places: TownPlace[] }).places;
/** what we have made: a building with a building.tsx of its own, as the client's detailLoaders know it */
const hand = (tile: string, b: string) => existsSync(`${process.cwd()}/../../town/tiles/${tile}/buildings/${b}/building.tsx`);

describe('every game on the map', () => {
    const games = gamePois(GAME_SPOTS);
    it('a mark for every game\'s place, with a word for what it is', () => {
        expect(games.length).toBe(GAME_SPOTS.length);
        for (const g of games) expect(g.what, g.id).not.toBe('Spel');
        // every board but bangolf's (its course's door stands for it) has its own mark
        for (const b of BOARDS) if (b.kind !== 'minigolf') expect(games.some((g) => g.id === `game:${b.id}`) || TABLE_DOORS.some((d) => d.boards.includes(b.id)), b.id).toBe(true);
        expect(games.some((g) => g.what === 'Bangolf')).toBe(true);
        expect(games.some((g) => g.what === 'Arkad')).toBe(true);
        expect(new Set(games.map((g) => g.id)).size).toBe(games.length);
    });
    it('a pub\'s tables: one lands on the street before its door, facing it, not beside a table', () => {
        const pub = gamePois(gameSpots([{ id: 'blackbird-pool', kind: 'pool', name: 'Biljard', x: 257.35, z: -310.76, table: { x: 257.35, y: 140, z: -310.76, yaw: 0, length: 2.5, width: 1.4 } }]))
            .find((p) => p.id === 'game:pub-blackbird')!;
        expect(pub.land).toEqual({ x: 266.31, z: -312.44, yaw: 1.202 });
        expect(pub.what).toBe('Biljard');
    });
    it('a board is a sign: one lands beside it, facing it; a door one lands before, facing in', () => {
        for (const g of games) expect(!!g.land.beside, g.id).toBe(BOARDS.some((b) => `game:${b.id}` === g.id));
    });
});

describe('the sights', () => {
    const alm = placePois(places('places.gen.json'), hand);
    const names = alm.map((p) => p.name);
    it('the town hall, the library, the schools, halls, IKEA\'s we have made: from the places, at their doors', () => {
        for (const n of ['Kommunhus', 'Älmhults Bibliotek', 'IKEA Museum', 'IKEA Älmhult', 'Haganässkolan', 'Haganäs Badet', 'Kulturhuset Blohmé', 'Räddningstjänsten i Älmhult'])
            expect(names, n).toContain(n);
        expect(alm.find((p) => p.name === 'Kommunhus')!.what).toBe('Kommunhus');
        // one lands 2.2 m out from the door, facing it
        const k = alm.find((p) => p.name === 'Kommunhus')!;
        expect(Math.hypot(k.land.x - k.x, k.land.z - k.z)).toBeCloseTo(2.2, 1);
        expect(-Math.sin(k.land.yaw) * (k.x - k.land.x) - Math.cos(k.land.yaw) * (k.z - k.land.z)).toBeGreaterThan(2);
    });
    it('only what we have made: a sight has a mark exactly when its building has a building.tsx', () => {
        for (const p of places('places.gen.json')) if (sightOf(p)) expect(names.includes(p.name), p.name).toBe(isMade(p, hand));
        // a place without a building of its own is never made
        expect(isMade({ tile: '+0_+0', b: undefined }, () => true)).toBe(false);
    });
    it('a mark comes and goes with its building.tsx, by itself: nothing to list', () => {
        const all = places('places.gen.json'), sight = all.find((p) => sightOf(p) && p.b)!;
        expect(placePois(all, () => false)).toEqual([]);
        const only = (tile: string, b: string) => tile === sight.tile && b === sight.b;
        expect(placePois(all, only).map((p) => p.name)).toContain(sight.name);
    });
    it('shops, offices, hairdressers and preschools stay the map\'s dots', () => {
        for (const p of places('places.gen.json')) {
            if (['shop', 'office', 'hair', 'service', 'restaurant', 'grocery', 'fuel', 'fastfood', 'cafe', 'bank', 'pharmacy', 'preschool'].includes(p.kind) && !p.name.startsWith('IKEA'))
                expect(sightOf(p), p.name).toBeNull();
        }
    });
    it('the other towns\' too: Diö\'s ishall', () => {
        expect(placePois(places('areas/dio/places.gen.json'), hand).map((p) => [p.name, p.what])).toContainEqual(['Diö ishall', 'Ishall']);
    });
    it('the line\'s stations in the built towns where trains stop: Diö, Killeberg, Osby (not Liatorp: they pass it)', () => {
        const towns = town('region.json').towns as { name: string; minX: number; maxX: number; minZ: number; maxZ: number }[];
        const built = (x: number, z: number) => towns.some((t) => x >= t.minX && x <= t.maxX && z >= t.minZ && z <= t.maxZ);
        const st = stationPois(town('line.gen.json').stops, built).map((p) => p.name);
        expect(st.toSorted()).toEqual(['Diö station', 'Killeberg station', 'Osby station']);
        // the marks the map draws without fetching the line are these
        for (const p of stationPois(town('line.gen.json').stops, built)) {
            const q = STATIONS.find((s) => s.id === p.id)!;
            expect(Math.hypot(q.x - p.x, q.z - p.z), p.id).toBeLessThan(1);
        }
        expect(STATIONS.length).toBe(st.length);
    });
    it('the hand-written ones are where their towns have them', async () => {
        const { halls } = await import('../../../../town/tiles/+0_+0/halls.ts');
        const hall = halls(town('tiles/+0_+0/tile.gen.json')).find((h: { id: string }) => h.id === 'vanthallen')!;
        const door = hall.doors[0]!.centre as [number, number, number];
        const s = EXTRA.find((p) => p.id === 'extra:alm-station')!;
        expect(Math.hypot(door[0] - s.x, door[2] - s.z), `the waiting hall's door is at ${door[0].toFixed(2)}, ${door[2].toFixed(2)}`).toBeLessThan(1);
        const b = (town('buses.json').stops as { name: string; code: string; x: number; z: number }[]).find((q) => q.name === 'Älmhult station' && q.code === 'B')!;
        const t = EXTRA.find((p) => p.id === 'extra:bussterminal')!;
        expect(Math.hypot(b.x - t.x, b.z - t.z)).toBeLessThan(1);
    });
});

describe('drawing them', () => {
    const poi = (id: string, x: number, prio: 1 | 2 | 3): Poi => ({ id, group: 'plats', icon: '•', name: `${id} name`, what: '', x, z: 0, land: { x, z: 0, yaw: 0 }, prio, bg: '', ink: '' });
    const flat = (x: number, z: number): [number, number] => [x, z + 100];
    const width = (t: string) => t.length * 6;
    it('none on top of another: the more important wins, and a name only where it fits', () => {
        const got = layoutPois([poi('a', 100, 1), poi('b', 105, 3), poi('c', 200, 2)], flat, 400, 300, 1, width, { namesFrom: 0.5 });
        expect(got.map((p) => p.poi.id)).toEqual(['b', 'c']);
        for (const p of got) for (const q of got) if (p !== q) expect(Math.abs(p.sx - q.sx) >= MARK || Math.abs(p.sy - q.sy) >= MARK).toBe(true);
        expect(got.every((p) => p.label)).toBe(true);
    });
    it('far out only the most important, without names; a selected one always', () => {
        const pois = [poi('a', 100, 1), poi('b', 200, 3), poi('c', 300, 2)];
        expect(layoutPois(pois, flat, 400, 300, 0.02, width, { namesFrom: 0.5 }).map((p) => [p.poi.id, p.label])).toEqual([['b', false]]);
        expect(layoutPois(pois, flat, 400, 300, 0.02, width, { namesFrom: 0.5, selected: 'a' }).map((p) => [p.poi.id, p.label])).toEqual([['a', true], ['b', false]]);
    });
    it('a town\'s name: a mark may cover it (a station by its town), its name may not; what is drawn already nothing covers', () => {
        const name: [number, number, number, number] = [80, 85, 120, 99];
        expect(layoutPois([poi('a', 100, 3)], flat, 400, 300, 1, width, { namesFrom: 0.5, soft: [name] }).map((p) => [p.poi.id, p.label])).toEqual([['a', false]]);
        expect(layoutPois([poi('a', 100, 3)], flat, 400, 300, 1, width, { namesFrom: 0.5, taken: [name] })).toEqual([]);
    });
    it('a name cut by the screen\'s edge is left out, its mark not', () => {
        expect(layoutPois([poi('a', 5, 3)], flat, 400, 300, 1, width, { namesFrom: 0.5 }).map((p) => [p.poi.id, p.label])).toEqual([['a', false]]);
    });
    it('marks off the screen are left out', () => {
        expect(layoutPois([poi('a', 900, 3)], flat, 400, 300, 1, width, { namesFrom: 0.5 })).toEqual([]);
    });
});

describe('the rinks', () => {
    const rinks = (town('tiles/-6_-1/rinks.json') as { rinks: Rink[] }).rinks;
    it('every rink a mark at its gate; one lands outside the boards, facing the ice', () => {
        const got = rinkPois(rinks);
        expect(got.map((p) => p.name)).toEqual(rinks.map((r) => r.name));
        for (const [i, p] of got.entries()) {
            const r = rinks[i];
            // the mark on the long side's middle, the landing 2 m beyond it, off the ice
            expect(Math.hypot(p.x - r.x, p.z - r.z)).toBeCloseTo(r.wid / 2, 3);
            expect(Math.hypot(p.land.x - r.x, p.land.z - r.z)).toBeCloseTo(r.wid / 2 + 2, 3);
            expect(rinkAt(p.land.x, p.land.z, rinks, 0.5)).toBeNull();
            // facing the middle
            expect(-Math.sin(p.land.yaw) * (r.x - p.land.x) - Math.cos(p.land.yaw) * (r.z - p.land.z)).toBeCloseTo(r.wid / 2 + 2, 3);
        }
    });
});

describe('the skateparks', () => {
    it('a mark at the rack, landing beside it as at a board', () => {
        const park = { id: 'p', name: 'Skateparken', slab: [], quarters: [], funboxes: [], kickers: [], rails: [], lamps: [], rack: { x: 10, z: -20, yaw: 0.5 } };
        const [p] = parkPois([park]);
        expect(p).toMatchObject({ id: 'skate:p', group: 'spel', name: 'Skateparken', what: 'Skatepark', x: 10, z: -20 });
        expect(p.land).toEqual({ x: 10, z: -20, yaw: 0.5, beside: true });
    });
});
