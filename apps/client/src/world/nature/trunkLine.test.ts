import { describe, expect, it } from 'vitest';
import type { BufferGeometry } from 'three';
import { bareModel } from './bare.ts';
import type { Species } from './placement.ts';
import { speciesModels } from './species.ts';
import { ROOTS_OUT, ROOTS_UP, TRUNK_LINES, trunkAt, trunkOf } from './trunkLine.ts';

/** How far out from (x, z) the outermost of `g` lies `y` up, towards (dx, dz), within `most`. */
function reach(g: BufferGeometry, x: number, y: number, z: number, dx: number, dz: number, most: number) {
    const p = g.getAttribute('position'), index = g.getIndex()!;
    let far = 0;
    for (let i = 0; i < index.count; i += 3) {
        // where the triangle crosses the level, and there the ray
        const at: [number, number][] = [];
        for (let k = 0; k < 3; k++) {
            const a = index.getX(i + k), b = index.getX(i + ((k + 1) % 3)), ya = p.getY(a) - y, yb = p.getY(b) - y;
            if ((ya < 0) === (yb < 0)) continue;
            const u = ya / (ya - yb);
            at.push([p.getX(a) + (p.getX(b) - p.getX(a)) * u - x, p.getZ(a) + (p.getZ(b) - p.getZ(a)) * u - z]);
        }
        if (at.length < 2) continue;
        const [[ax, az], [bx, bz]] = at as [[number, number], [number, number]], sa = ax * dz - az * dx, sb = bx * dz - bz * dx;
        if ((sa < 0) === (sb < 0)) continue;
        const u = sa / (sa - sb), d = (ax + (bx - ax) * u) * dx + (az + (bz - az) * u) * dz;
        if (d > far && d < most) far = d;
    }
    return far;
}

describe("the trunks' lines", () => {
    const all = Object.entries(TRUNK_LINES).flatMap(([sp, l]) => [[`${sp} in leaf`, speciesModels()[sp as Species].trunk, l!.leaf] as const, ...(l!.bare ? [[`${sp} bare`, bareModel(sp)!.wood, l!.bare] as const] : [])]);
    it.each(all)('%s: is where the model has its trunk, over the roots, and no root reaches farther than said', (_, g, line) => {
        const o: [number, number, number] = [0, 0, 0];
        for (let y = ROOTS_UP + 0.05; y < Math.min(2.6, line.at(-1)![0] * 0.7); y += 0.31) {
            trunkAt(line, y, o);
            const outs = Array.from({ length: 24 }, (_, i) => reach(g, o[0], y, o[1], Math.cos(i * 0.2618), Math.sin(i * 0.2618), o[2] * 1.6)), mean = outs.reduce((a, b) => a + b, 0) / 24;
            expect(Math.abs(mean - o[2]), `${y.toFixed(2)} m up: ${mean.toFixed(3)} for ${o[2].toFixed(3)}`).toBeLessThan(0.015 + o[2] * 0.08);
            for (const d of outs) expect(Math.abs(d - o[2]), `${y.toFixed(2)} m up`).toBeLessThan(0.02 + o[2] * 0.14);
        }
        for (let i = 0; i < 24; i++) expect(reach(g, 0, 0.06, 0, Math.cos(i * 0.2618), Math.sin(i * 0.2618), 3)).toBeLessThan(line[0]![3] * ROOTS_OUT + 0.02);
    });
    it('stand turned and sized as their tree', () => {
        const t = trunkOf({ sp: 'oak', x: 5, y: 0, z: 5, yaw: Math.PI / 2, s: 2, sy: 1.5, hsl: [0, 0, 0] }, false)!;
        expect(t[2]![0]).toBeCloseTo(3.65); expect(t[2]![1]).toBeCloseTo(0.04); expect(t[2]![2]).toBeCloseTo(-0.246); expect(t[2]![3]).toBeCloseTo(0.504);
        expect(trunkOf({ sp: 'spruce', x: 0, y: 0, z: 0, yaw: 0, s: 1, sy: 1, hsl: [0, 0, 0] }, false)).toBe(null);
    });
});
