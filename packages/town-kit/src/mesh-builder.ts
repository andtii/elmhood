// Accumulates triangles with per-vertex colour, then emits a BufferGeometry. Triangles are wound
// to face a given outward normal, so callers never think about winding.
//
// Optionally each vertex also carries facade data (see building-material.ts), used by the
// building shader to draw windows, doors and cladding procedurally:
//   facadeA = (u, v, edgeLen, doorU)   u/v in metres along the wall / above the building base
//   facadeB = (style, levelHeight, wallTop, seed)
// Surfaces without facade data get zeros (style 0 = plain vertex colour).
//
// The town has millions of these vertices, on phones too: they are written into typed arrays that the
// next builder uses again (`Store`: lists of numbers grown one by one were more than half of all the
// memory a page made while the town loaded), geometry() lets go of them (whoever keeps the builder would
// keep over a hundred bytes a vertex), and the geometry is indexed (a quad is four vertices, not six)
// with normals and colours packed.
import { BufferAttribute, BufferGeometry, Color, DataUtils, Float16BufferAttribute } from 'three';
import { sortInParts } from './in-parts.ts';

export type V3 = [number, number, number];
/** Per-vertex facade data: [u, v, edgeLen, doorU, style, levelHeight, wallTop, seed]. */
export type FacadeVertex = readonly [number, number, number, number, number, number, number, number];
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
/** A geometry of so many triangles or more has those of each width in order by where they lie, and says where in `userData.parts` (in-parts.ts). */
const PARTED = 1000;

/** Room for the numbers of `size` corners: positions and colours (3 each), facade data (4 and 4). In doubles, as callers
 *  reckon: geometry() finds the corners that are the same by comparing them. `faced`: facade data has been written
 *  into it; until then that half is all zeros and never touched, so it takes no memory. */
type Store = { size: number; pos: Float64Array; col: Float64Array; fa: Float64Array; fb: Float64Array; faced: boolean };
const SMALLEST = 64, SPARE = 4;
/** Those no builder has now, by size (powers of two): the next one takes them, or the browser when it cleans its
 *  memory. A store is one builder's alone from when it takes it until its geometry is made, so builders side by side
 *  never share one. */
const spare = new Map<number, WeakRef<Store>[]>();
function take(size: number): Store {
  const list = spare.get(size);
  while (list?.length) { const s = list.pop()!.deref(); if (s) return s; }
  return { size, pos: new Float64Array(size * 3), col: new Float64Array(size * 3), fa: new Float64Array(size * 4), fb: new Float64Array(size * 4), faced: false };
}
function give(s: Store) {
  if (!s.size) return;
  const list = (spare.get(s.size) ?? []).filter((w) => w.deref());
  if (list.length < SPARE) list.push(new WeakRef(s));
  spare.set(s.size, list);
}
const NONE = take(0);

/** Each triangle's normal (at the place of its first vertex) and area. */
function normalsOf(p: ArrayLike<number>, n: number) {
  const normal = new Float32Array(n), area = new Float64Array(n / 3);
  for (let t = 0, o = 0; t < n; t += 3, o += 9) {
    const ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.sqrt(x * x + y * y + z * z), k = 1 / (l || 1);
    normal[t] = x * k; normal[t + 1] = y * k; normal[t + 2] = z * k;
    area[t / 3] = l / 2;
  }
  return { normal, area };
}

/** The vertices with a normal of their own, not their triangle's (MeshBuilder.round), by their number. */
type Soft = ReadonlyMap<number, V3>;

