// The heights of meshes at a point: of the ground as it is drawn, of what is made by hand (handSteps.ts), and for the town
// audit's rules (tools/scripts). Pure.

export type Mesh = { position: ArrayLike<number>; index: ArrayLike<number> };

/** Hands on a triangle's box and its height at a point (null outside it), unless it stands upright. */
export function triangle(p: ArrayLike<number>, a: number, b: number, c: number, f: (x0: number, z0: number, x1: number, z1: number, y: (x: number, z: number) => number | null) => void) {
    const ax = p[a]!, az = p[a + 2]!, bx = p[b]!, bz = p[b + 2]!, cx = p[c]!, cz = p[c + 2]!, d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-7) return;
    f(Math.min(ax, bx, cx), Math.min(az, bz, cz), Math.max(ax, bx, cx), Math.max(az, bz, cz), (x, z) => {
        const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
        return u < -1e-4 || v < -1e-4 || u + v > 1.0001 ? null : u * p[a + 1]! + v * p[b + 1]! + (1 - u - v) * p[c + 1]!;
    });
}

/** Meshes one asks for their height at many places. */
export class Heights {
    private readonly cells = new Map<number, ((x: number, z: number) => number | null)[]>();
    private readonly size = 2;
    private key(i: number, j: number) { return i * 100003 + j; }
    /** Lays a mesh down (`only`: what of it lies within `r` metres of (x, z)). */
    add({ position, index }: Mesh, only?: { x: number; z: number; r: number }): this {
        for (let t = 0; t < index.length; t += 3) {
            const a = index[t]! * 3, b = index[t + 1]! * 3, c = index[t + 2]! * 3;
            if (only) {
                const { x, z, r } = only, [ax, bx, cx, az, bz, cz] = [position[a]! - x, position[b]! - x, position[c]! - x, position[a + 2]! - z, position[b + 2]! - z, position[c + 2]! - z];
                if ((ax > r && bx > r && cx > r) || (ax < -r && bx < -r && cx < -r) || (az > r && bz > r && cz > r) || (az < -r && bz < -r && cz < -r)) continue;
            }
            triangle(position, a, b, c, (x0, z0, x1, z1, y) => {
                for (let i = Math.floor(x0 / this.size); i <= Math.floor(x1 / this.size); i++) for (let j = Math.floor(z0 / this.size); j <= Math.floor(z1 / this.size); j++) {
                    const k = this.key(i, j), l = this.cells.get(k);
                    if (l) l.push(y); else this.cells.set(k, [y]);
                }
            });
        }
        return this;
    }
    /** The highest at (x, z) that is no higher than `most`; -Infinity where there is none. */
    top(x: number, z: number, most = Infinity): number {
        let top = -Infinity;
        for (const y of this.cells.get(this.key(Math.floor(x / this.size), Math.floor(z / this.size))) ?? []) { const h = y(x, z); if (h !== null && h <= most && h > top) top = h; }
        return top;
    }
}
