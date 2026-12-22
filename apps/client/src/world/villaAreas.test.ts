// Ordinary houses are like those of a Swedish villa area (town-kit's villa-areas.ts, villa-parts.ts): as alike as neighbours are in life,
// no near copies of each other, the same for everybody, and never against what is known of them.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MeshBuilder, NEIGHBOURS, PACKS, addBuilding, applyLooks, areaAt, buildingFacade, houseLook, isHouse, nearCopy, refineBuildings, type GenBuilding, type GenTile, type HouseLooks } from '@elmhood/town-kit';
import { almhultTileIds } from '../../../../tools/pipeline/src/town-tiles.ts';

const ROOT = resolve(process.cwd(), '../..');
const looksOf = new Map(Object.entries(import.meta.glob<HouseLooks>('../../../../town/tiles/*/looks.ts', { import: 'looks', eager: true })).map(([p, l]) => [`${ROOT}/${p.replace('../../../../', '')}`, l]));
const tiles = almhultTileIds(ROOT).map((id) => JSON.parse(readFileSync(`${ROOT}/town/tiles/${id}/tile.gen.json`, 'utf8')) as GenTile);
const town = tiles.map((t) => refineBuildings(t.buildings).filter(isHouse));
const area = (b: GenBuilding) => areaAt(b.obb.cx, b.obb.cz, Math.hypot(b.obb.cx, b.obb.cz));
const house = (o: Partial<GenBuilding> = {}): GenBuilding => ({
    id: 'w1', kind: 'yes', footprint: [[0, 0], [12, 0], [12, 8], [0, 8]], base: 10, ground: 9.8, height: 3.6, levels: 1,
    roof: { shape: 'gabled', height: 2.5 }, heightSource: 'default', rect: 1, obb: { cx: 6, cz: 4, angle: 0, len: 12, wid: 8 }, area: 96, ...o,
});

describe('the houses nobody has looked at', () => {
    it('are no near copies of a neighbour, but in a row', () => {
        let n = 0, copies = 0;
        for (const l of town) for (const b of l) {
            if (b.row) continue;
            n++;
            if (l.some((o) => o !== b && !o.row && Math.hypot(o.obb.cx - b.obb.cx, o.obb.cz - b.obb.cz) < NEIGHBOURS && nearCopy(b, o))) copies++;
        }
        expect(n).toBeGreaterThan(1900);
        expect(copies / n).toBeLessThan(0.01);
    });
    it('are seldom copies over a tile\'s edge either', () => {
        const all = town.flat().filter((b) => !b.row);
        const copies = all.filter((b) => all.some((o) => o !== b && Math.hypot(o.obb.cx - b.obb.cx, o.obb.cz - b.obb.cz) < NEIGHBOURS && nearCopy(b, o))).length;
        expect(copies / all.length).toBeLessThan(0.02);
    });
    it('are as alike as those seen in life, not more: a neighbourhood has its habits, no two of its homes the same form by rule', () => {
        const homes = town.flat().filter((b) => !b.row && b.walls), near = (b: GenBuilding) => homes.filter((o) => o !== b && Math.hypot(o.obb.cx - b.obb.cx, o.obb.cz - b.obb.cz) < NEIGHBOURS);
        const same = (f: (b: GenBuilding) => unknown) => { let n = 0, y = 0; for (const b of homes) for (const o of near(b)) { n++; if (f(o) === f(b)) y++; } return y / n; };
        // (what was seen, `pnpm audit:town --alike`: 59–71 %, 61–65 %, 67 %, 78 %; chance alone gives some 45, 37, 43 and 56)
        for (const [what, least, most] of [['walls', 0.5, 0.65], ['porch', 0.38, 0.6], ['windows', 0.46, 0.65]] as const) {
            const v = same((b) => b[what]);
            expect(v, what).toBeGreaterThan(least);
            expect(v, what).toBeLessThan(most);
        }
        const garage = same((b) => !!b.garageDoor);
        expect(garage).toBeGreaterThan(0.57);
        expect(garage).toBeLessThan(0.75);
        // and no neighbourhood is of one mould
        for (const l of Map.groupBy(homes.filter((b) => b.heightSource === 'default' || b.heightSource === 'laser'), (b) => area(b).id).values()) if (l.length > 8) expect(new Set(l.map((b) => `${b.walls} ${b.windows} ${b.porch} ${b.roofColour}`)).size).toBeGreaterThan(3);
    });
    it('a home with a line keeps every word of it', () => {
        let n = 0;
        almhultTileIds(ROOT).forEach((id, i) => {
            const f = `${ROOT}/town/tiles/${id}/looks.ts`;
            if (!looksOf.has(f)) return;
            const said = applyLooks(tiles[i]!.buildings, looksOf.get(f), tiles[i]!.terrain[0]), now = new Map(refineBuildings(said).map((b) => [b.id, b]));
            for (const b of said) if (looksOf.get(f)![b.id]) { n++; for (const k of ['colour', 'roofColour', 'trimColour', 'doorColour', 'walls', 'windows', 'boards', 'porch', 'chimney', 'bayWindow', 'garageDoor', 'gableColour', 'dormers', 'dormer', 'houseType'] as const) if (b[k] !== undefined) expect(now.get(b.id)![k], `${b.id} ${k}`).toEqual(b[k]); }
        });
        expect(n).toBeGreaterThan(100);
    });
    it('are of every age, older towards the middle', () => {
        const far = (era: string) => { const l = town.flat().filter((b) => area(b).era === era).map((b) => Math.hypot(b.obb.cx, b.obb.cz)); return l.reduce((s, d) => s + d, 0) / l.length; };
        for (const era of Object.keys(PACKS)) expect(town.flat().filter((b) => area(b).era === era).length, era).toBeGreaterThan(80);
        expect(far('old')).toBeLessThan(far('group'));
    });
    it('are the same every time, and a neighbourhood is one whatever tile asks', () => {
        expect(refineBuildings(tiles[60]!.buildings)).toEqual(refineBuildings(tiles[60]!.buildings));
        expect(areaAt(249.9, -10, 500).id).toBe(areaAt(250.1, -10, 500).id);
    });
    it('keep what is known of them', () => {
        const [b] = refineBuildings([house({ colour: '#123456', porch: 'steps', chimney: false, houseType: 'two', windows: 'cross' })]);
        expect(b).toMatchObject({ colour: '#123456', porch: 'steps', chimney: false, houseType: 'two', windows: 'cross' });
        const [measured] = refineBuildings([house({ heightSource: 'laser', height: 4.1 })]);
        expect(measured!.houseType).toBeUndefined();
        expect(measured!.height).toBe(4.1);
    });
});

