// A roof lies a little over the walls it stands on (town-kit's roofs.ts SKIN): in one plane with them their tops came through it.
import { describe, expect, it } from 'vitest';
import { MeshBuilder, addBuilding, type GenBuilding } from '@elmhood/town-kit';

const house = (shape: string): GenBuilding => ({
    id: 'w1', kind: 'house', footprint: [[0, 0], [16, 0], [16, 9], [0, 9]], base: 10, ground: 10, height: 3, levels: 1, roof: { shape, height: 3.4 }, heightSource: 'laser', roofSeen: true, rect: 1,
    obb: { cx: 8, cz: 4.5, angle: 0, len: 16, wid: 9 }, area: 144, front: 180, chimney: false, dormers: 0,
});
/** The highest thing drawn over a place, but for what stands up. */
function topAt(b: GenBuilding, x: number, z: number) {
    const m = new MeshBuilder();
    addBuilding(m, b, { street: [8, 40] });
    const g = m.geometry(), p = g.getAttribute('position')!, at = g.index!;
    let top = -Infinity;
    for (let t = 0; t < at.count; t += 3) {
        const [a, c, d] = [0, 1, 2].map((k) => { const v = at.getX(t + k); return [p.getX(v), p.getY(v), p.getZ(v)]; }) as [number[], number[], number[]];
        const den = (c[2]! - d[2]!) * (a[0]! - d[0]!) + (d[0]! - c[0]!) * (a[2]! - d[2]!);
        if (Math.abs(den) < 1e-4) continue;
        const u = ((c[2]! - d[2]!) * (x - d[0]!) + (d[0]! - c[0]!) * (z - d[2]!)) / den, w = ((d[2]! - a[2]!) * (x - d[0]!) + (a[0]! - d[0]!) * (z - d[2]!)) / den;
        if (u >= -1e-6 && w >= -1e-6 && u + w <= 1 + 1e-6) top = Math.max(top, u * a[1]! + w * c[1]! + (1 - u - w) * d[1]!);
    }
    return top;
}

describe('a roof over its walls', () => {
    it.each(['gabled', 'gambrel', 'hipped'])('%s: clear of the walls\' tops, along the eaves', (shape) => {
        for (const z of [0, 9]) for (const x of [3.3, 7.7, 12.1]) {
            expect(topAt(house(shape), x, z) - 13).toBeGreaterThan(0.015);
            expect(topAt(house(shape), x, z) - 13).toBeLessThan(0.05);
        }
    });
});
