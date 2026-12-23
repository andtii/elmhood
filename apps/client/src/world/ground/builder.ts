// Indexed geometry accumulator for ground surfaces (roads, kerbs, pavements, paths, rails,
// platforms, markings). Vertices carry the attributes the ground materials expect (see
// materials.ts): position, normal, color, tuv (metres), surf (type, roughness, edge distance).
// Triangles flagged `solid` are also collected into a physics trimesh.
import { BufferGeometry, Float32BufferAttribute, Uint32BufferAttribute, Color } from 'three';
import type { Trimesh } from '../packed.ts';

export type Tint = { r: number; g: number; b: number };
export const tint = (hex: string): Tint => { const c = new Color(hex); return { r: c.r, g: c.g, b: c.b }; };
export const mixed = (a: Tint, b: Tint, k: number): Tint => ({ r: a.r + (b.r - a.r) * k, g: a.g + (b.g - a.g) * k, b: a.b + (b.b - a.b) * k });

export class SurfaceBuilder {
    pos: number[] = [];
    nrm: number[] = [];
    col: number[] = [];
    tuv: number[] = [];
    srf: number[] = [];
    idx: number[] = [];
    solid: number[] = [];

    get vertices() { return this.pos.length / 3; }
    get triangles() { return this.idx.length / 3; }

    /** Adds a vertex; returns its index. */
    v(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: Tint, u: number, w: number, type: number, rough: number, edge = 99): number {
        this.pos.push(x, y, z);
        this.nrm.push(nx, ny, nz);
        this.col.push(c.r, c.g, c.b);
        this.tuv.push(u, w);
        this.srf.push(type, rough, edge);
        return this.pos.length / 3 - 1;
    }

    tri(a: number, b: number, c: number, solid = false) {
        this.idx.push(a, b, c);
        if (solid) this.solid.push(a, b, c);
    }

    /** Triangle wound so its face normal points up (+y). */
    triUp(a: number, b: number, c: number, solid = false) {
        const p = this.pos;
        const ax = p[a * 3], az = p[a * 3 + 2];
        const cr = (p[b * 3] - ax) * (p[c * 3 + 2] - az) - (p[b * 3 + 2] - az) * (p[c * 3] - ax);
        if (cr > 0) this.tri(a, c, b, solid); else this.tri(a, b, c, solid);
    }

    /** Quad a-b-c-d (in order) wound so that its face normal points along (ox, oz) horizontally. */
    quadFacing(a: number, b: number, c: number, d: number, ox: number, oz: number, solid = false) {
        const p = this.pos;
        const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2];
        const vx = p[d * 3] - p[a * 3], vy = p[d * 3 + 1] - p[a * 3 + 1], vz = p[d * 3 + 2] - p[a * 3 + 2];
        const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx;
        if (nx * ox + nz * oz < 0) { this.tri(a, d, c, solid); this.tri(a, c, b, solid); }
        else { this.tri(a, b, c, solid); this.tri(a, c, d, solid); }
    }

    geometry(): BufferGeometry | null {
        if (!this.idx.length) return null;
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
        g.setAttribute('normal', new Float32BufferAttribute(this.nrm, 3));
        g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
        g.setAttribute('tuv', new Float32BufferAttribute(this.tuv, 2));
        g.setAttribute('surf', new Float32BufferAttribute(this.srf, 3));
        g.setIndex(new Uint32BufferAttribute(this.idx, 1));
        g.computeBoundingSphere();
        g.computeBoundingBox();
        return g;
    }

    trimesh(): Trimesh | null {
        if (!this.solid.length) return null;
        // compact: only the vertices used by solid triangles
        const remap = new Map<number, number>();
        const verts: number[] = [], ind = new Uint32Array(this.solid.length);
        this.solid.forEach((v, i) => {
            let k = remap.get(v);
            if (k === undefined) { k = verts.length / 3; remap.set(v, k); verts.push(this.pos[v * 3], this.pos[v * 3 + 1], this.pos[v * 3 + 2]); }
            ind[i] = k;
        });
        return { vertices: Float32Array.from(verts), indices: ind };
    }
}
