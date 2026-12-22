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
