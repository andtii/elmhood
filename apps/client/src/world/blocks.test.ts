// The generated flats, industry, schools and shops (town-kit's block-details.ts): what is on them
// stays by the building, over its ground, and is the same for everyone.
import { describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MeshBuilder, addBuilding, buildingFacade, isHouse, patios, refineBuildings, spreadOpenings, stairDoors, type GenBuilding, type GenTile } from '@elmhood/town-kit';

vi.setConfig({ testTimeout: 30_000 }); // every building in town
const TILES = resolve(process.cwd(), '../../town/tiles');
const tiles = readdirSync(TILES).map((id) => JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile);
const blocks = tiles.flatMap((t) => refineBuildings(t.buildings)).filter((b) => !isHouse(b) && b.area > 60 && b.kind !== 'roof' && b.kind !== 'carport');
const draw = (b: GenBuilding, details: boolean, taken?: () => boolean) => {
    const m = new MeshBuilder(), solid = new MeshBuilder();
    addBuilding(m, b, details ? { taken, details: { solid, site: { taken } } } : {});
    return { m, solid };
};
/** a row of flats: 40 x 11 m, three storeys */
const flats: GenBuilding = {
    id: 'w7', kind: 'apartments', footprint: [[0, 0], [40, 0], [40, 11], [0, 11]], base: 10, ground: 9.5, height: 9, levels: 3,
    roof: { shape: 'flat', height: 0 }, heightSource: 'default', rect: 1, obb: { cx: 20, cz: 5.5, angle: 0, len: 40, wid: 11 }, area: 440,
};

