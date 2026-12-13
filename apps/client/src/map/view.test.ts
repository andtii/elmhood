import { describe, expect, it } from 'vitest';
import { MAX_SCALE, clampView, facing, fitScale, panBy, pick, toScreen, toWorld, visible, zoomAt, type MapView } from './view.ts';

const town = { minX: -2000, minZ: -3250, maxX: 2000, maxZ: 2500 };
const v: MapView = { cx: 74, cz: -60, scale: 0.5, w: 400, h: 300 };

describe('town map view', () => {
    it('puts the centre in the middle, north up, east right', () => {
        expect(toScreen(v, 74, -60)).toEqual([200, 150]);
        expect(toScreen(v, 74, -160)[1]).toBe(100); // 100 m north: up
        expect(toScreen(v, 174, -60)[0]).toBe(250); // 100 m east: right
    });

    it('turns screen points back into the same world points', () => {
        for (const [x, z] of [[0, 0], [-1234.5, 987.25], [1999, -3249]]) {
            const [sx, sy] = toScreen(v, x, z);
            const [x2, z2] = toWorld(v, sx, sy);
            expect(x2).toBeCloseTo(x, 9);
            expect(z2).toBeCloseTo(z, 9);
        }
    });

    it('zooms about the finger: the point under it stays', () => {
        const before = toWorld(v, 50, 70);
        const z = zoomAt(v, 2, 50, 70, town);
        expect(z.scale).toBe(1);
        const after = toWorld(z, 50, 70);
        expect(after[0]).toBeCloseTo(before[0], 9);
        expect(after[1]).toBeCloseTo(before[1], 9);
    });

    it('zooms no closer than MAX_SCALE and no farther than the whole town', () => {
        expect(zoomAt(v, 1000, 200, 150, town).scale).toBe(MAX_SCALE);
        const far = zoomAt(v, 0.0001, 200, 150, town);
        expect(far.scale).toBeCloseTo(fitScale(v, town) * 0.9, 9);
        const b = visible({ ...far, cx: 0, cz: -375 });
        expect(b.maxX - b.minX).toBeGreaterThanOrEqual(4000);
    });

    it('pans with the drag and keeps the screen on the map', () => {
        const p = panBy(v, 100, -50, town);
        expect(p.cx).toBe(74 - 200);
        expect(p.cz).toBe(-60 + 100);
        const r = panBy(v, -1e7, 0, town);
        expect(r.cx + r.w / 2 / r.scale).toBe(2000);                   // the east edge of the screen at the map's
        const n = clampView({ ...v, cz: -1e6 }, town);
        expect(n.cz - n.h / 2 / n.scale).toBe(-3250);                   // the north edge at the map's
    });

    it('draws facing as the game moves: yaw 0 up, yaw π/2 left (west)', () => {
        const [ux, uy] = facing(0);
        expect(ux).toBeCloseTo(0, 9); expect(uy).toBe(-1);
        const [wx, wy] = facing(Math.PI / 2);
        expect(wx).toBe(-1); expect(wy).toBeCloseTo(0, 9);
    });

    it('picks the nearest player within reach of a tap', () => {
        const pts = [{ id: 1, sx: 10, sy: 10 }, { id: 2, sx: 20, sy: 10 }];
        expect(pick(pts, 14, 10, 12)).toBe(1);
        expect(pick(pts, 17, 10, 12)).toBe(2);
        expect(pick(pts, 100, 100, 12)).toBe(-1);
    });
});
