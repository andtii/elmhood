// A home's windows that a building against its wall would cut through aren't drawn (town-kit's cut-windows.ts).
import { describe, expect, it } from 'vitest';
import { FacadeStyle, MeshBuilder, addBuilding, bayWidth, buildingFacade, cutWindows, type GenBuilding, type XZ } from '@elmhood/town-kit';

const RING: XZ[] = [[0, 0], [16, 0], [16, 9], [0, 9]], STYLE = FacadeStyle.House;
/** a garage by the south wall (z 9), from x0 to x1 */
const garage = (x0: number, x1: number) => (x: number, z: number) => x > x0 && x < x1 && z > 8.8 && z < 14;
const home: GenBuilding = { id: 'w1', kind: 'house', footprint: RING, base: 10, ground: 9.8, height: 5.6, levels: 2, roof: { shape: 'gabled', height: 3 }, heightSource: 'laser', rect: 1, obb: { cx: 8, cz: 4.5, angle: 0, len: 16, wid: 9 }, area: 144 };
const bays = Math.floor(16 / bayWidth(STYLE) + 0.5), bay = 16 / bays;

describe('windows a neighbour\'s wall would cut', () => {
    it('are the bays it ends in, whichever way the ring goes; not one wholly behind it, nor one beside it', () => {
        // (the south wall runs from x 16 to x 0)
        const mid = 16 - 1.5 * bay, to = (a: number) => a.toFixed(3);
        for (const ring of [RING, [...RING].reverse()]) {
            const cut = [...cutWindows(ring, STYLE, garage(mid, 16)).values()].flat();
            expect(cut).toHaveLength(1);
            expect(to(cut[0]![1] - cut[0]![0])).toBe(to(bay));
        }
        expect([...cutWindows(RING, STYLE, garage(mid, 16))]).toEqual([[2, [[bay, 2 * bay]]]]);
        expect(cutWindows(RING, STYLE, garage(16 - bay, 16)).size).toBe(0);
        expect(cutWindows(RING, STYLE, () => false).size).toBe(0);
    });
    it('keep the front door\'s bay, and a wall whose openings were seen', () => {
        const by = garage(16 - 1.5 * bay, 16);
        expect(cutWindows(RING, STYLE, by, { edge: 2, at: 1.5 * bay }).size).toBe(0);
        expect(cutWindows(RING, STYLE, by, undefined, new Set([2])).size).toBe(0);
    });
    it('leave the wall whole, its plinth too, and the storey over them its windows', () => {
        const opts = { street: [8, -40] as XZ, noRoof: true }, sw = buildingFacade(home, opts)!.style;
        const n = Math.max(1, Math.floor(16 / bayWidth(sw) + 0.5)), against = garage(16 - (1.5 * 16) / n, 16);
        const area = (o: object) => {
            const m = new MeshBuilder();
            addBuilding(m, home, { ...opts, ...o });
            const g = m.geometry(), p = g.getAttribute('position')!, facade = g.getAttribute('facadeA')!, at = g.index!;
            let all = 0, bare = 0, high = 0;
            for (let t = 0; t < at.count; t += 3) {
                const [a, b, c] = [0, 1, 2].map((k) => at.getX(t + k)) as [number, number, number];
                if (![a, b, c].every((v) => Math.abs(p.getZ(v) - 9) < 1e-3)) continue;
                const s = Math.abs((p.getX(b) - p.getX(a)) * (p.getY(c) - p.getY(a)) - (p.getX(c) - p.getX(a)) * (p.getY(b) - p.getY(a))) / 2;
                all += s;
                expect(facade.getZ(a)).toBeCloseTo(16, 3); // (below nothing: a gable, without a plinth)
                if (facade.getW(a) === -2) { bare += s; high = Math.max(high, p.getY(a), p.getY(b), p.getY(c)); }
            }
            return { all, bare, high };
        };
        const before = area({}), after = area({ against });
        expect(before.bare).toBe(0);
        expect(after.all).toBeCloseTo(before.all, 2);
        expect(after.bare).toBeGreaterThan(3);
        expect(after.high).toBeLessThan(home.base + home.height - 1);
    });
});