/** Which vertex is written for each: one that the triangle before has too (the other half of a quad) is written once. */
function welded(p: ArrayLike<number>, c: ArrayLike<number>, a: ArrayLike<number>, b: ArrayLike<number>, normal: Float32Array, n: number, soft: Soft) {
  const at = new Uint32Array(n), kept = new Uint32Array(n);
  let k = 0;
  for (let t = 0; t < n; t += 3) {
    const flat = t >= 3 && Math.abs(normal[t] - normal[t - 3]) + Math.abs(normal[t + 1] - normal[t - 2]) + Math.abs(normal[t + 2] - normal[t - 1]) < 2e-3;
    for (let v = t; v < t + 3; v++) {
      const v3 = v * 3, v4 = v * 4;
      // (round, a corner has one normal whichever triangle it is of)
      const own = soft.size > 0 && soft.has(v);
      let w = t >= 3 && (own || flat) ? t - 3 : t;
      for (; w < t; w++) {
        const w3 = w * 3, w4 = w * 4;
        if ((soft.size === 0 || soft.has(w) === own) && p[v3] === p[w3] && p[v3 + 1] === p[w3 + 1] && p[v3 + 2] === p[w3 + 2] && c[v3] === c[w3] && c[v3 + 1] === c[w3 + 1] && c[v3 + 2] === c[w3 + 2]
          && a[v4] === a[w4] && a[v4 + 1] === a[w4 + 1] && a[v4 + 2] === a[w4 + 2] && a[v4 + 3] === a[w4 + 3]
          && b[v4] === b[w4] && b[v4 + 1] === b[w4 + 1] && b[v4 + 2] === b[w4 + 2] && b[v4 + 3] === b[w4 + 3]) break;
      }
      if (w < t) at[v] = at[w]; else { at[v] = k; kept[k++] = v; }
    }
  }
  return { at, kept: kept.subarray(0, k) };
}

/** The kept vertices, packed. */
function packed(p: ArrayLike<number>, c: ArrayLike<number>, a: ArrayLike<number>, b: ArrayLike<number>, normal: Float32Array, kept: Uint32Array, soft: Soft, exact: boolean): BufferGeometry {
  const n = p.length / 3, k = kept.length;
  const pos = new Float32Array(k * 3), nrm = new Int8Array(k * 4), col = new Uint16Array(k * 4), fa = new Float32Array(k * 4);
  for (let v = 0; v < n && !exact; v += 3) exact = scattered(b[v * 4]);
  const fb = exact ? new Float32Array(k * 4) : new Uint16Array(k * 4);
  // (a half float is dear to make, and most vertices have the colour of the one before)
  let r = NaN, g = NaN, bl = NaN, hr = 0, hg = 0, hb = 0, last = NaN, hl = 0;
  for (let i = 0; i < k; i++) {
    const v = kept[i], t = v - v % 3, i3 = i * 3, i4 = i * 4, v3 = v * 3, v4 = v * 4;
    pos[i3] = p[v3]; pos[i3 + 1] = p[v3 + 1]; pos[i3 + 2] = p[v3 + 2];
    nrm[i4] = Math.round(normal[t] * 127); nrm[i4 + 1] = Math.round(normal[t + 1] * 127); nrm[i4 + 2] = Math.round(normal[t + 2] * 127);
    const s = soft.size > 0 && soft.get(v);
    if (s) for (let j = 0; j < 3; j++) nrm[i4 + j] = Math.round(s[j] * 127);
    if (c[v3] !== r || c[v3 + 1] !== g || c[v3 + 2] !== bl) {
      r = c[v3]; g = c[v3 + 1]; bl = c[v3 + 2];
      hr = half(Math.min(65000, r)); hg = half(Math.min(65000, g)); hb = half(Math.min(65000, bl));
    }
    col[i4] = hr; col[i4 + 1] = hg; col[i4 + 2] = hb;
    col[i4 + 3] = 0x3c00;  // 1
    for (let j = 0; j < 4; j++) {
      fa[i4 + j] = a[v4 + j];
      const f = b[v4 + j];
      if (exact) fb[i4 + j] = f;
      else if (f !== 0) { if (f !== last) { last = f; hl = half(f); } fb[i4 + j] = hl; }
    }
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(pos, 3));
  out.setAttribute('normal', new BufferAttribute(nrm, 4, true));
  out.setAttribute('color', new Float16BufferAttribute(col, 4));
  out.setAttribute('facadeA', new BufferAttribute(fa, 4));
  out.setAttribute('facadeB', exact ? new BufferAttribute(fb, 4) : new Float16BufferAttribute(fb as Uint16Array, 4));
  return out;
}

