import { describe, expect, it } from 'vitest';
import { inKommun, type Kommun } from '@elmhood/protocol';
import file from '../../../../town/kommun.gen.json';
import region from '../../../../town/region.json';
import { clipRing, mapBounds, shownPieces, straightest } from './kommun.ts';
import { clampView, fitScale, toScreen } from './view.ts';

const k = file as Kommun;
const at = (name: string) => region.towns.find((t) => t.name === name);

describe('Älmhults kommun\'s border', () => {
    it('has Älmhult, Diö and Liatorp inside, and Osby, Killeberg and Lönsboda outside', () => {
        // in numbers: the region's file has only the towns inside
        for (const [name, x, z] of [['Älmhult', 0, 0], ['Diö', 4760, -9160], ['Liatorp', 7920, -12490]] as const) expect(inKommun(k, x, z), name).toBe(true);
        for (const [name, x, z] of [['Osby', -8730, 19060], ['Killeberg', -2440, 8330], ['Lönsboda', 11320, 16860]] as const) expect(inKommun(k, x, z), name).toBe(false);
        expect(at('Diö')).toMatchObject({ x: 4760, z: -9160 });
        for (const t of region.towns) expect(inKommun(k, t.x, t.z), t.name).toBe(true);
    });
    it('is closed rings in whole metres, the box the file says, some 990 km² in all', () => {
        let area = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        const big = k.rings[0]!;
        for (let i = 0, j = big.length - 2; i < big.length; j = i, i += 2) {
            area += (big[j]! * big[i + 1]! - big[i]! * big[j + 1]!) / 2;
            x0 = Math.min(x0, big[i]!); x1 = Math.max(x1, big[i]!); z0 = Math.min(z0, big[i + 1]!); z1 = Math.max(z1, big[i + 1]!);
            expect(Number.isInteger(big[i]) && Number.isInteger(big[i + 1])).toBe(true);
        }
        expect([x0, z0, x1, z1]).toEqual([k.minX, k.minZ, k.maxX, k.maxZ]);
        expect(Math.abs(area) / 1e6).toBeGreaterThan(950);
        expect(Math.abs(area) / 1e6).toBeLessThan(1050);
    });
    it('fits whole on a phone and on a computer, zoomed out', () => {
        const b = mapBounds(region, k);
        for (const [w, h] of [[390, 844], [844, 390], [1280, 720]] as const) {
            const v = clampView({ cx: 0, cz: 0, scale: 0.0001, w, h }, b);
            expect(v.scale).toBeLessThan(fitScale(v, b));
            for (const [x, z] of [[k.minX, k.minZ], [k.maxX, k.maxZ]] as const) {
                const [sx, sy] = toScreen(v, x, z);
                expect(sx).toBeGreaterThan(0); expect(sx).toBeLessThan(w); expect(sy).toBeGreaterThan(0); expect(sy).toBeLessThan(h);
            }
        }
    });
});

describe('drawing it', () => {
    const box = { minX: 0, minZ: 0, maxX: 100, maxZ: 100 };
    const ring = [-50, 50, 50, 50, 50, 5000, -50, 5000];
    it('a ring is cut to the screen: what is left covers the same land there', () => {
        const c = clipRing(ring, box);
        for (let i = 0; i < c.length; i += 2) { expect(c[i]).toBeGreaterThanOrEqual(0); expect(c[i]).toBeLessThanOrEqual(100); expect(c[i + 1]).toBeGreaterThanOrEqual(0); expect(c[i + 1]).toBeLessThanOrEqual(100); }
        for (const [x, z] of [[25, 75], [25, 25], [75, 75]] as const) expect(inKommun({ rings: [c] }, x, z)).toBe(inKommun({ rings: [ring] }, x, z));
        expect(clipRing([200, 200, 300, 200, 300, 300], box)).toEqual([]);
    });
    it('only the pieces of the line on the screen are drawn, each knowing how far along it is', () => {
        expect(shownPieces(ring, box)).toEqual([{ from: 50, pts: [0, 50, 50, 50, 50, 100] }]);
        // a long edge right through the screen, with both its ends outside
        expect(shownPieces([-1000, 20, 1000, 20, 1000, 9000, -1000, 9000], box)).toEqual([{ from: 1000, pts: [0, 20, 100, 20] }]);
        expect(shownPieces([200, 200, 300, 200, 300, 300], box)).toEqual([]);
    });
    it('the name stands on a straight stretch, never upside down, off the towns\' names', () => {
        const line = [90, 20, 50, 20, 10, 20, 10, 80, 90, 80];
        const s = straightest(line, box, 60)!;
        expect(s.y).toBe(20); expect(Math.abs(s.angle)).toBeLessThan(0.01);
        expect(straightest(line, box, 60, [[0, 10, 100, 30]])!.y).toBe(80);
        expect(straightest(line, box, 300)).toBeNull();
    });
});
