// A coarse copy of a model, for when it is too far off for its folds to be seen: the points that lie in
// the same small box become one, and the triangles that shrink to nothing go. Pure.
import { BufferAttribute, BufferGeometry } from 'three';

/** `share`: how large the boxes are, of the model's own radius. */
export function coarse(g: BufferGeometry, share: number): BufferGeometry {
    const p = g.getAttribute('position'), n = p.count, ix = g.index; g.computeBoundingSphere(); const cell = g.boundingSphere!.radius * share;
    const box = new Map<string, number>(), of = new Uint32Array(n), sum: number[] = [], many: number[] = [];
    for (let i = 0; i < n; i++) {
        const k = `${Math.floor(p.getX(i) / cell)},${Math.floor(p.getY(i) / cell)},${Math.floor(p.getZ(i) / cell)}`;
        let b = box.get(k); if (b === undefined) { box.set(k, (b = many.length)); many.push(0); sum.push(0, 0, 0); }
        of[i] = b; many[b]!++; sum[b * 3]! += p.getX(i); sum[b * 3 + 1]! += p.getY(i); sum[b * 3 + 2]! += p.getZ(i);
    }
    const idx: number[] = [], seen = new Set<string>(), m = ix ? ix.count : n, at = (i: number) => of[ix ? ix.getX(i) : i]!;
    for (let i = 0; i < m; i += 3) {
        const a = at(i), b = at(i + 1), c = at(i + 2); if (a === b || b === c || a === c) continue;
        const l = Math.min(a, b, c), k = a === l ? `${a},${b},${c}` : b === l ? `${b},${c},${a}` : `${c},${a},${b}`; if (seen.has(k)) continue;
        seen.add(k); idx.push(a, b, c);
    }
    const out = new BufferGeometry(); out.setAttribute('position', new BufferAttribute(new Float32Array(sum.map((v, i) => v / many[Math.floor(i / 3)]!)), 3)); out.setIndex(idx); out.computeVertexNormals(); out.computeBoundingSphere(); return out;
}
