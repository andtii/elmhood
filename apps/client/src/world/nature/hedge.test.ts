// A clipped hedge: every face of it seen from outside, no gap between its pieces, and no more triangles than a box's.
import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { addBarriers } from './barrierGeo.ts';
import { Geo } from './geo.ts';

it('a hedge faces out all round, its pieces meet, and it costs what a box did', () => {
    const grid = { step: 50, n: 3, origin: [-50, -50], heights: Array(9).fill(10) } as never, g = new Geo(), col = { v: [], i: [] };
    addBarriers(grid, [{ id: 'h', kind: 'hedge', h: 1.4, pts: [[0, 0], [6, 2]] } as never], g, new Geo(), col, 1.6);
    const p = (i: number) => new Vector3(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]), axis = new Vector3(6, 0, 2).normalize();
    let out = 0;
    for (let t = 0; t < g.idx.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => p(g.idx[t + k]!)) as [Vector3, Vector3, Vector3], n = b.clone().sub(a).cross(c.clone().sub(a));
        // from the hedge's middle line out to the face
        const m = a.clone().add(b).add(c).divideScalar(3), k = Math.min(5.8, Math.max(0.5, m.dot(axis)));
        if (n.dot(m.clone().sub(axis.clone().multiplyScalar(k).setY(10.6))) > 0) out++;
        for (const i of [0, 1, 2]) expect(new Vector3(g.nor[g.idx[t + i]! * 3], g.nor[g.idx[t + i]! * 3 + 1], g.nor[g.idx[t + i]! * 3 + 2]).dot(n)).toBeGreaterThan(0);
    }
    expect(out).toBe(g.idx.length / 3);
    expect(g.idx.length / 3).toBe(4 * 6 + 4);   // four pieces of three faces, and two ends
    // each corner within it lies in two pieces
    const at = new Map<string, number>();
    for (let i = 0; i < g.count; i++) { const k = p(i).toArray().map((v) => v.toFixed(3)).join(); at.set(k, (at.get(k) ?? 0) + 1); }
    expect(at.size).toBe(5 * 4);
});
