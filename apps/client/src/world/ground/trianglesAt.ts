// The triangles of a mesh that may lie over a place, for the tests that look at every one of a tile's: sorted into
// squares once, instead of going through them all for each place.

/** `size` (m): the squares' side. The answer is where the triangles' indices begin in `idx`, those whose box reaches the place's square. */
export function trianglesAt(pos: ArrayLike<number>, idx: ArrayLike<number>, size = 4): (x: number, z: number) => readonly number[] {
    const squares = new Map<number, number[]>(), none: number[] = [], EDGE = 0.05;
    const key = (a: number, b: number) => (a + 32768) * 65536 + b + 32768;
    for (let k = 0; k + 2 < idx.length; k += 3) {
        const a = idx[k]! * 3, b = idx[k + 1]! * 3, c = idx[k + 2]! * 3;
        const x0 = Math.floor((Math.min(pos[a]!, pos[b]!, pos[c]!) - EDGE) / size), x1 = Math.floor((Math.max(pos[a]!, pos[b]!, pos[c]!) + EDGE) / size);
        const z0 = Math.floor((Math.min(pos[a + 2]!, pos[b + 2]!, pos[c + 2]!) - EDGE) / size), z1 = Math.floor((Math.max(pos[a + 2]!, pos[b + 2]!, pos[c + 2]!) + EDGE) / size);
        for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const q = key(i, j), l = squares.get(q); if (l) l.push(k); else squares.set(q, [k]); }
    }
    return (x, z) => squares.get(key(Math.floor(x / size), Math.floor(z / size))) ?? none;
}

/** Height on a triangle, or null outside it. a, b and c are offsets in xyz. */
export function triangleY(v: ArrayLike<number>, a: number, b: number, c: number, x: number, z: number, tolerance = 1e-4) {
    const ax = v[a]!, az = v[a + 2]!, bx = v[b]!, bz = v[b + 2]!, cx = v[c]!, cz = v[c + 2]!;
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-7) return null;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, w = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
    if (u < -tolerance || w < -tolerance || u + w > 1 + tolerance) return null;
    return u * v[a + 1]! + w * v[b + 1]! + (1 - u - w) * v[c + 1]!;
}

/** Lookup for a cut below a grid, using the same triangles that carry feet. */
export function bedOf(pos: Float32Array, idx: Uint32Array) {
    const near = trianglesAt(pos, idx);
    return (x: number, z: number) => {
        const list = near(x, z);
        for (let j = 0; j < list.length; j++) {
            const i = list[j]!, y = triangleY(pos, idx[i]! * 3, idx[i + 1]! * 3, idx[i + 2]! * 3, x, z);
            if (y != null) return y;
        }
        return null;
    };
}
