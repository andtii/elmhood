// An area cut at its tile's edge goes on in the next tile. It is stamped some way out past the edge, so no kerb runs
// across it there, and its sides go on the way they came: pushed straight out, a slanting side bent already inside the
// tile, another way on each side of the edge, and a wedge of the ground showed between. Pure, tested.
import type { XZ } from '@elmhood/protocol';

type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };
/** So far past the edge (m). */
const OUT = 5;
/** A side that nearly follows the edge is taken to leave it at least this steeply (outwards per metre). */
const STEEP = 0.1;

export function onward(ring: readonly XZ[], b: Bounds): XZ[] {
    const sides: { on: (p: XZ) => boolean; out: XZ }[] = [
        { on: (p) => Math.abs(p[0] - b.minX) < 0.01, out: [-1, 0] }, { on: (p) => Math.abs(p[0] - b.maxX) < 0.01, out: [1, 0] },
        { on: (p) => Math.abs(p[1] - b.minZ) < 0.01, out: [0, -1] }, { on: (p) => Math.abs(p[1] - b.maxZ) < 0.01, out: [0, 1] },
    ];
    /** the tile's edge that the stretch from p to q lies along */
    const along = (p: XZ, q: XZ) => sides.find((s) => s.on(p) && s.on(q));
    /** p, on the edge, moved `far` out the way the side from `from` came */
    const go = (from: XZ, p: XZ, out: XZ, far = OUT): XZ => {
        const dx = p[0] - from[0], dz = p[1] - from[1], l = Math.hypot(dx, dz) || 1, o = Math.max(STEEP, (dx * out[0] + dz * out[1]) / l);
        const side = (dx * -out[1] + dz * out[0]) / l / o;
        return [p[0] + (out[0] - out[1] * side) * far, p[1] + (out[1] + out[0] * side) * far];
    };
    const n = ring.length, res: XZ[] = [];
    for (let i = 0; i < n; i++) {
        const prev = ring[(i + n - 1) % n]!, p = ring[i]!, next = ring[(i + 1) % n]!, came = along(prev, p), goes = along(p, next);
        if (came && goes) res.push([p[0] + (came === goes ? came.out[0] : came.out[0] + goes.out[0]) * OUT, p[1] + (came === goes ? came.out[1] : came.out[1] + goes.out[1]) * OUT]);
        else if (goes) {
            res.push(p);
            const after = ring[(i + 2) % n]!;
            if (along(next, after)) { res.push(go(prev, p, goes.out)); continue; }
            // both sides of the cut: where they would meet before they are so far out, the area ends there
            const a = go(prev, p, goes.out), c = go(after, next, goes.out), L = Math.hypot(next[0] - p[0], next[1] - p[1]) || 1;
            const left = ((c[0] - a[0]) * (next[0] - p[0]) + (c[1] - a[1]) * (next[1] - p[1])) / L, far = left < 0 ? (OUT * L) / (L - left) : OUT;
            res.push(go(prev, p, goes.out, far), go(after, next, goes.out, far), next);
        } else if (came) {
            // its twin, the stretch's other end, has put this one down already, but not one that comes round a corner
            if (along(ring[(i + n - 2) % n]!, prev)) res.push(go(next, p, came.out), p);
        } else res.push(p);
    }
    return res;
}