describe('blocks', () => {
    it('are the same every time and cost little', () => {
        let most = 0, all = 0;
        for (const b of blocks) {
            const n = draw(b, true).m.triangles;
            most = Math.max(most, n); all += n;
        }
        for (const b of blocks.slice(0, 60)) expect(draw(b, true).m.pos).toEqual(draw(b, true).m.pos);
        console.log(`${blocks.length} blocks, ${(all / blocks.length).toFixed(0)} triangles on average, ${most} at most`);
        expect(all / blocks.length).toBeLessThan(600);
        expect(most).toBeLessThan(6000);
    });
    it('nothing on them is farther than 3 m out, above the roof by more than 4 m, or not a number', () => {
        const bad: string[] = [];
        for (const b of blocks) {
            const xs = b.footprint.map((p) => p[0]), zs = b.footprint.map((p) => p[1]), top = b.base + b.height + b.roof.height + 4;
            const x0 = Math.min(...xs) - 4, x1 = Math.max(...xs) + 4, z0 = Math.min(...zs) - 4, z1 = Math.max(...zs) + 4, { pos } = draw(b, true).m;
            for (let i = 0; i < pos.length; i += 3) if (!(pos[i] > x0 && pos[i] < x1 && pos[i + 1] < top && pos[i + 2] > z0 && pos[i + 2] < z1)) { bad.push(b.id); break; }
        }
        expect(bad).toEqual([]);
    });
    it('flats have balconies and doors, and none where something stands', () => {
        const ids = [...Array(20)].map((_, i) => ({ ...flats, id: `w${i}` }));
        const extra = ids.map((b) => draw(b, true).m.triangles - draw(b, false).m.triangles);
        const blocked = ids.map((b) => draw(b, true, () => true).m.triangles - draw(b, false).m.triangles);
        expect(extra.filter((n) => n > 300).length).toBeGreaterThan(10);
        extra.forEach((n, i) => expect(blocked[i]).toBeLessThan(n));
        expect(draw(ids[0], true).solid.triangles).toBeGreaterThan(0); // the steps
    });
    it('flats nobody has looked at keep their stacks, patios and downpipes, those with seen balconies their downpipes', () => {
        const low = { ...flats, ground: 9.9, front: 0 }, count = (b: GenBuilding) => draw(b, true).m.triangles;
        // (w3 has no balconies; so many triangles each before seen balconies came, #1292)
        expect(['w1', 'w2', 'w3', 'w4'].map((id) => count({ ...low, id }))).toEqual([804, 854, 212, 864]);
        const spots = (b: GenBuilding) => patios(b, buildingFacade(b, {})!, {}).length;
        expect(spots({ ...low, id: 'w1' })).toBeGreaterThan(0);
        expect(spots({ ...low, id: 'w1', balconies: [] })).toBe(0);
        // no balconies: the same as the block that has none by chance, its downpipes and all
        expect(count({ ...low, id: 'w3', balconies: [] })).toBe(212);
        expect(count({ ...low, id: 'w1', balconies: [] })).toBeGreaterThan(draw({ ...low, id: 'w1' }, false).m.triangles + 100);
    });
    it('flats have the balconies that were seen, and no made-up ones', () => {
        const at = (balconies: GenBuilding['balconies']) => draw({ ...flats, front: 0, balconies }, true).m.triangles, none = at([]);
        const one = at([{ wall: 'back', at: 5, y: 3, colour: '#b5665a' }]) - none;
        expect(one).toBeGreaterThan(20);
        expect(at([{ wall: 'back', at: 5, y: 3, colour: '#b5665a' }, { wall: 'back', at: -5, y: 0.5, colour: '#b5665a' }]) - none).toBe(2 * one);
        // no height said: one at every storey over the ground's
        const stack = at([{ wall: 'back', at: 5, colour: '#b5665a' }]) - none;
        expect(stack % one).toBe(0);
        expect(stack).toBeGreaterThan(one);
    });
    it('a pattern of openings is one at each place, at every height', () => {
        const window = { w: 1.4, h: 1.3, panes: 2 };
        const { front, back } = spreadOpenings({ front: [{ at: [2, 5, 8], y: [2, 5], ...window }, { at: 11, w: 1, h: 2, kind: 'door' }], back: [] });
        expect(front!.map((o) => [o.at, o.y])).toEqual([[2, 2], [5, 2], [8, 2], [2, 5], [5, 5], [8, 5], [11, undefined]]);
        expect(front![3]).toEqual({ at: 2, y: 5, ...window });
        expect(back).toEqual([]);
    });
    it('flats have the windows and doors that were seen, and nothing made up on that wall', () => {
        const at = (openings: Parameters<typeof spreadOpenings>[0]) => ({ ...flats, front: 0, balconies: [], openings: spreadOpenings(openings) }) as GenBuilding;
        const count = (b: GenBuilding) => draw(b, true).m.triangles, bare = at({ front: [] }), site = {};
        const windows = (xs: number[]) => count(at({ front: [{ at: xs, y: [2, 5, 7.5], w: 1.4, h: 1.3, panes: 2 }] })) - count(bare);
        expect(windows([5])).toBeLessThanOrEqual(3 * 8);
        expect(windows([5, 12, 20, 30])).toBe(4 * windows([5]));
        // no door was seen: none is made up there; two were: two, where they stand, the main one the building's own
        expect(stairDoors(bare, buildingFacade(bare, {})!, site)).toEqual([]);
        const two = at({ front: [{ at: [9, 28], y: 0.4, w: 1, h: 2.1, kind: 'door', colour: '#5a3a2a', panes: 1, main: true }] });
        const f = buildingFacade(two, {})!, doors = stairDoors(two, f, site);
        expect(doors).toHaveLength(2);
        expect(Math.hypot(doors[0]!.x - doors[1]!.x, doors[0]!.z - doors[1]!.z)).toBeCloseTo(19, 5);
        expect(f.blind!.has(f.doorEdge!)).toBe(true);
        expect(draw(two, true).solid.triangles).toBeGreaterThan(0); // the steps up to them
        expect(doors.every((d) => d.roof !== undefined)).toBe(true);
        expect(stairDoors({ ...two, porch: 'steps' }, f, site).every((d) => d.roof === undefined)).toBe(true);
    });
});
