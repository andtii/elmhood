// What open ground looks like: field, meadow and pasture, wherever the map says grass, farmland or nothing at all, and how far from the
// houses it begins (nearer it is lawn, as before). By the place alone, so a tile, the light ground between the towns and the pictures from
// afar all paint the same field. The parcels are made up: no open data has them. Pure.
import { GROUND } from './palette.ts';

export type OpenKind = 'base' | 'grass' | 'farmland';
export const OPEN_KINDS: readonly OpenKind[] = ['base', 'grass', 'farmland'];
export const isOpenKind = (k: string): k is OpenKind => k === 'base' || k === 'grass' || k === 'farmland';
export type RGB = [number, number, number];

const hex = (c: string): RGB => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

/** A parcel: its colour, and how much of it is dry, tall grass and how much lush, in patches. */
type Parcel = { rgb: RGB; dry: number; lush: number };
const MEADOW: Parcel = { rgb: hex('#838d4b'), dry: 0.55, lush: 0.35 }, PASTURE: Parcel = { rgb: hex('#758d4b'), dry: 0.4, lush: 0.4 }, LEY: Parcel = { rgb: hex('#77974a'), dry: 0.12, lush: 0.25 }, CROP: Parcel = { rgb: hex('#9c9a54'), dry: 0.2, lush: 0.05 };
/** What of each there is, by what the map says (of 1). */
const SHARES: Record<OpenKind, readonly (readonly [number, Parcel])[]> = {
  base: [[0.4, MEADOW], [0.3, PASTURE], [0.3, LEY]],
  grass: [[0.45, MEADOW], [0.35, PASTURE], [0.2, LEY]],
  farmland: [[0.5, CROP], [0.35, LEY], [0.15, MEADOW]],
};
const DRY = hex('#9d9a55'), LUSH = hex('#5f8443'), STRIP = hex('#6d7c44');

/** Some so many metres from one parcel's middle to the next; the uncut strip between two is this wide (m). */
const PARCEL = 105, BETWEEN = 3.5;