/** The triangles by how wide they are, the wide ones first: their vertices, and how many of each width. */
function wideFirst(p: ArrayLike<number>, c: ArrayLike<number>, normal: Float32Array, area: Float64Array, at: Uint32Array, k: number) {
  const n = at.length;
  // A surface: triangles one after the other with an edge in common, of one colour and not at an
  // angle (a fan, a strip round a pillar)
  const meets = (t: number, w: number) => {
    if (normal[t] * normal[w] + normal[t + 1] * normal[w + 1] + normal[t + 2] * normal[w + 2] < 0.45) return false;
    const t3 = t * 3, w3 = w * 3;
    if (c[t3] !== c[w3] || c[t3 + 1] !== c[w3 + 1] || c[t3 + 2] !== c[w3 + 2]) return false;
    let shared = 0;
    for (let i = t3; i < t3 + 9; i += 3) for (let j = w3; j < w3 + 9; j += 3)
      if (p[i] === p[j] && p[i + 1] === p[j + 1] && p[i + 2] === p[j + 2]) { shared++; break; }
    return shared > 1;
  };
  const bins = new Uint8Array(n / 3), start = new Uint32Array(WIDTHS.length + 2);
  for (let from = 0, to = 0; from < n; from = to) {
    let sum = 0, x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    do {
      sum += area[to / 3];
      for (let i = to * 3, e = i + 9; i < e; i += 3) {
        const x = p[i], y = p[i + 1], z = p[i + 2];
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      to += 3;
    } while (to < n && (meets(to, to - 3) || (to - from > 3 && meets(to, to - 6))));
    const dx = x0 - x1, dy = y0 - y1, dz = z0 - z1, width = sum / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1);
    let bin = 0;
    while (bin < WIDTHS.length && width < WIDTHS[bin]) bin++;
    for (let i = from / 3; i < to / 3; i++) bins[i] = bin;
    start[bin + 1] += to - from;
  }
  for (let i = 1; i < start.length; i++) start[i] += start[i - 1];
  const wide = Array.from(start.subarray(1, WIDTHS.length + 1));
  const index = k > 65535 ? new Uint32Array(n) : new Uint16Array(n);
  for (let t = 0; t < n; t += 3) {
    const o = start[bins[t / 3]];
    start[bins[t / 3]] += 3;
    index[o] = at[t]; index[o + 1] = at[t + 1]; index[o + 2] = at[t + 2];
  }
  return { index, wide };
}

export class MeshBuilder {
  private s = NONE;
  /** how many corners it has */
  private n = 0;
  /** see `round` */
  soft = new Map<number, V3>();

  // What is in it so far, to read or to change in place, until the next triangle: a look into its store, which
  // geometry() hands on to other builders. Keep a copy, never one of these.
  get pos() { return this.s.pos.subarray(0, this.n * 3); }
  get col() { return this.s.col.subarray(0, this.n * 3); }
  /** facadeA (4 per vertex) and facadeB (4 per vertex) */
  get fa() { return this.faces().fa.subarray(0, this.n * 4); }
  get fb() { return this.faces().fb.subarray(0, this.n * 4); }
  // (whoever looks may write)
  private faces() { if (this.s.size) this.s.faced = true; return this.s; }

  /** Room for so many corners more. */
  private room(more: number) {
    const { s, n } = this;
    if (n + more <= s.size) return s;
    let size = s.size || SMALLEST;
    while (size < n + more) size *= 2;
    const t = take(size);
    t.pos.set(s.pos.subarray(0, n * 3)); t.col.set(s.col.subarray(0, n * 3));
    if (s.faced || t.faced) { t.fa.set(s.fa.subarray(0, n * 4)); t.fb.set(s.fb.subarray(0, n * 4)); t.faced = true; }
    give(s);
    return this.s = t;
  }

