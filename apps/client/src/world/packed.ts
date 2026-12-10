// Geometry as plain arrays, to hand from the worker that makes it (tile.worker.ts) to the page
// without copying it. Pure.
import { BufferAttribute, BufferGeometry, Float16BufferAttribute, Sphere, Vector3 } from 'three';

type Numbers = Float32Array | Uint32Array | Uint16Array | Int8Array | Uint8Array | Int16Array;
type Attribute = { array: Numbers; size: number; normalized: boolean; half: boolean };
export type Packed = { attributes: Record<string, Attribute>; index: Numbers | null; sphere: [number, number, number, number]; userData: Record<string, unknown> };
export type Trimesh = { vertices: Float32Array; indices: Uint32Array };

export function pack(g: BufferGeometry): Packed {
    const attributes: Packed['attributes'] = {};
    for (const [name, a] of Object.entries(g.attributes) as [string, BufferAttribute][])
        attributes[name] = { array: a.array as Numbers, size: a.itemSize, normalized: a.normalized, half: (a as Float16BufferAttribute & { isFloat16BufferAttribute?: boolean }).isFloat16BufferAttribute === true };
    if (!g.boundingSphere) g.computeBoundingSphere();
    const { center: c, radius } = g.boundingSphere!;
    return { attributes, index: (g.index?.array as Numbers) ?? null, sphere: [c.x, c.y, c.z, radius], userData: g.userData };
}

export function unpack(p: Packed): BufferGeometry {
    const g = new BufferGeometry();
    for (const [name, a] of Object.entries(p.attributes)) g.setAttribute(name, a.half ? new Float16BufferAttribute(a.array as Uint16Array, a.size, a.normalized) : new BufferAttribute(a.array, a.size, a.normalized));
    if (p.index) g.setIndex(new BufferAttribute(p.index, 1));
    g.boundingSphere = new Sphere(new Vector3(p.sphere[0], p.sphere[1], p.sphere[2]), p.sphere[3]);
    g.userData = p.userData;
    return g;
}

/** The buffers of these, to transfer. */
export function buffersOf(geometries: (Packed | null)[], meshes: Trimesh[]): ArrayBuffer[] {
    const out = new Set<ArrayBuffer>();
    for (const g of geometries) if (g) for (const a of [...Object.values(g.attributes).map((q) => q.array), g.index]) if (a) out.add(a.buffer as ArrayBuffer);
    for (const m of meshes) { out.add(m.vertices.buffer as ArrayBuffer); out.add(m.indices.buffer as ArrayBuffer); }
    return [...out];
}

/** A collision mesh in pieces of at most `most` triangles, each in a part of the ground of its
 *  own: the physics takes in a piece at a time. */
export function inPieces(m: Trimesh, most: number): Trimesh[] {
    const n = m.indices.length / 3;
    if (n <= most) return [m];
    const x = new Float32Array(n), z = new Float32Array(n);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let t = 0; t < n; t++) {
        for (let k = 0; k < 3; k++) { const v = m.indices[t * 3 + k]! * 3; x[t] += m.vertices[v]! / 3; z[t] += m.vertices[v + 2]! / 3; }
        x0 = Math.min(x0, x[t]!); x1 = Math.max(x1, x[t]!); z0 = Math.min(z0, z[t]!); z1 = Math.max(z1, z[t]!);
    }
    const along = x1 - x0 > z1 - z0 ? x : z;
    const order = Uint32Array.from({ length: n }, (_, t) => t).sort((a, b) => along[a]! - along[b]!);
    const part = (ts: Uint32Array): Trimesh => {
        const at = new Map<number, number>(), vertices: number[] = [], indices = new Uint32Array(ts.length * 3);
        ts.forEach((t, i) => {
            for (let k = 0; k < 3; k++) {
                const v = m.indices[t * 3 + k]!;
                let q = at.get(v);
                if (q === undefined) { q = vertices.length / 3; at.set(v, q); vertices.push(m.vertices[v * 3]!, m.vertices[v * 3 + 1]!, m.vertices[v * 3 + 2]!); }
                indices[i * 3 + k] = q;
            }
        });
        return { vertices: Float32Array.from(vertices), indices };
    };
    const half = n >> 1;
    return [...inPieces(part(order.subarray(0, half)), most), ...inPieces(part(order.subarray(half)), most)];
}
