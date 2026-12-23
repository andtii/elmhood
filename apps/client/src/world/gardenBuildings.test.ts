import { describe, expect, it } from 'vitest';
import { FacadeStyle, applyLooks, besideId, facadeStyle, frontOf, gardenBuildings, type GenBuilding, type GenTile, type HouseLooks, type SeenBuilding, type XZ } from '@elmhood/town-kit';
import { asLoaded } from './asLoaded.ts';
import { siteOf } from './site.ts';

/** A house 10 m wide and 8 deep, its front to the south, on ground that falls 1 m in 10 to the east. */
const house: GenBuilding = {
    id: 'w1', kind: 'house', footprint: [[100, 100], [110, 100], [110, 108], [100, 108]], base: 10.05, ground: 9, height: 3, levels: 1, roof: { shape: 'gabled', height: 2, ridge: 0 },
    heightSource: 'laser', rect: 1, obb: { cx: 105, cz: 104, angle: 0, len: 10, wid: 8 }, area: 80,
};
const n = 26, terrain = { step: 10, n, origin: [0, 0] as XZ, heights: Array.from({ length: n * n }, (_, k) => 20 - (k % n)) };
const garage: SeenBuilding = { is: 'garage', along: [12, 15.5], out: [-1, -7], h: 2.5, wall: '#111111', roof: '#222222' };
const line = (...buildings: SeenBuilding[]): HouseLooks => ({ w1: { wall: '#eeeeee', front: 180, garden: { buildings } } });
const put = (looks: HouseLooks, b = house) => gardenBuildings([b], looks, terrain);

describe('garages, carports and sheds that are on no map', () => {
    it('stand where they were seen, on the ground there', () => {
        const { list, looks } = put(line(garage)), g = list[1]!;
        expect(g.id).toBe(besideId('w1', 0));
        // (the street is to the south: from it, right is east)
        const f = frontOf(house, 0, 1), as = g.footprint.map(f.a), os = g.footprint.map(f.o);
        expect([Math.min(...as), Math.max(...as), Math.min(...os), Math.max(...os)].map((v) => Math.round(v * 100) / 100)).toEqual([12, 15.5, -7, -1]);
        expect(g.footprint.every(([x]) => x >= 112 && x <= 115.5)).toBe(true);
        expect(g.base).toBeCloseTo(20 - 11.2 + 0.05, 2);
        expect(g.ground).toBeCloseTo(20 - 11.55, 2);
        // (its eaves so high over the ground before it, half a pace lower than its floor there)
        expect(g.base + g.height).toBeCloseTo(20 - 11.375 + 2.5, 1);
        expect([g.area, g.roof.shape]).toEqual([21, 'flat']);
        expect(looks![g.id]).toMatchObject({ plain: 'garage', front: 180, wall: '#111111' });
    });
    it('turn with the house, and their doors where they were seen', () => {
        for (const front of [0, 90, 180, 270]) {
            const { list } = gardenBuildings([house], { w1: { front, garden: { buildings: [garage] } } }, terrain), t = (front * Math.PI) / 180, f = frontOf(house, Math.round(Math.sin(t)), Math.round(-Math.cos(t)));
            expect(Math.min(...list[1]!.footprint.map(f.a))).toBeCloseTo(12, 2);
            expect(Math.max(...list[1]!.footprint.map(f.o))).toBeCloseTo(-1, 2);
        }
        const faces = (w: SeenBuilding['faces']) => put(line({ ...garage, faces: w })).looks![besideId('w1', 0)]!.front;
        // looked at from the street in the south, left is west
        expect([faces('front'), faces('left'), faces('back'), faces('right')]).toEqual([180, 270, 0, 90]);
        expect(put(line({ ...garage, roofShape: 'gabled', ridge: 'out' })).looks![besideId('w1', 0)]!.ridge! % 180).toBe(0);
        expect(put(line({ ...garage, roofShape: 'gabled', ridge: 'along' })).looks![besideId('w1', 0)]!.ridge! % 180).toBe(90);
    });
    it('are what they were said to be, however small', () => {
        const { list, looks } = put(line({ ...garage, along: [12, 15], out: [0, -5] }, { ...garage, is: 'carport', along: [-4, -1] }, { ...garage, is: 'shed', along: [18, 24], out: [0, -6] }));
        const done = applyLooks(list, looks, terrain);
        expect(done.slice(1).map((b) => b.kind)).toEqual(['garage', 'carport', 'shed']);
        expect(facadeStyle(done[1]!)).toBe(FacadeStyle.Garage);
    });
    it('are among the tile\'s buildings as any other: nothing stands in them', () => {
        const t: GenTile = { id: '+0_-1', tx: 0, ty: -1, bounds: { minX: 0, maxX: 250, minZ: 0, maxZ: 250 }, terrain: [terrain], areas: [], roads: [], rails: [], buildings: [house], trees: [[113, 105, 1, 'g'], [113, 90, 1, 'g']], props: [] };
        const known = { hand: () => false, taken: new Set<string>(), middle: () => 0, village: false }, done = asLoaded(t, '', { ...known, looks: line(garage) });
        expect(done.buildings.map((b) => b.id)).toEqual(['w1', 'w1+1']);
        expect(done.buildings[1]).toMatchObject({ kind: 'garage', colour: '#111111' });
        expect(siteOf(done).inHouse(113, 105)).toBe(true);
        expect(done.trees).toHaveLength(1);
        expect(asLoaded(t, '', known).buildings).toHaveLength(1);
    });
    it('cost a tile without any nothing', () => {
        const list = [house], looks: HouseLooks = { w1: { front: 180, garden: {} } }, r = gardenBuildings(list, looks, terrain);
        expect(r.list).toBe(list);
        expect(r.looks).toBe(looks);
    });
});
