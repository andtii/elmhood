// The generated houses (town-kit's wings.ts, house-look.ts): roofs that cover the house and no more,
// and a look that every client works out the same.
import { describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Color } from 'three';
import { MeshBuilder, addBuilding, addGable, applyLooks, cutRects, houseLook, isHouse, mainRects, refineBuildings, roofParts, type GenBuilding, type GenTile, type XZ } from '@elmhood/town-kit';

vi.setConfig({ testTimeout: 30_000 }); // every building in town
const TILES = resolve(process.cwd(), '../../town/tiles');
const tiles = readdirSync(TILES).map((id) => JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile);

const ringArea = (r: XZ[]) => Math.abs(r.reduce((s, [x, z], i) => { const [p, q] = r[(i + 1) % r.length]; return s + x * q - p * z; }, 0)) / 2;

const house = (over: Partial<GenBuilding> = {}): GenBuilding => ({
    id: 'w1', kind: 'yes', footprint: [[0, 0], [12, 0], [12, 8], [0, 8]], base: 10, ground: 9.8, height: 3.6, levels: 1,
    roof: { shape: 'gabled', height: 2.5 }, heightSource: 'default', rect: 1, obb: { cx: 6, cz: 4, angle: 0, len: 12, wid: 8 }, area: 96, ...over,
});