/** A steady 0..1 for a whole-numbered place. */
const at = (i: number, j: number, salt: number) => {
  let h = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(salt, 83492791);
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise, 0..1, `size` metres from one hill of it to the next. */
const noise = (x: number, z: number, size: number, salt: number) => {
  const u = x / size, v = z / size, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
  const p = at(i, j, salt), q = at(i + 1, j, salt), r = at(i, j + 1, salt), w = at(i + 1, j + 1, salt);
  return p + (q - p) * s + (r - p) * t + (p - q - r + w) * s * t;
};
const step = (lo: number, hi: number, v: number) => { const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** A place among the parcels: their borders bend a little. */
const bent = (x: number, z: number): [number, number] => [x + 14 * (noise(x, z, 60, 1) - 0.5), z + 14 * (noise(x, z, 60, 2) - 0.5)];
/** A parcel's middle, there. */
const middle = (i: number, j: number): [number, number] => [(i + 0.2 + 0.6 * at(i, j, 3)) * PARCEL, (j + 0.2 + 0.6 * at(i, j, 4)) * PARCEL];

/** The border between two parcels: its line, a point every so many metres, and a steady 0..1 of its own. */
export type FieldEdge = { chance: number; pts: [number, number][] };
/** The borders of the parcels that reach into a box, each whole, so whoever asks beside it has the same. */
export function fieldEdges({ minX, maxX, minZ, maxZ }: { minX: number; maxX: number; minZ: number; maxZ: number }, step = 3): FieldEdge[] {
  const out: FieldEdge[] = [], cell = (v: number) => Math.floor(v / PARCEL);
  for (let j = cell(minZ) - 2; j <= cell(maxZ) + 2; j++) for (let i = cell(minX) - 2; i <= cell(maxX) + 2; i++) {
    const a = middle(i, j);
    // (each border once: from the parcel that comes first of the two)
    for (let v = 0; v <= 2; v++) for (let u = -2; u <= 2; u++) {
      if (v === 0 && u <= 0) continue;
      const b = middle(i + u, j + v), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = -(b[1] - a[1]) / l, dz = (b[0] - a[0]) / l;
      // the line half way between them, cut where a third parcel is nearer
      let lo = -PARCEL * 2, hi = PARCEL * 2;
      for (let q = -3; q <= 3 && lo < hi; q++) for (let p = -3; p <= 3; p++) {
        if ((!p && !q) || (p === u && q === v)) continue;
        const c = middle(i + p, j + q), nx = c[0] - a[0], nz = c[1] - a[1], room = (c[0] ** 2 + c[1] ** 2 - a[0] ** 2 - a[1] ** 2) / 2 - (mx * nx + mz * nz), along = dx * nx + dz * nz;
        if (Math.abs(along) < 1e-9) { if (room < 0) hi = lo; } else if (along > 0) hi = Math.min(hi, room / along); else lo = Math.max(lo, room / along);
      }
      if (hi - lo < 12) continue;
      const n = Math.max(1, Math.round((hi - lo) / step)), pts = Array.from({ length: n + 1 }, (_, k): [number, number] => {
        const t = lo + ((hi - lo) * k) / n, px = mx + dx * t, pz = mz + dz * t;
        // (back from where the borders are straight to where they bend)
        let x = px, z = pz;
        for (let r = 0; r < 12; r++) { const w = bent(x, z); x += px - w[0]; z += pz - w[1]; }
        return [x, z];
      });
      if (pts.some(([x, z]) => x > minX && x < maxX && z > minZ && z < maxZ)) out.push({ chance: at(i * 7 + u, j * 7 + v, 9), pts });
    }
  }
  return out;
}

/** The colour of open ground at (x, z), far from houses. */
export function openColour(kind: OpenKind, x: number, z: number): RGB {
  const [px, pz] = bent(x, z), ci = Math.floor(px / PARCEL), cj = Math.floor(pz / PARCEL);
  let near = Infinity, next = Infinity, pi = 0, pj = 0;
  for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
    const m = middle(i, j), d = Math.hypot(m[0] - px, m[1] - pz);
    if (d < near) { next = near; near = d; pi = i; pj = j; } else if (d < next) next = d;
  }
  let r = at(pi, pj, 5), k = 0;
  const list = SHARES[kind];
  while (k < list.length - 1 && r >= list[k]![0]) r -= list[k++]![0];
  const p = list[k]![1], patch = 0.65 * noise(x, z, 17, 6) + 0.35 * noise(x, z, 6, 7), light = 0.96 + 0.08 * at(pi, pj, 8);
  let c = mix(p.rgb, DRY, p.dry * step(0.48, 0.72, patch));
  c = mix(c, LUSH, p.lush * step(0.5, 0.26, patch));
  c = mix(c, STRIP, 0.7 * step(BETWEEN, BETWEEN * 0.3, (next - near) / 2));
  return [c[0] * light, c[1] * light, c[2] * light];
}

/** The houses round a place, as x, z and about half how wide each is, one after the other. */
export type Homes = readonly number[];
/** No farther than this from a house's wall it is lawn; from here on all field (m). */
const LAWN = 16, FIELD = 42;
export const homeOf = (b: { obb: { cx: number; cz: number; len: number; wid: number } }): [number, number, number] => [Math.round(b.obb.cx), Math.round(b.obb.cz), Math.round((b.obb.len + b.obb.wid) / 4)];
/** A tile's own: every building but the smallest sheds. */
export const homesIn = (list: readonly (Parameters<typeof homeOf>[0] & { area: number })[]): number[] => list.flatMap((b) => (b.area < 30 ? [] : homeOf(b)));
/** Whether a house at (x, z), `r` half wide, is felt in the box. */
export const nearBox = ({ minX, maxX, minZ, maxZ }: { minX: number; maxX: number; minZ: number; maxZ: number }, x: number, z: number, r: number) => x > minX - FIELD - r && x < maxX + FIELD + r && z > minZ - FIELD - r && z < maxZ + FIELD + r;

/** How much of it is open ground at (x, z), 0 by a house to 1 out in the open. */
export function openShare(x: number, z: number, homes: Homes): number {
  let d = FIELD;
  for (let i = 0; i < homes.length; i += 3) {
    const dx = homes[i]! - x, dz = homes[i + 1]! - z, r = homes[i + 2]!, most = d + r;
    if (dx < most && dx > -most && dz < most && dz > -most) d = Math.min(d, Math.sqrt(dx * dx + dz * dz) - r);
  }
  return step(LAWN, FIELD, d);
}

/** The colour of ground the map calls `kind` at (x, z): the lawn's by the houses, the field's beyond. */
export function grassAt(kind: OpenKind, x: number, z: number, homes: Homes): RGB {
  const k = openShare(x, z, homes), lawn = hex(GROUND[kind]!);
  return k ? mix(lawn, openColour(kind, x, z), k) : lawn;
}

/** A square's open ground as a picture, a point every OPEN_STEP metres from one step outside its corner: laid over the lawn's colour (its
 *  alpha: `openShare`). Null where all of it is by houses. */
export const OPEN_STEP = 2;
export const openSide = (size: number) => size / OPEN_STEP + 2;
export function openPicture(kind: OpenKind, x0: number, z0: number, size: number, homes: Homes): Uint8ClampedArray<ArrayBuffer> | null {
  const n = openSide(size), out = new Uint8ClampedArray(n * n * 4);
  let any = false;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + (i - 0.5) * OPEN_STEP, z = z0 + (j - 0.5) * OPEN_STEP, k = openShare(x, z, homes);
    if (!k) continue;
    const c = openColour(kind, x, z), o = (j * n + i) * 4;
    out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255 * k;
    any = true;
  }
  return any ? out : null;
}

/** The middle colour of a kind's fields, as from far off. */
export function meanOpen(kind: OpenKind): RGB {
  const s: RGB = [0, 0, 0], N = 90;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = openColour(kind, i * 37, j * 37); for (let k = 0; k < 3; k++) s[k]! += c[k]! / N / N; }
  return s;
}
