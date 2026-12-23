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

/** Which of `v` comes first, second …, the lowest first, those alike in the order they stand. Each number and its place are made into one,
 *  so they sort without asking a function about every pair (a seventh of a tile's time went into the pieces). At most two million. */
export function inOrder(v: Float32Array): Uint32Array {
    const n = v.length, one = new Float32Array(1), bits = new Uint32Array(one.buffer), keys = new Float64Array(n), out = new Uint32Array(n);
    // (a float's bits, turned so that they rise as the number does; + 0: no minus nought)
    for (let i = 0; i < n; i++) { one[0] = v[i]! + 0; const b = bits[0]!; keys[i] = (b >= 0x80000000 ? 0xffffffff - b : b + 0x80000000) * 0x200000 + i; }
    keys.sort();
    for (let i = 0; i < n; i++) out[i] = keys[i]! % 0x200000;
    return out;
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
    const along = x1 - x0 > z1 - z0 ? x : z, order = inOrder(along);
    const verts = m.vertices.length / 3;
    const part = (ts: Uint32Array): Trimesh => {
        // (where each corner went: 0 while it hasn't been met)
        const at = new Uint32Array(verts), vertices = new Float32Array(Math.min(verts, ts.length * 3) * 3), indices = new Uint32Array(ts.length * 3);
        let met = 0;
        for (let i = 0; i < ts.length; i++) for (let k = 0; k < 3; k++) {
            const v = m.indices[ts[i]! * 3 + k]!;
            if (!at[v]) { vertices[met * 3] = m.vertices[v * 3]!; vertices[met * 3 + 1] = m.vertices[v * 3 + 1]!; vertices[met * 3 + 2] = m.vertices[v * 3 + 2]!; at[v] = ++met; }
            indices[i * 3 + k] = at[v]! - 1;
        }
        return { vertices: vertices.slice(0, met * 3), indices };
    };
    const half = n >> 1;
    return [...inPieces(part(order.subarray(0, half)), most), ...inPieces(part(order.subarray(half)), most)];
}