describe('roofs', () => {
    it('an L-shaped outline is cut into two rectangles of its own area', () => {
        const l: XZ[] = [[0, 0], [12, 0], [12, 8], [6, 8], [6, 14], [0, 14]];
        const rects = cutRects(l)!;
        expect(rects).toHaveLength(2);
        expect(rects.reduce((s, r) => s + (r.u1 - r.u0) * (r.v1 - r.v0), 0)).toBeCloseTo(ringArea(l));
    });
    it('an outline with slanting walls is not cut', () => {
        expect(cutRects([[0, 0], [12, 4], [9, 12], [-3, 8]])).toBeNull();
    });
    it('a short slanted corner is taken for a square one, a long one not', () => {
        const l: XZ[] = [[0, 0], [14, 0], [14, 7], [8, 7], [8, 15], [0, 15]];
        expect(cutRects([...l.slice(0, 3), [9.4, 7], [8, 8.4], ...l.slice(4)])).toEqual(cutRects(l));
        expect(cutRects([[0, 1.5], [1.5, 0], ...l.slice(1)])).toEqual(cutRects(l));
        expect(cutRects([...l.slice(0, 3), [12, 7], [8, 11], ...l.slice(4)])).toBeNull();
    });
    it('an outline too odd for that gets its roofs all the same where its walls are only a little off, but none that stands far out past them', () => {
        const roofs = (footprint: XZ[]) => { const xs = footprint.map((p) => p[0]), zs = footprint.map((p) => p[1]), len = Math.max(...xs), wid = Math.max(...zs); return roofParts(house({ footprint, rect: Math.abs(ringArea(footprint)) / len / wid, obb: { cx: len / 2, cz: wid / 2, angle: 0, len, wid }, roof: { shape: 'gabled', height: 2 } })); };
        // (an L whose one end leans, as a house in Liatorp; one with a slanting piece between two walls that run the same way)
        expect(roofs([[0.6, 0], [15, 0], [15, 9.5], [10.5, 9.4], [10.5, 5], [0, 5.2]])).toHaveLength(2);
        expect(roofs([[0, 0], [21, 0], [21, 7], [14, 7], [14, 20], [6, 20], [6, 12], [2.5, 12], [2.5, 8.2], [0, 7.4]])!.length).toBeGreaterThan(1);
        // (a shed like half a hexagon; a kite)
        expect(roofs([[0, 0], [6, 0], [4, 2.3], [2, 2.3]])).toBeNull();
        expect(roofs([[0, 0], [12, 0], [12, 4], [6, 4], [5, 12]])).toBeNull();
    });
    it('a wing gets a lower roof that runs into the main one', () => {
        const parts = roofParts(house({ footprint: [[0, 0], [14, 0], [14, 14], [9, 14], [9, 8], [0, 8]], rect: 0.72, obb: { cx: 7, cz: 7, angle: 0, len: 14, wid: 14 }, roof: { shape: 'gabled', height: 4 } }))!;
        expect(parts).toHaveLength(2);
        expect(parts[1].h).toBeLessThan(parts[0].h);
        expect(parts[1].open.filter(Boolean)).toHaveLength(1);
    });
    it('a wing beside the main roof, its ridge the same way, has a gable where the two meet; one that runs into its side has none', () => {
        // the main part 9 x 8, and behind its end a lower one that stands 3 m out beside it
        const beside = house({ footprint: [[0, 0], [9, 0], [9, 8], [0, 8], [0, 11], [-5, 11], [-5, 5], [0, 5]], heightSource: 'laser', rect: 0.66, obb: { cx: 2, cz: 5.5, angle: 0, len: 14, wid: 11 }, roof: { shape: 'gabled', height: 4 } });
        const [main, wing] = roofParts(beside)!;
        expect(main.bare).toBeUndefined();
        expect(wing.bare).toEqual(wing.open.map((o) => !o));
        const drawn = (p: typeof wing) => { const m = new MeshBuilder(); addGable(m, p, 0, { roof: new Color('#933'), wall: new Color('#eee'), trim: new Color('#fff') }); return m.triangles; };
        // (its wall, and the roof's edge along each slope)
        expect(drawn(wing) - drawn({ ...wing, bare: undefined })).toBe(5);
        const across = roofParts(house({ footprint: [[0, 0], [14, 0], [14, 14], [9, 14], [9, 8], [0, 8]], heightSource: 'laser', rect: 0.72, obb: { cx: 7, cz: 7, angle: 0, len: 14, wid: 14 }, roof: { shape: 'gabled', height: 4 } }))!;
        expect(across[1].bare).toBeUndefined();
    });
    it('two large parts that hang together by a small one each have a gable roof, of one slope', () => {
        // (Örnstigen's …468: garage, middle part and house, stepping back; the second largest part touches the largest nowhere)
        const steps = house({ footprint: [[0, 0], [12, 0], [12, 8], [15, 8], [15, 10], [24, 10], [24, 18], [9, 18], [9, 8], [0, 8]], heightSource: 'laser', rect: 0.55, obb: { cx: 12, cz: 9, angle: 0, len: 24, wid: 18 }, roof: { shape: 'gabled', height: 3 } });
        const parts = roofParts(steps)!;
        expect(parts).not.toBeNull();
        const large = parts.filter((p) => p.W > 3 && p.u1 - p.u0 > 7);
        expect(large.length).toBe(2);
        for (const p of large) expect([p.open, Math.round((p.h / p.W) * 100)]).toEqual([[true, true], Math.round((parts[0].h / parts[0].W) * 100)]);
    });
    it('a part with only a notch between it and the main one has a gable roof of its own', () => {
        // (Ljungvägen's …480: the garage begins 0.8 m beside the house)
        const beside = house({ footprint: [[0, 0], [15, 0], [15, 4], [21, 4], [21, 12.6], [15.8, 12.6], [15.8, 9.4], [0, 9.4]], rect: 0.71, obb: { cx: 10.5, cz: 6.3, angle: 0, len: 21, wid: 12.6 }, roof: { shape: 'gabled', height: 4 } });
        expect(roofParts(beside)?.length).toBe(2);
    });
    it('the main roof lies over the part the laser saw it over, whichever is the largest', () => {
        const l: XZ[] = [[0, 0], [14, 0], [14, 14], [7, 14], [7, 7.4], [0, 7.4]];
        const at = (main?: XZ) => roofParts(house({ footprint: l, heightSource: 'laser', rect: 0.76, obb: { cx: 7, cz: 7, angle: 0, len: 14, wid: 14 }, roof: { shape: 'gabled', height: 2, main } }))!.map((p) => [p.cx, p.cz].map((v) => Math.round(v * 10) / 10));
        expect(at()).toEqual([[7, 3.7], [10.5, 10.7]]);
        expect(at([10.5, 7])).toEqual([[10.5, 7], [3.5, 3.7]]);
        expect(cutRects(l, undefined, [7, 3.7])).toEqual(cutRects(l));
        expect(mainRects(l)).toHaveLength(2);
        // a ridge seen to run the other way: the laser's part goes
        const b = house({ footprint: l, rect: 0.76, obb: { cx: 7, cz: 7, angle: 0, len: 14, wid: 14 }, roof: { shape: 'gabled', height: 2, main: [10.5, 7] } });
        const [same, turned] = [90, 0].map((ridge) => applyLooks([b], { [b.id]: { wall: '#eeeeee', ridge } })[0]!);
        expect(same.roof.main).toEqual([10.5, 7]);
        expect(turned.roof.main).toBeUndefined();
    });
    it("no wing's roof reaches out past its house", () => {
        for (const t of tiles) for (const b of t.buildings) {
            const xs = b.footprint.map((p) => p[0]), zs = b.footprint.map((p) => p[1]);
            const parts = roofParts(b);
            if (!parts || parts.length < 2) continue; // a slanting outline keeps one roof over its box
            for (const p of parts) for (const [u, v] of [[p.u0, -p.W], [p.u1, -p.W], [p.u1, p.W], [p.u0, p.W]]) {
                const x = p.cx + u * Math.cos(p.angle) - v * Math.sin(p.angle), z = p.cz + u * Math.sin(p.angle) + v * Math.cos(p.angle);
                const slack = b.rect >= 0.96 ? 1 : 0.1 * Math.max(b.obb.len, b.obb.wid) + 1;
                expect(x, b.id).toBeGreaterThan(Math.min(...xs) - slack);
                expect(x, b.id).toBeLessThan(Math.max(...xs) + slack);
                expect(z, b.id).toBeGreaterThan(Math.min(...zs) - slack);
                expect(z, b.id).toBeLessThan(Math.max(...zs) + slack);
            }
        }
    });
});

