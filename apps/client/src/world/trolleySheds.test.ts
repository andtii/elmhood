// The small buildings in the big shops' car parks are trolley shelters, not garden sheds (town-kit's trolley-sheds.ts).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MeshBuilder, addBuilding, applyLooks, coloursOf, isHouse, refineBuildings, trolleySheds, type GenBuilding, type GenTile, type XZ } from '@elmhood/town-kit';

const ring = (x: number, z: number, l: number, w: number): XZ[] => [[x, z], [x + l, z], [x + l, z + w], [x, z + w]];
const box = (id: string, kind: string, x: number, z: number, l: number, w: number): GenBuilding => ({
    id, kind, footprint: ring(x, z, l, w), base: 100.1, ground: 100, height: 2.6, levels: 1, roof: { shape: 'gabled', height: 0.7 }, heightSource: 'default',
    rect: 1, obb: { cx: x + l / 2, cz: z + w / 2, angle: 0, len: l, wid: w }, area: l * w,
});
const shop = box('w1', 'retail', 0, 0, 60, 30), lot = [{ id: 'p', kind: 'parking', ring: ring(0, 35, 60, 40) }] as GenTile['areas'];
const kind = (b: GenBuilding, areas = lot, more = [shop]) => refineBuildings(trolleySheds([...more, b], areas)).at(-1)!.kind;
const shed = box('lm1_2', 'shed', 20, 50, 10.1, 2.3);

describe('a trolley shelter', () => {
    it('is a small building of one of their sizes in a shop\'s car park, and nothing else', () => {
        expect([kind(shed), kind(box('lm1_2', 'yes', 20, 50, 5.1, 2.3))]).toEqual(['trolleys', 'trolleys']);
        const others: [string, string][] = [
            ['another size', kind(box('lm1_2', 'shed', 20, 50, 7, 2.3))], ['wider', kind(box('lm1_2', 'shed', 20, 50, 10.1, 3))], ['OpenStreetMap\'s own', kind({ ...shed, id: 'w2' })],
            ['no car park', kind(shed, [])], ['no shop', kind(shed, lot, [])], ['a house by the car park', kind(shed, lot, [{ ...shop, kind: 'house' }])],
        ];
        for (const [why, k] of others) expect(k, why).toBe('shed');
        // what was seen (looks.ts) wins
        expect(kind(applyLooks([shed], { lm1_2: { wall: '#8d2f25', plain: true } })[0]!)).toBe('shed');
    });
    it('is drawn as one, solid where its sides and its trolleys are, without a door; a grey box far off', () => {
        const b = { ...shed, kind: 'trolleys' }, m = new MeshBuilder(), solid = new MeshBuilder(), extra = new MeshBuilder();
        addBuilding(m, b, { groundAt: () => 100, details: { solid: extra, site: {} } });
        addBuilding(solid, b, { groundAt: () => 100 });
        expect(extra.triangles).toBe(0);
        const p = m.geometry().getAttribute('position')!, t = solid.trimesh()!, at = (k: number) => Array.from({ length: p.count }, (_, i) => p.getComponent(i, k));
        expect([Math.min(...at(0)), Math.max(...at(0)), Math.min(...at(2)), Math.max(...at(2))].map((v) => Math.round(v * 10) / 10)).toEqual([20, 30.1, 50, 52.3]);
        expect(Math.max(...at(1))).toBeCloseTo(102.35, 1);
        // its long sides are shut down to the ground, both ends open
        const shut = (x: number, z: number) => at(0).some((_, i) => Math.abs(p.getX(i) - x) < 0.1 && Math.abs(p.getZ(i) - z) < 0.1 && p.getY(i) < 100.05);
        expect([shut(20, 50), shut(30.1, 50), shut(20, 52.3), shut(20, 51.15), shut(30.1, 51.15)]).toEqual([true, true, true, false, false]);
        expect(t.vertices.length).toBeGreaterThan(0);
        expect(isHouse(b)).toBe(false);
        expect(coloursOf(b).wall.getHSL({ h: 0, s: 0, l: 0 }).s).toBeLessThan(0.1);
    });
    it('stands ten times in the town, all by Handelsplatsen and IKEA', () => {
        const root = resolve(import.meta.dirname, '../../../../town/tiles'), found = readdirSync(root).filter((d) => existsSync(join(root, d, 'tile.gen.json'))).flatMap((d) => {
            const t = JSON.parse(readFileSync(join(root, d, 'tile.gen.json'), 'utf8')) as GenTile;
            return trolleySheds(t.buildings, t.areas).filter((b) => b.kind === 'trolleys').map(() => d);
        });
        expect(found).toEqual([...Array(5).fill('+5_+0'), '+5_-1', '+5_-1', '+6_+0', '+6_+0', '+6_-1']);
    });
});
