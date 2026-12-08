// Accumulates non-indexed triangles with per-vertex colour, then emits a BufferGeometry.
// Triangles are wound to face a given outward normal, so callers never think about winding.
//
// Optionally each vertex also carries facade data (see building-material.ts), used by the
// building shader to draw windows, doors and cladding procedurally:
//   facadeA = (u, v, edgeLen, doorU)   u/v in metres along the wall / above the building base
//   facadeB = (style, levelHeight, wallTop, seed)
// Surfaces without facade data get zeros (style 0 = plain vertex colour).
import { BufferGeometry, Float32BufferAttribute, Color, Vector3 } from 'three';

export type V3 = [number, number, number];
/** Per-vertex facade data: [u, v, edgeLen, doorU, style, levelHeight, wallTop, seed]. */
export type FacadeVertex = readonly [number, number, number, number, number, number, number, number];
const _a = new Vector3(), _b = new Vector3(), _n = new Vector3();
const NO_FACADE: FacadeVertex = [0, 0, 0, 0, 0, 0, 0, 0];

export class MeshBuilder {
  pos: number[] = [];
  col: number[] = [];
  /** facadeA (4 per vertex) and facadeB (4 per vertex) */
  fa: number[] = [];
  fb: number[] = [];

  tri(a: V3, b: V3, c: V3, colour: Color, outward?: V3, fa?: FacadeVertex, fb?: FacadeVertex, fc?: FacadeVertex) {
    if (outward) {
      _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      _b.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
      _n.crossVectors(_a, _b);
      if (_n.x * outward[0] + _n.y * outward[1] + _n.z * outward[2] < 0) { [b, c] = [c, b]; [fb, fc] = [fc, fb]; }
    }
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.col.push(colour.r, colour.g, colour.b);
    for (const f of [fa ?? NO_FACADE, fb ?? NO_FACADE, fc ?? NO_FACADE]) {
      this.fa.push(f[0], f[1], f[2], f[3]);
      this.fb.push(f[4], f[5], f[6], f[7]);
    }
  }

  quad(a: V3, b: V3, c: V3, d: V3, colour: Color, outward?: V3,
    fa?: FacadeVertex, fb?: FacadeVertex, fc?: FacadeVertex, fd?: FacadeVertex) {
    this.tri(a, b, c, colour, outward, fa, fb, fc);
    this.tri(a, c, d, colour, outward, fa, fc, fd);
  }

  get triangles() { return this.pos.length / 9; }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
    g.setAttribute('facadeA', new Float32BufferAttribute(this.fa, 4));
    g.setAttribute('facadeB', new Float32BufferAttribute(this.fb, 4));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }

  /** Positions + sequential indices, for a static physics trimesh. */
  trimesh(): { vertices: Float32Array; indices: Uint32Array } {
    const vertices = new Float32Array(this.pos);
    const indices = new Uint32Array(vertices.length / 3);
    for (let i = 0; i < indices.length; i++) indices[i] = i;
    return { vertices, indices };
  }
}