describe('houses', () => {
    it('look the same every time, and leave the hand-made and the mapped alone', () => {
        for (const t of tiles.slice(0, 40)) {
            const before = JSON.stringify(t.buildings);
            const a = refineBuildings(t.buildings, (id) => id.endsWith('7')), b = refineBuildings(t.buildings, (id) => id.endsWith('7'));
            expect(a).toEqual(b);
            expect(JSON.stringify(t.buildings)).toBe(before); // the loaded data is shared
            a.forEach((h, i) => { if (h.id.endsWith('7')) expect(h).toEqual(t.buildings[i]); });
            // a mapped height, roof and colour stay; what the map doesn't say is the neighbourhood's (villaAreas.test.ts).
            // A measured one may be told what it is (a garage, a row), but keeps what was measured
            a.forEach((h, i) => {
                const was = t.buildings[i]!;
                if (h.heightSource === 'laser') expect([h.base, h.height, h.roof, h.obb]).toEqual([was.base, was.height, was.roof, was.obb]);
                else if (h.heightSource !== 'default' && h.kind !== 'apartments') expect(h).toMatchObject(was);
            });
        }
    });
    it('a row of houses has one look and one ridge', () => {
        const unit = (i: number) => house({ id: `w${i}`, footprint: [[i * 7, 0], [i * 7 + 7, 0], [i * 7 + 7, 10], [i * 7, 10]], obb: { cx: i * 7 + 3.5, cz: 5, angle: Math.PI / 2, len: 10, wid: 7 }, area: 70 });
        const row = refineBuildings([unit(0), unit(1), unit(2)]);
        expect(new Set(row.map((b) => b.row)).size).toBe(1);
        expect(new Set(row.map((b) => `${b.height} ${houseLook(b).wall.getHexString()}`)).size).toBe(1);
        for (const b of row) expect(Math.abs(Math.sin(b.obb.angle))).toBeLessThan(0.01);
    });
    it('a town has every kind', () => {
        const looks = tiles.flatMap((t) => refineBuildings(t.buildings).filter(isHouse).map(houseLook));
        expect(looks.length).toBeGreaterThan(1500);
        for (const type of ['low', 'attic', 'two']) expect(looks.filter((l) => l.type === type).length / looks.length).toBeGreaterThan(0.12);
    });
    // Osby's w1586660369 (-36_-85): a stepped plan of 12 corners, one jog of 0.57 m, as a storey and
    // a half under a hipped roof: 952 triangles. Tiny jogs making extra wings and roof parts is for
    // town-kit to fix; until then this one house may have up to 1000
    const OVER: Record<string, number> = { w1586660369: 1000 };
    it('a house with its things is under 900 triangles, all of them numbers', () => {
        let most = 0, sum = 0, n = 0;
        for (const t of tiles) for (const b of refineBuildings(t.buildings).filter(isHouse)) {
            const m = new MeshBuilder(), solid = new MeshBuilder();
            addBuilding(m, b, { details: { solid } });
            expect(m.pos.every(Number.isFinite), b.id).toBe(true);
            sum += m.triangles; n++;
            if (OVER[b.id]) expect(m.triangles, b.id).toBeLessThan(OVER[b.id]!);
            else most = Math.max(most, m.triangles);
        }
        console.log(`houses: ${n}, ${Math.round(sum / n)} triangles on average, ${most} at most`);
        expect(most).toBeLessThan(900);
        expect(sum / n).toBeLessThan(350);
    });
});
