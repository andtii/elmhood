// Cutting a bank at every terrain diagonal leaves many extra corners along
// straight slopes. Fold them onto an adjacent corner in the worker, never
// moving an original vertex or a point on the edge shared with another cell.
export function thinCut(pos: number[], index: Uint32Array, bedStart: number, grid: number, step: number, error: number) {
    const faces = new Map<number, Set<number>>();
    const x = (v: number) => pos[v * 3]!, y = (v: number) => pos[v * 3 + 1]!, z = (v: number) => pos[v * 3 + 2]!;
    const size = step * (grid - 1), original = grid * grid;
    const add = (v: number, i: number) => {
        if (v < original) return;
        const u = x(v) - x(0), w = z(v) - z(0);
        if (u < 1e-6 || u > size - 1e-6 || w < 1e-6 || w > size - 1e-6) return;
        const list = faces.get(v);
        if (list) list.add(i); else faces.set(v, new Set([i]));
    };
    for (let i = 0; i < index.length; i++) add(index[i]!, i - i % 3);
    const area = (a: number, b: number, c: number) => (z(b) - z(a)) * (x(c) - x(a)) - (x(b) - x(a)) * (z(c) - z(a));
    const ring = new Map<number, number>();
    const corner = (i: number, v: number) => index[i] === v ? 0 : index[i + 1] === v ? 1 : 2;
    for (const [v, list] of faces) {
        ring.clear();
        let dry = false;
        // The opposite edges of the incident faces form an ordered loop.
        for (const i of list) {
            const j = corner(i, v);
            if (i < bedStart) dry = true;
            ring.set(index[i + (j + 1) % 3]!, index[i + (j + 2) % 3]!);
        }
        if (ring.size !== list.size || ring.size < 3) continue;
        // Keep the plain terrain within 7 mm per fold of its original planes (also under roads).
        const tolerance = dry ? .007 : error;
        // Only a closed fan can be replaced without opening a seam.
        let closed = true;
        for (const b of ring.values()) if (!ring.has(b)) { closed = false; break; }
        if (!closed) continue;
        let to = -1, best = step * step;
        for (const w of ring.keys()) {
            const distance = (x(w) - x(v)) ** 2 + (z(w) - z(v)) ** 2;
            if (distance >= best) continue;
            let safe = true;
            for (const [a, b] of ring) {
                if (a === w || b === w) continue;
                // Keep the winding and compare the old and new planes at the
                // removed point. They agree along their common edge a-b.
                const d = area(w, a, b);
                if (d < 1e-7 || Math.abs((y(v) - y(w)) * d - (y(a) - y(w)) * area(w, v, b)
                    - (y(b) - y(w)) * area(w, a, v)) > tolerance * d) { safe = false; break; }
            }
            if (safe) { best = distance; to = w; }
        }
        if (to < 0) continue;
        for (const i of list) {
            const j = corner(i, v);
            const a = index[i + (j + 1) % 3]!, b = index[i + (j + 2) % 3]!;
            if (a === to || b === to) {
                faces.get(a)?.delete(i); faces.get(b)?.delete(i);
                index[i] = index[i + 1] = index[i + 2] = 0;
            } else {
                index[i + j] = to;
                faces.get(to)?.add(i);
            }
        }
    }
    let n = 0, start = 0;
    for (let i = 0; i < index.length; i += 3) {
        if (i === bedStart) start = n;
        if (index[i] === index[i + 1]) continue;
        for (let j = 0; j < 3; j++) index[n++] = index[i + j]!;
    }
    return { index: index.slice(0, n), bedStart: bedStart === index.length ? n : start };
}
