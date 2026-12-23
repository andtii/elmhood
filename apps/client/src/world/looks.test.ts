// A tile's looks.ts (town-kit's tile-looks.ts): what a line gives comes through, a tile without one
// is as it was, and every committed looks.ts names only its own tile's buildings, none hand-made.
import { describe, expect, it, vi } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Color } from 'three';
import { DOOR_PALETTE, FacadeStyle, KNEE_H, KNEE_V, MeshBuilder, TRIM_PALETTE, addBuilding, addGable, applyLooks, buildingFacade, facadeCode, frontDoor, homesOf, readCode, roofParts, houseLook, houseType, isHouse, refineBuildings, withCode, type GenBuilding, type GenTile, type HouseLooks } from '@elmhood/town-kit';
import { hasTile, loadTile, lookLoaders } from './tileIndex.ts';

// (worked out from every tile there is, some 25 s of it: nothing here goes by it)
vi.mock('virtual:edge-ways', () => ({ default: {} }));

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
    it('a building said to be flats is drawn as a block of flats, and never cut into homes', () => {
        const long = house({ footprint: [[0, 0], [36, 0], [36, 12], [0, 12]], height: 7.2, levels: 2, heightSource: 'laser', area: 432, obb: { cx: 18, cz: 6, angle: 0, len: 36, wid: 12 } });
        const [plain] = refineBuildings(applyLooks([long], { w1: { wall: '#9a5f4a' } })), [flats] = refineBuildings(applyLooks([long], { w1: { wall: '#9a5f4a', flats: true } }));
        expect(buildingFacade(plain!, {})!.style).not.toBe(buildingFacade(flats!, {})!.style);
        expect(flats!.kind).toBe('apartments');
        expect([flats!.height, isHouse(flats!), homesOf(flats!)]).toEqual([7.2, false, null]);
    });
    it('a measured house seen with a broken roof has one storey under it, its ridge where it was measured', () => {
        // Södra Parkgatan's w552873184: the laser laid a low gable on the roof's upper half
        const b = house({ heightSource: 'laser', height: 6.46, levels: 2, roof: { shape: 'gabled', height: 2.2 }, obb: { cx: 6, cz: 4, angle: 0, len: 13.8, wid: 11.6 } });
        const seen = (l: object, of = b) => refineBuildings(applyLooks([of], { w1: { wall: '#b9603c', roofShape: 'gambrel', ...l } }))[0]!;
        const v = seen({ type: 'attic' });
        expect([v.height, v.roof.height, v.roof.shape, v.levels, houseType(v)]).toEqual([3.4, 5.26, 'gambrel', 1, 'attic']);
        // a low one: never more wall than roof; its own height, where a line says so; a garage too
        const low = seen({ type: 'attic' }, { ...b, height: 4.33, roof: { shape: 'gabled', height: 1.6 } });
        expect(low.height).toBeCloseTo(2.97, 1);
        expect(low.height + low.roof.height).toBeCloseTo(5.93, 5);
        const told = seen({ type: 'attic', roofHeight: 4.8 });
        expect([told.height, told.roof.height]).toEqual([3.86, 4.8]);
        expect(seen({ plain: true }, { ...b, kind: 'garage', height: 3.07 }).height).toBeCloseTo(2.64, 1);
        // two whole storeys under it, another roof, or a height nobody measured: as they were
        expect(seen({ type: 'two' }).height).toBe(6.46);
        expect(seen({ type: 'attic', roofShape: 'gabled' }).height).toBe(6.46);
        expect(seen({ type: 'attic' }, { ...b, heightSource: 'levels' }).height).toBe(3.4);
        expect(seen({ type: 'attic' }, { ...b, heightSource: 'levels' }).roof.height).toBe(4.6);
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
    it('seen dormers stand on the side the front door faces', () => {
        let same = 0, n = 0;
        for (const id of ['+19_+37', '+20_+37', '+21_+38']) {
            const t = JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile;
            for (const b0 of t.buildings) {
                const built = (dormers: 0 | 2) => {
                    const [b] = refineBuildings(applyLooks([b0], { [b0.id]: { wall: '#ffffff', type: 'attic', roofShape: 'gabled', chimney: false, porch: 'steps', dormers } }));
                    const m = new MeshBuilder(), solid = new MeshBuilder();
                    addBuilding(m, b, { details: { solid } });
                    return { b, p: m.geometry().getAttribute('position') };
                };
                const bare = built(0), with2 = built(2);
                if (with2.p.count <= bare.p.count) continue;
                const key = (p: typeof bare.p, i: number) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
                const had = new Set<string>();
                for (let i = 0; i < bare.p.count; i++) had.add(key(bare.p, i));
                let sx = 0, sz = 0, k = 0;
                for (let i = 0; i < with2.p.count; i++) if (!had.has(key(with2.p, i))) { sx += with2.p.getX(i); sz += with2.p.getZ(i); k++; }
                const f = buildingFacade(with2.b), door = f && frontDoor(with2.b, f);
                // a door on the main roof's gable end has no side of it
                const ang = roofParts(with2.b)?.[0]?.angle ?? with2.b.obb.angle;
                if (!door || !k || Math.abs(door.nx * Math.cos(ang) + door.nz * Math.sin(ang)) > 0.5) continue;
                n++;
                if ((sx / k - with2.b.obb.cx) * door.nx + (sz / k - with2.b.obb.cz) * door.nz > 0) same++;
            }
        }
        expect(n).toBeGreaterThan(20);
        expect(same).toBe(n);
    });
    it('the ridge, the front and the roof\'s height as seen', () => {
        // the outline is 12 m east–west; a ridge seen north–south turns the roof across it
        const [ns] = refineBuildings(applyLooks([house()], { w1: { wall: '#ffffff', type: 'attic', ridge: 0, roofHeight: 4.2 } }));
        expect(Math.abs(Math.cos(ns.obb.angle))).toBeLessThan(0.01);
        expect(ns.obb.len).toBe(8);
        expect(ns.roof.height).toBe(4.2);
        expect(roofParts(ns)![0].angle).toBeCloseTo(ns.obb.angle);
        const [ew] = applyLooks([house()], { w1: { wall: '#ffffff', ridge: 95 } });
        expect(ew.obb).toEqual(house().obb);
        // the front door goes on the wall facing the way the front was seen to face
        for (const [front, nx, nz] of [[0, 0, -1], [90, 1, 0], [180, 0, 1], [270, -1, 0]] as const) {
            const [b] = refineBuildings(applyLooks([house()], { w1: { wall: '#ffffff', type: 'low', front } }));
            const door = frontDoor(b, buildingFacade(b)!)!;
            expect([Math.round(door.nx) + 0, Math.round(door.nz) + 0], `front ${front}`).toEqual([nx, nz]);
        }
    });
    it('white brick is brick where somebody saw it, and nowhere else', () => {
        const laid = (l: Partial<HouseLooks[string]>, style?: number) => { const [b] = refineBuildings(applyLooks([house()], { w1: { wall: '#e9e8e3', ...l } })); return readCode(Math.fround(buildingFacade(b!, { style: style ?? houseLook(b!).style })!.style)); };
        expect(laid({ walls: 'brick' })).toMatchObject({ brick: true, laid: true });
        expect(laid({ walls: 'brick', windows: 'cross', trim: '#1c2124' })).toMatchObject({ mull: 3, trim: 2, laid: true });
        // render stays smooth, and red brick the shader knows by its colour
        expect(laid({ walls: 'render', windows: 'cross' })).toMatchObject({ brick: true, laid: false });
        expect(laid({ walls: 'brick', wall: '#a5532f', windows: 'cross' })).toMatchObject({ brick: true, laid: false });
        for (const style of [FacadeStyle.Garage, FacadeStyle.Shed]) expect(laid({ plain: true, walls: 'brick' }, style)).toMatchObject({ style, laid: true });
        // one nobody has seen, though it is made up of white brick
        const b = { ...house(), walls: 'brick' as const, colour: '#e9e8e3', windows: 'cross' as const };
        expect(readCode(buildingFacade(b, { style: FacadeStyle.BrickHouse })!.style)).toMatchObject({ brick: true, laid: false });
    });
    it('glazing bars, trim, door and boards ride in the facade style, as the vertices keep it', () => {
        const all = { windows: 'cross', trimColour: TRIM_PALETTE[2], doorColour: DOOR_PALETTE[4], boards: 'lying' } as const;
        expect(readCode(withCode(1, facadeCode(all)))).toEqual({ style: 1, mull: 3, trim: 3, door: 5, lying: true, brick: false, laid: false, asBoards: false });
        // a house of brick or render goes as a house, the code saying so
        expect(readCode(withCode(13, facadeCode({ windows: 'plain' }, true)))).toEqual({ style: 1, mull: 1, trim: 0, door: 0, lying: false, brick: true, laid: false, asBoards: false });
        // a house's facade data stays 32-bit (mesh-builder.ts: its windows are scattered by the seed)
        for (let c = 1; c < 1152; c++) for (const s of [1, 7, 8]) {
            expect(readCode(Math.fround(withCode(s, c))), `code ${c}`).toEqual(readCode(withCode(s, c)));
            expect(Math.floor(withCode(s, c) + 0.5)).toBe(s);
            expect(withCode(s, c)).toBeGreaterThan(s - 0.5);
        }
        expect(withCode(1, 0)).toBe(1);
        const [b] = refineBuildings(applyLooks([house()], { w1: { wall: '#ffffff', type: 'attic', windows: 'split', trim: '#1c2124', door: '#7c2219' } }));
        expect(readCode(buildingFacade(b, { style: houseLook(b).style })!.style)).toMatchObject({ style: 1, mull: 2, trim: 2, door: 4 });
        // a garage or a shed keeps its own style, with its trim and lying boards
        for (const style of [FacadeStyle.Garage, FacadeStyle.Shed]) {
            const [g] = applyLooks([house()], { w1: { plain: true, wall: '#3a2a22', trim: '#1c2124', boards: 'lying' } });
            expect(readCode(Math.fround(buildingFacade(g, { style })!.style)), `style ${style}`).toEqual({ style, mull: 0, trim: 2, door: 0, lying: true, brick: false, laid: false, asBoards: false });
        }
        // and is of brick or render where that was seen, its gable of boards if that was
        for (const walls of ['brick', 'render'] as const) {
            const [g] = applyLooks([house()], { w1: { plain: true, wall: '#e8e8e4', walls, gable: '#7a2a22' } }), m = new MeshBuilder();
            addBuilding(m, g!);
            const at = m.geometry().getAttribute('facadeB')!, kinds = new Set(Array.from({ length: at.count }, (_, i) => readCode(at.getX(i))).filter((c) => c.style === FacadeStyle.Garage).map((c) => c.brick));
            expect(kinds, walls).toEqual(new Set([true, false]));
        }
        // a house nobody saw keeps its plain style
        expect(buildingFacade(house())!.style % 1).toBe(0);
    });
    it('two chimneys and a veranda as seen are drawn', () => {
        const tris = (l: HouseLooks['w1']) => {
            const [b] = refineBuildings(applyLooks([house()], { w1: l }));
            const m = new MeshBuilder(), solid = new MeshBuilder();
            addBuilding(m, b, { details: { solid } });
            return m.geometry().getAttribute('position').count;
        };
        const base = { wall: '#ffffff', type: 'attic' as const, porch: 'gabled' as const, dormers: 0 as const };
        expect(tris({ ...base, chimneys: 2 })).toBeGreaterThan(tris({ ...base, chimneys: 1 }));
        expect(tris({ ...base, chimneys: 1 })).toBeGreaterThan(tris({ ...base, chimneys: 0 }));
        expect(tris({ ...base, chimneys: 0, porch: 'veranda' })).toBeGreaterThan(tris({ ...base, chimneys: 0 }));
        expect(tris({ ...base, chimneys: 0, porch: 'glazed' })).toBeGreaterThan(tris({ ...base, chimneys: 0 }));
    });
    it('a broken roof, a frontispiece and a balcony as seen are drawn', () => {
        const built = (l: HouseLooks['w1']) => {
            const [b] = refineBuildings(applyLooks([house({ footprint: [[0, 0], [12, 0], [12, 9], [0, 9]], obb: { cx: 6, cz: 4.5, angle: 0, len: 12, wid: 9 }, area: 108 })], { w1: l }));
            const m = new MeshBuilder(), solid = new MeshBuilder();
            addBuilding(m, b, { details: { solid } });
            const p = m.geometry().getAttribute('position');
            let top = -Infinity, atKnee = 0;
            for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));
            // a broken roof has corners at its knees, 0.58 of the way out from the ridge
            for (let i = 0; i < p.count; i++) if (Math.abs(Math.abs(p.getZ(i) - 4.5) - 4.5 * 0.58) < 0.01 && p.getY(i) > b.base + b.height + 1) atKnee++;
            return { n: p.count, top, atKnee, b };
        };
        const base = { wall: '#ffffff', type: 'attic' as const, chimneys: 0 as const, porch: 'steps' as const, dormers: 0 as const, front: 180, roofHeight: 4.2 };
        const gable = built({ ...base, roofShape: 'gabled' }), broken = built({ ...base, roofShape: 'gambrel' });
        expect(broken.b.roof.shape).toBe('gambrel');
        expect(broken.top).toBeCloseTo(gable.top, 1);
        expect(broken.atKnee).toBeGreaterThan(0);
        expect(gable.atKnee).toBe(0);
        // a frontispiece is wider than a dormer; a balcony adds its railing to the posts and roof
        const dormer = built({ ...base, roofShape: 'gabled', dormers: 1 }), frontis = built({ ...base, roofShape: 'gabled', dormers: 1, dormer: 'frontis' });
        expect(frontis.n).toBeGreaterThan(gable.n);
        expect(dormer.n).toBeGreaterThan(gable.n);
        expect(built({ ...base, roofShape: 'gambrel', dormers: 1, porch: 'balcony' }).n).toBeGreaterThan(built({ ...base, roofShape: 'gambrel', dormers: 1, porch: 'flat' }).n);
        // a shed dormer rises over the roof's slope, in front of the ridge
        const shed = built({ ...base, roofShape: 'gabled', dormers: 1, dormer: 'shed' });
        expect(shed.n).toBeGreaterThan(gable.n);
    });
    it('a broken roof is the kit\'s: tiled slopes, five-cornered gables, and no boards at an end that runs into another roof', () => {
        const c = new Color('#808080'), wall = new Color('#ff0000'), trim = new Color('#00ff00'), gutter = new Color('#0000ff');
        const part = { cx: 0, cz: 0, angle: 0, u0: -5, u1: 5, W: 4, h: 4, open: [true, false] as [boolean, boolean] };
        const draw = (g: Color | null) => { const m = new MeshBuilder(); addGable(m, part, 0, { roof: c, wall, trim, gutter: g, gambrel: true }); return m; };
        const m = draw(gutter), tris = Array.from({ length: m.triangles }, (_, i) => ({ p: m.pos.slice(i * 9, i * 9 + 9), col: m.col.slice(i * 9, i * 9 + 3), fa: m.fa.slice(i * 12, i * 12 + 12), style: m.fb[i * 12] }));
        const of = (k: Color) => tris.filter((t) => t.col[0] === k.r && t.col[1] === k.g && t.col[2] === k.b);
        // both slopes of both sides are tiled, the rows counted on from the eave over the knee to the ridge
        const tiled = tris.filter((t) => t.style === FacadeStyle.Tiles), run = tiled[0]!.fa[2]!;
        expect(tiled).toHaveLength(8);
        expect(tiled.every((t) => t.fa[2] === run)).toBe(true);
        for (const t of tiled) for (let i = 0; i < 3; i++) {
            const y = t.p[i * 3 + 1]!, v = t.fa[i * 4 + 1]!;
            if (Math.abs(y - 4) < 1e-9) expect(v).toBeCloseTo(run); else if (y < 0) expect(v).toBe(0);
        }
        // one gable wall, of five corners: the house's width at the walls' tops, the knees, the ridge
        const area = (p: ArrayLike<number>) => Math.abs((p[5]! - p[2]!) * (p[7]! - p[1]!) - (p[8]! - p[2]!) * (p[4]! - p[1]!)) / 2;
        const kv = 4 * KNEE_V, kh = 4 * KNEE_H;
        expect(of(wall).every((t) => t.p[0] === -5)).toBe(true);
        expect(of(wall).reduce((a, t) => a + area(t.p), 0)).toBeCloseTo((4 + kv) * kh + kv * (4 - kh));
        // the open end stands out with its boards; the other stops at its wall, with none
        const us = tris.flatMap((t) => [t.p[0]!, t.p[3]!, t.p[6]!]);
        expect(Math.min(...us)).toBeCloseTo(-5.35);
        expect(Math.max(...us)).toBe(5);
        const boards = (u: number) => of(trim).filter((t) => [0, 3, 6].every((i) => Math.abs(t.p[i]! - u) < 1e-9)).length;
        expect([boards(-5.35), boards(5)]).toEqual([8, 0]);
        expect([of(gutter).length, m.triangles - draw(null).triangles]).toEqual([12, 12]);
    });
    it('a porch, a veranda and a balcony have the same railing: balusters 0.13 m apart under the handrail', () => {
        const balusters = (porch: 'gabled' | 'veranda' | 'balcony') => {
            const [b] = refineBuildings(applyLooks([house()], { w1: { wall: '#ffffff', type: 'attic', chimneys: 0, dormers: 0, front: 180, porch } }));
            const m = new MeshBuilder(), solid = new MeshBuilder(), at: [number, number, number][] = [];
            addBuilding(m, b!, { details: { solid } });
            // a baluster's top: a level quad 4 cm wide both ways
            for (let i = 0; i < m.pos.length; i += 18) {
                const q = m.pos.slice(i, i + 18), x = [0, 3, 6, 9, 12, 15].map((k) => q[k]!), y = x.map((_, k) => q[k * 3 + 1]!), z = x.map((_, k) => q[k * 3 + 2]!);
                const w = (l: number[]) => Math.max(...l) - Math.min(...l), mid = (l: number[]) => (Math.max(...l) + Math.min(...l)) / 2;
                if (w(y) < 1e-9 && Math.abs(w(x) - 0.04) < 1e-6 && Math.abs(w(z) - 0.04) < 1e-6) at.push([mid(x), y[0]!, mid(z)]);
            }
            return at;
        };
        for (const [porch, sides, up] of [['gabled', 2, 0.3 + 0.82], ['veranda', 4, 0.3 + 0.82], ['balcony', 3, 3.4 - 0.1 + 0.87]] as const) {
            const at = balusters(porch);
            expect(at.length, porch).toBeGreaterThan(0);
            for (const p of at) expect(Math.abs(p[1] - 10 - up) < 1e-6 || Math.abs(p[1] - 10 - up + (up > 2 ? 0.95 - 0.08 : 0.82)) < 1e-6, porch).toBe(true);
            // top and underside, and all but each side's last have the next 0.13 m away
            const tops = at.filter((p) => Math.abs(p[1] - 10 - up) < 1e-6);
            expect(at).toHaveLength(tops.length * 2);
            const next = tops.filter((p) => tops.some((q) => Math.abs(Math.abs(q[0] - p[0]) + Math.abs(q[2] - p[2]) - 0.13) < 1e-6 && q[0] + q[2] > p[0] + p[2]));
            expect(tops.length - next.length, porch).toBe(sides);
        }
    });
    it('a high plinth raises the floor over it', () => {
        const [b] = applyLooks([house()], { w1: { wall: '#ffffff', plinth: 1.0 } });
        expect(b.base).toBeCloseTo(10.62);
        expect(applyLooks([house()], { w1: { wall: '#ffffff', plinth: 0.3 } })[0].base).toBe(10);
    });
    it('a tile without looks.ts gets the same buildings out as before', () => {
        for (const id of readdirSync(TILES).slice(0, 40)) {
            const t = JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile;
            expect(applyLooks(t.buildings, undefined)).toBe(t.buildings);
            expect(applyLooks(t.buildings, {})).toEqual(t.buildings);
        }
    });
    it('a tile comes with its looks on', async () => {
        const id = '+49_+31', looks = await lookLoaders.get(id)!();
        await vi.waitFor(() => expect(hasTile(id)).toBe(true));       // its town's list has come
        const t = await loadTile(id)!;
        for (const [bid, l] of Object.entries(looks)) expect(t.buildings.find((b) => b.id === bid)?.colour, bid).toBe(l.wall);
    });
    it('every committed looks.ts names its own tile\'s buildings, none with a building.tsx', async () => {
        expect(lookLoaders.size).toBeGreaterThan(10);
        for (const [id, load] of lookLoaders) {
            const looks = await load();
            const t = JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile;
            const ids = new Set(t.buildings.map((b) => b.id));
            for (const [bid, l] of Object.entries(looks)) {
                expect(ids.has(bid), `${id}/looks.ts: ${bid} is not in the tile`).toBe(true);
                expect(existsSync(`${TILES}/${id}/buildings/${bid}/building.tsx`), `${id}/looks.ts: ${bid} has a building.tsx`).toBe(false);
                if (l.each) expect([l.each.length, l.front === undefined], `${id}/looks.ts: ${bid} says of each of its homes, so how many and which way they face`).toEqual([l.homes, false]);
                if (l.homes === undefined || l.wall !== undefined) expect(l.wall, `${id}/looks.ts: ${bid}`).toMatch(/^#[0-9a-f]{6}$/i);
            }
        }
    });
});