describe('what stands on their walls', () => {
    const draw = (b: GenBuilding, groundAt = () => 10) => { const m = new MeshBuilder(), solid = new MeshBuilder(); addBuilding(m, b, { street: [15, 40], groundAt, details: { solid, site: { groundAt } } }); return m.triangles; };
    // an L whose wing looks the same way as the front
    const wing = house({ footprint: [[0, 0], [16, 0], [16, 12], [11, 12], [11, 8], [0, 8]], rect: 0.8, area: 148, obb: { cx: 8, cz: 6, angle: 0, len: 16, wid: 12 } });
    it('a garage door in a wing at the drive\'s height, not over it', () => {
        const more = (g: number) => draw({ ...wing, garageDoor: '#ffffff' }, () => g) - draw(wing, () => g);
        expect(more(9.8)).toBeGreaterThan(10);
        expect(more(9)).toBe(0);
        expect(draw({ ...house(), garageDoor: '#ffffff' })).toBe(draw(house()));   // no wing
    });
    it('a garage in the front wall itself, at the end it was seen at', () => {
        const long = house({ footprint: [[0, 0], [18, 0], [18, 8], [0, 8]], obb: { cx: 9, cz: 4, angle: 0, len: 18, wid: 8 }, area: 144, garageDoor: '#ff0000' });
        // the front looks south (z grows): seen from there east, x, is to the right
        const at = (b: GenBuilding, g = 9.8) => {
            const m = new MeshBuilder(), solid = new MeshBuilder();
            addBuilding(m, b, { street: [9, 40], groundAt: () => g, details: { solid, site: { groundAt: () => g } } });
            const geo = m.geometry(), p = geo.getAttribute('position')!, c = geo.getAttribute('color')!, on: { x: number; y: number }[] = [];
            for (let i = 0; i < p.count; i++) if (c.getX(i) > 5 * Math.max(c.getY(i), c.getZ(i), 0.01)) on.push({ x: p.getX(i), y: p.getY(i) });
            return on;
        };
        const right = at({ ...long, garageSide: 'right' }), left = at({ ...long, garageSide: 'left' });
        expect(Math.min(...right.map((q) => q.x))).toBeGreaterThan(14);
        expect(Math.max(...right.map((q) => q.x))).toBeLessThan(18);
        expect(Math.max(...left.map((q) => q.x))).toBeLessThan(4);
        expect(at(long)).toEqual([]);
        // the drive lies lower: the door goes down to it, and is no higher for it
        const low = at({ ...long, garageSide: 'right' }, 9.2);
        expect(Math.min(...low.map((q) => q.y))).toBeCloseTo(9.1, 2);
        expect(Math.max(...low.map((q) => q.y))).toBeLessThan(11.7);
        expect(at({ ...long, garageSide: 'right' }, 8.5)).toEqual([]);
    });
    it('the garage takes the wing by the street, the front door the wall behind it', () => {
        const by = house({ footprint: [[0, 0], [14, 0], [14, 16], [6, 16], [6, 8], [0, 8]], rect: 0.7, area: 176, obb: { cx: 7, cz: 8, angle: 0, len: 16, wid: 14 } });
        const edge = (over: Partial<GenBuilding>, ground = 9.9) => buildingFacade({ ...by, ...over }, { street: [10, 40], groundAt: () => ground })!.doorEdge;
        expect(edge({})).toBe(2);
        expect(edge({ garageDoor: '#ffffff' })).toBe(4);
        expect(edge({ garageDoor: '#ffffff' }, 9)).toBe(2);   // no garage a metre over its drive
    });
    it('a line in looks.ts says whether there is a garage, a bay and boards in the gables', () => {
        const l = { wall: '#8d4a35', walls: 'brick' as const };
        const [yes] = refineBuildings(applyLooks([wing], { [wing.id]: { ...l, garage: '#123456', bay: true, gable: '#654321' } }));
        expect(yes).toMatchObject({ garageDoor: '#123456', bayWindow: true, gableColour: '#654321' });
        const [no] = refineBuildings(applyLooks([wing], { [wing.id]: { ...l, garage: false, bay: false, gable: false } }));
        expect([no!.garageDoor, no!.bayWindow, no!.gableColour]).toEqual(['', false, '']);
    });
    it('a bay window where the wall is long enough', () => {
        const long = house({ footprint: [[0, 0], [18, 0], [18, 8], [0, 8]], obb: { cx: 9, cz: 4, angle: 0, len: 18, wid: 8 }, area: 144 });
        expect(draw({ ...long, bayWindow: true })).toBeGreaterThan(draw(long));
        const short = house({ footprint: [[0, 0], [7, 0], [7, 9], [0, 9]], obb: { cx: 3.5, cz: 4.5, angle: 0, len: 7, wid: 9 }, area: 63 });
        expect(draw({ ...short, bayWindow: true })).toBe(draw(short));
    });
});
