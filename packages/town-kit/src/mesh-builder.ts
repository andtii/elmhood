// Accumulates triangles with per-vertex colour, then emits a BufferGeometry. Triangles are wound
// to face a given outward normal, so callers never think about winding.
//
// Optionally each vertex also carries facade data (see building-material.ts), used by the
// building shader to draw windows, doors and cladding procedurally:
//   facadeA = (u, v, edgeLen, doorU)   u/v in metres along the wall / above the building base
//   facadeB = (style, levelHeight, wallTop, seed)
// Surfaces without facade data get zeros (style 0 = plain vertex colour).
//
// The town has millions of these vertices, on phones too: geometry() lets go of the arrays it was
// built in (whoever keeps the builder would keep over a hundred bytes a vertex), and the geometry
// is indexed (a quad is four vertices, not six) with normals and colours packed.
import { Box3, BufferAttribute, BufferGeometry, Color, DataUtils, Float16BufferAttribute, Float32BufferAttribute, Vector3 } from 'three';

export type V3 = [number, number, number];
/** Per-vertex facade data: [u, v, edgeLen, doorU, style, levelHeight, wallTop, seed]. */
export type FacadeVertex = readonly [number, number, number, number, number, number, number, number];
const _a = new Vector3(), _b = new Vector3(), _n = new Vector3();
const NO_FACADE: FacadeVertex = [0, 0, 0, 0, 0, 0, 0, 0];

const half = DataUtils.toHalfFloat;

/** The styles whose windows the shader scatters by hashing the seed (building-material.ts): it must stay exact. */
const scattered = (style: number) => style > 0.5 && style < 8.5 || style === 13;

/**
 * Sizes (m) by which a geometry's triangles are in order, the wide ones first: by how wide the
 * surface is that a triangle is part of, across its narrowest way (a rail is as thin as it is,
 * however long; a window's arch isn't as thin as the slivers it is made of). geometry() leaves in `userData.wide` how many indices make up the triangles at least that wide, so what
 * is too small to see from where the camera is needn't be drawn (the client's world/lod.ts).
 */