  tri(a: V3, b: V3, c: V3, colour: Color, outward?: V3, fa?: FacadeVertex, fb?: FacadeVertex, fc?: FacadeVertex) {
    if (outward) {
      const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], bx = c[0] - a[0], by = c[1] - a[1], bz = c[2] - a[2];
      if ((ay * bz - az * by) * outward[0] + (az * bx - ax * bz) * outward[1] + (ax * by - ay * bx) * outward[2] < 0) {
        const p = b, q = fb;
        b = c; c = p; fb = fc; fc = q;
      }
    }
    const s = this.room(3), { pos, col, fa: A, fb: B } = s, o = this.n * 3, { r, g, b: bl } = colour;
    pos[o] = a[0]; pos[o + 1] = a[1]; pos[o + 2] = a[2];
    pos[o + 3] = b[0]; pos[o + 4] = b[1]; pos[o + 5] = b[2];
    pos[o + 6] = c[0]; pos[o + 7] = c[1]; pos[o + 8] = c[2];
    for (let i = o; i < o + 9; i += 3) { col[i] = r; col[i + 1] = g; col[i + 2] = bl; }
    if (fa || fb || fc) s.faced = true;
    if (s.faced) for (let i = 0, w = this.n * 4; i < 3; i++, w += 4) {
      const f = (i === 0 ? fa : i === 1 ? fb : fc) ?? NO_FACADE;
      A[w] = f[0]; A[w + 1] = f[1]; A[w + 2] = f[2]; A[w + 3] = f[3];
      B[w] = f[4]; B[w + 1] = f[5]; B[w + 2] = f[6]; B[w + 3] = f[7];
    }
    this.n += 3;
  }

  quad(a: V3, b: V3, c: V3, d: V3, colour: Color, outward?: V3,
    fa?: FacadeVertex, fb?: FacadeVertex, fc?: FacadeVertex, fd?: FacadeVertex) {
    this.tri(a, b, c, colour, outward, fa, fb, fc);
    this.tri(a, c, d, colour, outward, fa, fc, fd);
  }

  /** The triangles from the `from`-th on are lit as one round thing about `middle`, not each as flat as it is: a boulder. */
  round(from: number, middle: V3) {
    const p = this.s.pos;
    for (let v = from * 3; v < this.n; v++) {
      const x = p[v * 3] - middle[0], y = p[v * 3 + 1] - middle[1], z = p[v * 3 + 2] - middle[2], l = Math.hypot(x, y, z) || 1;
      this.soft.set(v, [x / l, y / l, z / l]);
    }
  }

  /** Another builder's triangles after these; that one keeps its own. */
  append(b: { readonly pos: ArrayLike<number>; readonly col: ArrayLike<number>; readonly fa: ArrayLike<number>; readonly fb: ArrayLike<number>; soft?: Soft }) {
    const { n } = this, more = b.pos.length / 3;
    for (const [v, s] of b.soft ?? []) this.soft.set(n + v, s);
    const s = this.room(more);
    s.pos.set(b.pos, n * 3); s.col.set(b.col, n * 3); s.fa.set(b.fa, n * 4); s.fb.set(b.fb, n * 4); s.faced = true;
    this.n += more;
  }

  get triangles() { return this.n / 3; }

  /** The geometry, once: the builder is empty after it. `exact`: its seeds as they are, whatever is in it (the panes of a leaf light as those in the wall do). */
  geometry(exact = false): BufferGeometry {
    for (const parts = this.geometryParts(exact); ;) { const r = parts.next(); if (r.done) return r.value; }
  }

  /** The same in five parts, for a build that yields between its own (`const geo = yield* m.geometryParts()`). */
  *geometryParts(exact = false): Generator<void, BufferGeometry, void> {
    const { soft, n, s } = this, p = s.pos.subarray(0, n * 3), c = s.col.subarray(0, n * 3), { fa: a, fb: b } = s;
    this.s = NONE; this.n = 0; this.soft = new Map();
    const { normal, area } = normalsOf(p, n);
    yield;
    const { at, kept } = welded(p, c, a, b, normal, n, soft);
    yield;
    const out = packed(p, c, a, b, normal, kept, soft, exact);
    yield;
    const { index, wide } = wideFirst(p, c, normal, area, at, kept.length);
    out.userData.wide = wide;
    // (all that is returned was copied out of it: another builder may have it)
    give(s);
    if (n >= PARTED * 3) { yield; out.userData.parts = sortInParts(out.getAttribute('position').array, index, n, wide); }
    out.setIndex(new BufferAttribute(index, 1));
    out.computeBoundingSphere();
    return out;
  }

  /** Positions + sequential indices, for a static physics trimesh. */
  trimesh(): { vertices: Float32Array; indices: Uint32Array } {
    const vertices = new Float32Array(this.pos);
    const indices = new Uint32Array(this.n);
    for (let i = 0; i < indices.length; i++) indices[i] = i;
    return { vertices, indices };
  }
}
