// A tile's looks.ts (town-kit's tile-looks.ts): what a line gives comes through, a tile without one
// is as it was, and every committed looks.ts names only its own tile's buildings, none hand-made.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MeshBuilder, addBuilding, applyLooks, houseLook, houseType, isHouse, refineBuildings, type GenBuilding, type GenTile, type HouseLooks } from '@elmhood/town-kit';
import { looksByTile } from './tileIndex.ts';

const TILES = resolve(process.cwd(), '../../town/tiles');

const house = (over: Partial<GenBuilding> = {}): GenBuilding => ({
    id: 'w1', kind: 'yes', footprint: [[0, 0], [12, 0], [12, 8], [0, 8]], base: 10, ground: 9.8, height: 3.6, levels: 1,
    roof: { shape: 'gabled', height: 2.5 }, heightSource: 'default', rect: 1, obb: { cx: 6, cz: 4, angle: 0, len: 12, wid: 8 }, area: 96, ...over,
});
const hex = (c: { getHexString(): string }) => `#${c.getHexString()}`;

describe('looks', () => {
    it('colours, trim, type and walls come through', () => {
        const [b] = refineBuildings(applyLooks([house({ heightSource: 'osm', levels: 1 })], {
            w1: { wall: '#eeede8', roof: '#9a4a36', trim: '#202020', type: 'two', walls: 'brick' },
        }));
        const l = houseLook(b);
        expect(hex(l.wall)).toBe('#eeede8');
        expect(hex(l.roof)).toBe('#9a4a36');
        expect(hex(l.trim)).toBe('#202020');
        expect(l.type).toBe('two');
        expect(b.levels).toBe(2);
        expect(b.height).toBe(5.4);
        expect(isHouse(b)).toBe(true);
        const r = houseLook(applyLooks([house()], { w1: { wall: '#e3dccb', walls: 'render', type: 'low' } })[0]);
        expect(r.type).toBe('low');
        expect(r.style).not.toBe(houseLook(applyLooks([house()], { w1: { wall: '#e3dccb', walls: 'wood', type: 'low' } })[0]).style);
    });
    it('a small house with a type stays a house; a plain one is a shed or garage, not a home', () => {
        const [small] = refineBuildings(applyLooks([house({ area: 50 })], { w1: { wall: '#ffffff', type: 'attic' } }));
        expect(small.kind).toBe('house');
        expect(houseType(small)).toBe('attic');
        const [shed, garage] = applyLooks([house({ id: 'a', area: 20 }), house({ id: 'b', area: 30 })], { a: { wall: '#8e2b20', plain: true }, b: { wall: '#8e2b20', plain: true } });
        expect(shed.kind).toBe('shed');
        expect(garage.kind).toBe('garage');
        expect(isHouse(shed) || isHouse(garage)).toBe(false);
    });
    it('what a line does not give stays as the id makes it', () => {
        const plain = houseLook(refineBuildings([house()])[0]);
        const l = houseLook(refineBuildings(applyLooks([house()], { w1: { wall: '#123456' } }))[0]);
        expect(l.type).toBe(plain.type);
        expect(hex(l.roof)).toBe(hex(plain.roof));
    });
    it('the roof shape as seen stays, also where the pipeline would have made gables of a hip', () => {
        const l: HouseLooks = { w1: { wall: '#ffffff', type: 'low', roofShape: 'hipped' } };
        const [hip] = refineBuildings(applyLooks([house({ rect: 0.8 })], l));
        expect(hip.roof.shape).toBe('hipped');
        expect(refineBuildings([house({ rect: 0.8, roof: { shape: 'hipped', height: 2.5 } })])[0].roof.shape).toBe('gabled');
        const [flat] = refineBuildings(applyLooks([house()], { w1: { wall: '#ffffff', roofShape: 'flat' } }));
        expect(flat.roof).toMatchObject({ shape: 'flat', height: 0 });
        const [up] = refineBuildings(applyLooks([house({ roof: { shape: 'flat', height: 0 } })], { w1: { wall: '#ffffff', type: 'attic', roofShape: 'gabled' } }));
        expect(up.roof.shape).toBe('gabled');
        expect(up.roof.height).toBeGreaterThan(2.5);
    });
    it('a chimney, dormers and the porch as seen are drawn', () => {
        const tris = (l: HouseLooks['w1']) => {
            const [b] = refineBuildings(applyLooks([house()], { w1: l }));
            const m = new MeshBuilder(), solid = new MeshBuilder();
            addBuilding(m, b, { details: { solid } });
            return m.geometry().getAttribute('position').count;
        };
        const base = { wall: '#ffffff', type: 'attic' as const, porch: 'steps' as const, dormers: 0 as const };
        expect(tris({ ...base, chimney: true })).toBeGreaterThan(tris({ ...base, chimney: false }));
        expect(tris({ ...base, chimney: false, dormers: 1 })).toBeGreaterThan(tris({ ...base, chimney: false }));
        expect(tris({ ...base, chimney: false, dormers: 2 })).toBeGreaterThan(tris({ ...base, chimney: false, dormers: 1 }));
        expect(tris({ ...base, chimney: false, porch: 'gabled' })).toBeGreaterThan(tris({ ...base, chimney: false }));
        // a hipped house keeps its chimney
        expect(tris({ ...base, roofShape: 'hipped', chimney: true })).toBeGreaterThan(tris({ ...base, roofShape: 'hipped', chimney: false }));
    });
    it('a tile without looks.ts gets the same buildings out as before', () => {
        for (const id of readdirSync(TILES).slice(0, 40)) {
            const t = JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile;
            expect(applyLooks(t.buildings, undefined)).toBe(t.buildings);
            expect(applyLooks(t.buildings, {})).toEqual(t.buildings);
        }
    });
    it('every committed looks.ts names its own tile\'s buildings, none with a building.tsx', () => {
        for (const [id, looks] of looksByTile) {
            const t = JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile;
            const ids = new Set(t.buildings.map((b) => b.id));
            for (const [bid, l] of Object.entries(looks)) {
                expect(ids.has(bid), `${id}/looks.ts: ${bid} is not in the tile`).toBe(true);
                expect(existsSync(`${TILES}/${id}/buildings/${bid}/building.tsx`), `${id}/looks.ts: ${bid} has a building.tsx`).toBe(false);
                expect(l.wall, `${id}/looks.ts: ${bid}`).toMatch(/^#[0-9a-f]{6}$/i);
            }
        }
    });
});