export const WIDTHS = [0.4, 0.25, 0.16, 0.1, 0.06, 0.03];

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

  /** Another builder's triangles after these; that one keeps its own. */
  append(b: Pick<MeshBuilder, 'pos' | 'col' | 'fa' | 'fb'>) {
    for (const k of ['pos', 'col', 'fa', 'fb'] as const) { const to = this[k], from = b[k]; for (let i = 0; i < from.length; i++) to.push(from[i]); }
  }

  get triangles() { return this.pos.length / 9; }

  /** The geometry, once: the builder is empty after it. */
  geometry(): BufferGeometry {
    const { pos: p, col: c, fa: a, fb: b } = this, n = p.length / 3, normal = new Float32Array(n);   // x, y, z of each triangle's
    for (let t = 0; t < n; t += 3) {
      const o = t * 3;
      _a.set(p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2]);
      _b.set(p[o + 6] - p[o], p[o + 7] - p[o + 1], p[o + 8] - p[o + 2]);
      _n.crossVectors(_a, _b).normalize();
      normal[t] = _n.x; normal[t + 1] = _n.y; normal[t + 2] = _n.z;
    }
    // a vertex the triangle before has too (the other half of a quad) is written once
    const same = (v: number, w: number) => {
      for (let i = 0; i < 3; i++) if (p[v * 3 + i] !== p[w * 3 + i] || c[v * 3 + i] !== c[w * 3 + i]) return false;
      for (let i = 0; i < 4; i++) if (a[v * 4 + i] !== a[w * 4 + i] || b[v * 4 + i] !== b[w * 4 + i]) return false;
      return true;
    };
    const at = new Uint32Array(n), kept: number[] = [];
    for (let v = 0; v < n; v++) {
      const t = v - v % 3;
      at[v] = kept.length;
      const flat = t >= 3 && Math.abs(normal[t] - normal[t - 3]) + Math.abs(normal[t + 1] - normal[t - 2]) + Math.abs(normal[t + 2] - normal[t - 1]) < 2e-3;
      if (flat) for (let w = t - 3; w < t; w++) if (same(v, w)) { at[v] = at[w]; break; }
      if (at[v] === kept.length) kept.push(v);
    }
    const k = kept.length, pos = new Float32Array(k * 3), nrm = new Int8Array(k * 4), col = new Uint16Array(k * 4), fa = new Float32Array(k * 4);
    let exact = false;
    for (let v = 0; v < n && !exact; v += 3) exact = scattered(b[v * 4]);
    const fb = exact ? new Float32Array(k * 4) : new Uint16Array(k * 4);
    for (let i = 0; i < k; i++) {
      const v = kept[i], t = v - v % 3;
      for (let j = 0; j < 3; j++) {
        pos[i * 3 + j] = p[v * 3 + j];
        nrm[i * 4 + j] = Math.round(normal[t + j] * 127);
        col[i * 4 + j] = half(Math.min(65000, c[v * 3 + j]));
      }
      col[i * 4 + 3] = 0x3c00;  // 1
      for (let j = 0; j < 4; j++) { fa[i * 4 + j] = a[v * 4 + j]; fb[i * 4 + j] = exact ? b[v * 4 + j] : half(b[v * 4 + j]); }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nrm, 4, true));
    g.setAttribute('color', new Float16BufferAttribute(col, 4));
    g.setAttribute('facadeA', new Float32BufferAttribute(fa, 4));
    g.setAttribute('facadeB', exact ? new Float32BufferAttribute(fb, 4) : new Float16BufferAttribute(fb as Uint16Array, 4));
    // the wide triangles first. A surface: triangles one after the other with an edge in common, of
    // one colour and not at an angle (a fan, a strip round a pillar)
    const meets = (t: number, w: number) => {
      if (normal[t] * normal[w] + normal[t + 1] * normal[w + 1] + normal[t + 2] * normal[w + 2] < 0.45) return false;
      let shared = 0;
      for (let i = 0; i < 3; i++) if (c[t * 3 + i] !== c[w * 3 + i]) return false;
      for (let i = t * 3; i < t * 3 + 9; i += 3) for (let j = w * 3; j < w * 3 + 9; j += 3)
        if (p[i] === p[j] && p[i + 1] === p[j + 1] && p[i + 2] === p[j + 2]) { shared++; break; }
      return shared > 1;
    };
    const bins = new Uint8Array(n / 3), start = new Uint32Array(WIDTHS.length + 2);
    const box = new Box3(), at3 = new Vector3();
    for (let from = 0, to = 0; from < n; from = to) {
      let area = 0;
      box.makeEmpty();
      do {
        const o = to * 3;
        _a.set(p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2]);
        _b.set(p[o + 6] - p[o], p[o + 7] - p[o + 1], p[o + 8] - p[o + 2]);
        area += _n.crossVectors(_a, _b).length() / 2;
        for (let i = o; i < o + 9; i += 3) box.expandByPoint(at3.set(p[i], p[i + 1], p[i + 2]));
        to += 3;
      } while (to < n && (meets(to, to - 3) || (to - from > 3 && meets(to, to - 6))));
      const width = area / (box.min.distanceTo(box.max) || 1);
      let bin = 0;
      while (bin < WIDTHS.length && width < WIDTHS[bin]) bin++;
      bins.fill(bin, from / 3, to / 3);
      start[bin + 1] += to - from;
    }
    for (let i = 1; i < start.length; i++) start[i] += start[i - 1];
    g.userData.wide = Array.from(start.subarray(1, WIDTHS.length + 1));
    const index = k > 65535 ? new Uint32Array(n) : new Uint16Array(n);
    for (let t = 0; t < n; t += 3) {
      const o = start[bins[t / 3]];
      start[bins[t / 3]] += 3;
      index[o] = at[t]; index[o + 1] = at[t + 1]; index[o + 2] = at[t + 2];
    }
    g.setIndex(new BufferAttribute(index, 1));
    g.computeBoundingSphere();
    this.pos = []; this.col = []; this.fa = []; this.fb = [];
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
