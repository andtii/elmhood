// What one stands on is what one sees (issue #839): in every tile with a tunnel, a ramp or a bridge the solid
// ground doesn't lie over the drawn ground (one would hover), and has no hole beside a trench.
import { expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import type { GenTile } from '@elmhood/town-kit';
import type { Packed } from '../packed.ts';
import { workTile } from '../tileWork.ts';
import { cutDist } from './surf.ts';

const DIR = '../../town/tiles', STEP = 0.5, N = 250 / STEP, NONE = -1e9;
type Tris = { v: ArrayLike<number>; i: ArrayLike<number> };

/** The highest of what is no steeper than 45 degrees over each point, every half metre of the tile. */
function tops(meshes: readonly Tris[], x0: number, z0: number): Float32Array {
    const top = new Float32Array(N * N).fill(NONE);
    for (const { v, i } of meshes) for (let k = 0; k + 2 < i.length; k += 3) {
        const [a, b, c] = [i[k]! * 3, i[k + 1]! * 3, i[k + 2]! * 3];
        const ax = v[a]! - x0, az = v[a + 2]! - z0, bx = v[b]! - x0 - ax, bz = v[b + 2]! - z0 - az, cx = v[c]! - x0 - ax, cz = v[c + 2]! - z0 - az;
        const by = v[b + 1]! - v[a + 1]!, cy = v[c + 1]! - v[a + 1]!, d = bx * cz - bz * cx;
        if (Math.abs(d) < 1e-7 || Math.abs(d) < 0.7 * Math.hypot(by * cz - bz * cy, d, bx * cy - by * cx)) continue;
        const from = (p: number, q: number, r: number) => Math.max(0, Math.ceil((p + Math.min(0, q, r)) / STEP - 0.5)), to = (p: number, q: number, r: number) => Math.min(N - 1, Math.floor((p + Math.max(0, q, r)) / STEP - 0.5));
        for (let n = from(az, bz, cz), n1 = to(az, bz, cz); n <= n1; n++) for (let m = from(ax, bx, cx), m1 = to(ax, bx, cx); m <= m1; m++) {
            const x = (m + 0.5) * STEP - ax, z = (n + 0.5) * STEP - az, p = (x * cz - z * cx) / d, q = (bx * z - bz * x) / d;
            if (p < -1e-6 || q < -1e-6 || p + q > 1 + 1e-6) continue;
            const y = v[a + 1]! + p * by + q * cy, o = n * N + m;
            if (y > top[o]!) top[o] = y;
        }
    }
    return top;
}

const graded = readdirSync(DIR).flatMap((id) => {
    const text = (() => { try { return readFileSync(`${DIR}/${id}/tile.gen.json`, 'utf8'); } catch { return ''; } })();
    return text.includes('"h":[') ? [JSON.parse(text) as GenTile] : [];
});

it('the solid ground is the drawn one', () => {
    expect(graded.length).toBeGreaterThan(20);
    const wrong: string[] = [];
    for (const t of graded) {
        const w = workTile({ tile: t, hand: t.buildings.map((b) => b.id), shops: [], gardens: false });
        const { minX: x0, minZ: z0 } = t.bounds;
        const drawn = (...l: (Packed | null)[]) => tops(l.flatMap((p) => (p ? [{ v: p.attributes.position!.array, i: p.index! }] : [])), x0, z0);
        const land = drawn(w.terrain), seen = drawn(w.terrain, w.surface, w.structures);
        const solid = tops(w.colliders.slice(0, w.groundPieces).map((c) => ({ v: c.vertices, i: c.indices })), x0, z0);
        let over = 0, holes = 0, worst = 0, at = '';
        for (let o = 0; o < N * N; o++) {
            const x = x0 + ((o % N) + 0.5) * STEP, z = z0 + (Math.floor(o / N) + 0.5) * STEP;
            const d = solid[o]! - seen[o]!, hole = solid[o]! < land[o]! - 0.06 && !w.cuts.some((c) => cutDist(c, x, z) < 0.3);
            if (hole) holes++; else if (d > 0.08) over++; else continue;
            if (hole ? !(worst < 0) : d > worst && !holes) { worst = hole ? -1 : d; at = `${x}, ${z}`; }
        }
        if (over + holes) wrong.push(`${t.id}: solid over the drawn ground on ${over * STEP * STEP} m2 (up to ${Math.max(0, worst).toFixed(2)} m), holes in it on ${holes * STEP * STEP} m2, such as at ${at}`);
    }
    expect(wrong).toEqual([]);
}, 120_000);
