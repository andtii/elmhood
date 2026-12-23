import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { Hall } from '../hall/types.ts';
import type { GenTile } from '@elmhood/town-kit';
import type { TownPlace } from '@elmhood/protocol';
import { rinkAt, type Rink } from '../skating/rink.ts';
import { EXTRA, gamePois, hillPois, isMade, parkPois, rinkPois, layoutPois, MARK, placePois, poolPois, sightOf, STATIONS, stationPois, withRooms, type Poi } from './pois.ts';
import { GAME_SPOTS, TABLE_DOORS, gameSpots } from '../games/spots.ts';
import { BOARDS } from '../games/boards.ts';
import { onHill, SLED_HILLS } from '../sledding/sled.ts';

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
    it('both disc golf courses stay labelled and selectable at phone and desktop zoom', () => {
        for (const scale of [0.6, 0.8, 3]) for (const selected of [undefined, 'game:discgolf9', 'game:discgolf18']) {
            const marks = layoutPois(games, (x, z) => [200 + (x - 540) * scale, 150 + (z - 680) * scale],
                400, 300, scale, (s) => s.length * 6, { namesFrom: 0.12, selected });
            const nine = marks.find((m) => m.poi.id === 'game:discgolf9')!;
            const full = marks.find((m) => m.poi.id === 'game:discgolf18')!;
            expect(nine.sy - full.sy).toBeGreaterThanOrEqual(MARK);
            expect(nine.labelBox![1]).toBeGreaterThan(nine.sy);
            expect(full.labelBox![3]).toBeLessThan(full.sy);
            for (const m of [nine, full]) expect(m.poi.land).toMatchObject({ x: m.poi.x, z: m.poi.z });
        }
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

describe('the places on the map: only those with a room one can go into', () => {
    // the rooms as the map finds them: each tile's halls.ts on its tile.gen.json (pois.ts withRooms)
    const tiles = readdirSync(`${process.cwd()}/../../town/tiles`).filter((id) => existsSync(`${process.cwd()}/../../town/tiles/${id}/halls.ts`));
    const roomsP = Promise.all(tiles.map(async (id) => {
        const t = town(`tiles/${id}/tile.gen.json`) as GenTile;
        const m = (await import(`../../../../town/tiles/${id}/halls.ts`)) as { halls(t: GenTile): Hall[] };
        return [...withRooms(t.buildings, m.halls(t).filter((h) => h.mark !== false && !h.pool).map((h) => h.floor))];
    })).then((l) => new Set(l.flat()));
    const marks = async (f: string) => { const rooms = await roomsP; return placePois(places(f), hand, (p) => !!p.b && rooms.has(p.b)); };

    it('kommunhuset (Idéverkstan, Historiken) and Diö\'s ishall have marks; at their doors', async () => {
        const alm = await marks('places.gen.json');
        expect(alm.map((p) => p.name)).toContain('Kommunhus');
        const k = alm.find((p) => p.name === 'Kommunhus')!;
        expect(k.what).toBe('Kommunhus');
        // one lands 2.2 m out from the door, facing it
        expect(Math.hypot(k.land.x - k.x, k.land.z - k.z)).toBeCloseTo(2.2, 1);
        expect(-Math.sin(k.land.yaw) * (k.x - k.land.x) - Math.cos(k.land.yaw) * (k.z - k.land.z)).toBeGreaterThan(2);
        expect((await marks('areas/dio/places.gen.json')).map((p) => [p.name, p.what])).toContainEqual(['Diö ishall', 'Ishall']);
    });
    it('churches, schools, hotels, the library, sports halls, the clinic and IKEA have none, made or not', async () => {
        const names = (await marks('places.gen.json')).map((p) => p.name);
        for (const n of ['Älmhults Bibliotek', 'IKEA Museum', 'IKEA Älmhult', 'Haganässkolan', 'Kulturhuset Blohmé', 'Räddningstjänsten i Älmhult', 'Älmhults kyrka'])
            expect(names, n).not.toContain(n);
        for (const f of ['places.gen.json', 'areas/dio/places.gen.json', 'areas/liatorp/places.gen.json'])
            for (const p of await marks(f)) expect(['Kyrka', 'Skola', 'Hotell', 'Vandrarhem', 'Bibliotek', 'Sporthall', 'Vårdcentral', 'Varuhus'], `${f} ${p.name}`).not.toContain(p.what);
    });
    it('a hall with a pool has a mark of its own, at its door, facing in', () => {
        const pool = { x: 0, z: 0, yaw: 0, len: 25, wid: 12.5, y: 0, depth: [1.3, 3] as [number, number], lanes: 5 }, hall: Hall = { id: 'bad', name: 'Badet', floor: [], floorY: 0, ceilingY: 5, boards: [], doors: [], out: { x: 10, z: 4, yaw: Math.PI / 2 } };
        expect(poolPois([hall])).toEqual([]);
        const [p] = poolPois([{ ...hall, pool }]);
        expect([p!.name, p!.what, p!.land]).toEqual(['Badet', 'Simhall', hall.out]);
        expect([p!.x, p!.z]).toEqual([expect.closeTo(8), expect.closeTo(4)]);
    });
    it('a place comes on the map by itself once its building has a hall: nothing to list', () => {
        const all = places('places.gen.json'), sight = all.find((p) => sightOf(p) && p.b && hand(p.tile, p.b) && p.kind === 'church')!;
        expect(placePois(all, hand, () => false).map((p) => p.name)).not.toContain(sight.name);
        expect(placePois(all, hand, (p) => p.b === sight.b).map((p) => p.name)).toContain(sight.name);
        // a building with a hall in it has a room; one beside it hasn't
        const sq: [number, number][] = [[0, 0], [10, 0], [10, 10], [0, 10]];
        expect([...withRooms([{ id: 'a', footprint: sq }, { id: 'b', footprint: sq.map(([x, z]) => [x + 20, z] as [number, number]) }], [[[2, 2], [8, 2], [8, 8], [2, 8]]])]).toEqual(['a']);
        // a place without a building of its own is never made
        expect(isMade({ tile: '+0_+0', b: undefined }, () => true)).toBe(false);
    });
    it('shops, offices, hairdressers and preschools stay the map\'s dots', () => {
        for (const p of places('places.gen.json')) {
            if (['shop', 'office', 'hair', 'service', 'restaurant', 'grocery', 'fuel', 'fastfood', 'cafe', 'bank', 'pharmacy', 'preschool'].includes(p.kind) && !p.name.startsWith('IKEA'))
                expect(sightOf(p), p.name).toBeNull();
        }
    });
    it('the line\'s stations in the built towns where trains stop: Diö (not Liatorp: they pass it)', () => {
        const towns = town('region.json').towns as { name: string; minX: number; maxX: number; minZ: number; maxZ: number }[];
        const built = (x: number, z: number) => towns.some((t) => x >= t.minX && x <= t.maxX && z >= t.minZ && z <= t.maxZ);
        const st = stationPois(town('line.gen.json').stops, built).map((p) => p.name);
        expect(st.toSorted()).toEqual(['Diö station']);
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
        expect(got.every((p) => !!p.labelBox)).toBe(true);
    });
    it('far out only the most important, without names; a selected one always', () => {
        const pois = [poi('a', 100, 1), poi('b', 200, 3), poi('c', 300, 2)];
        expect(layoutPois(pois, flat, 400, 300, 0.02, width, { namesFrom: 0.5 }).map((p) => [p.poi.id, !!p.labelBox])).toEqual([['b', false]]);
        expect(layoutPois(pois, flat, 400, 300, 0.02, width, { namesFrom: 0.5, selected: 'a' }).map((p) => [p.poi.id, !!p.labelBox])).toEqual([['a', true], ['b', false]]);
    });
    it('a town\'s name: a mark may cover it (a station by its town), its name may not; what is drawn already nothing covers', () => {
        const name: [number, number, number, number] = [80, 85, 120, 99];
        expect(layoutPois([poi('a', 100, 3)], flat, 400, 300, 1, width, { namesFrom: 0.5, soft: [name] }).map((p) => [p.poi.id, !!p.labelBox])).toEqual([['a', false]]);
        expect(layoutPois([poi('a', 100, 3)], flat, 400, 300, 1, width, { namesFrom: 0.5, taken: [name] })).toEqual([]);
    });
    it('a name cut by the screen\'s edge is left out, its mark not', () => {
        expect(layoutPois([poi('a', 5, 3)], flat, 400, 300, 1, width, { namesFrom: 0.5 }).map((p) => [p.poi.id, !!p.labelBox])).toEqual([['a', false]]);
    });
    it('marks off the screen are left out', () => {
        expect(layoutPois([poi('a', 900, 3)], flat, 400, 300, 1, width, { namesFrom: 0.5 })).toEqual([]);
    });
});

describe('the sledding hills', () => {
    it('Paradisbacken has a mark, Pulka in snow and MTB otherwise; one lands at its foot, facing the top', () => {
        const [p] = hillPois(SLED_HILLS, true), [q] = hillPois(SLED_HILLS, false);
        expect([p.name, p.group, p.what, q.what]).toEqual(['Paradisbacken', 'spel', 'Pulka', 'MTB']);
        expect(q.id).toBe(p.id);
        expect(onHill(p.land.x, p.land.z)?.name).toBe('Paradisbacken');
        const d = Math.hypot(p.x - p.land.x, p.z - p.land.z);
        expect(d).toBeGreaterThan(100);
        expect((-Math.sin(p.land.yaw) * (p.x - p.land.x) - Math.cos(p.land.yaw) * (p.z - p.land.z)) / d).toBeGreaterThan(0.99);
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
