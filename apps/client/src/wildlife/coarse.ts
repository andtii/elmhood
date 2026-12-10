// A coarse copy of a model, for far away: every vertex goes to the middle of those in its cube of
// `cell` metres, and triangles that end up with no area go. Non-indexed, with flat-shaded normals.
import { BufferGeometry, Float32BufferAttribute } from 'three';

export function coarse(g: BufferGeometry, cell: number): BufferGeometry {
    const src = g.index ? g.toNonIndexed() : g, p = src.attributes.position, c = src.attributes.color;
    const cubes = new Map<string, number>(), sum: number[][] = [], of: number[] = [];
    for (let i = 0; i < p.count; i++) {
        const k = `${Math.round(p.getX(i) / cell)},${Math.round(p.getY(i) / cell)},${Math.round(p.getZ(i) / cell)}`;
        let n = cubes.get(k);
        if (n === undefined) { cubes.set(k, n = sum.length); sum.push([0, 0, 0, 0]); }
        const s = sum[n]!;
        s[0]! += p.getX(i); s[1]! += p.getY(i); s[2]! += p.getZ(i); s[3]!++;
        of.push(n);
    }
    const pos: number[] = [], col: number[] = [], seen = new Set<string>();
    for (let t = 0; t < p.count; t += 3) {
        const [a, b, d] = [of[t]!, of[t + 1]!, of[t + 2]!];
        if (a === b || b === d || a === d) continue;
        // the same triangle of two overlapping parts, once
        const key = a < b && a < d ? `${a},${b},${d}` : b < d && b < a ? `${b},${d},${a}` : `${d},${a},${b}`;
        if (seen.has(key)) continue;
        seen.add(key);
        for (const n of [a, b, d]) { const s = sum[n]!; pos.push(s[0]! / s[3]!, s[1]! / s[3]!, s[2]! / s[3]!); }
        for (let i = 0; i < 3; i++) col.push(c.getX(t), c.getY(t), c.getZ(t));
    }
    const out = new BufferGeometry();
    out.setAttribute('position', new Float32BufferAttribute(pos, 3));
    out.setAttribute('color', new Float32BufferAttribute(col, 3));
    out.computeVertexNormals();
    return out;
}
