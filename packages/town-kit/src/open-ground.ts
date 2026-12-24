// What open ground looks like: field, meadow and pasture, wherever the map says grass, farmland or nothing at all, and how far from the
// houses it begins (nearer it is lawn, as before). By the place alone, so a tile, the light ground between the towns and the pictures from
// afar all paint the same field. The parcels are made up: no open data has them. Pure.
import { GROUND } from './palette.ts';

type Field = 'base' | 'grass' | 'farmland';
/** (a wood's floor too: it lies by the houses as anywhere) */
export type OpenKind = Field | 'forest';
export const OPEN_KINDS: readonly OpenKind[] = ['base', 'grass', 'farmland', 'forest'];
export const isOpenKind = (k: string): k is OpenKind => (OPEN_KINDS as readonly string[]).includes(k);
export type RGB = [number, number, number];

const hex = (c: string): RGB => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

/** A parcel: its colour, and how much of it is dry, tall grass and how much lush, in patches. */
type Parcel = { rgb: RGB; dry: number; lush: number };
const MEADOW: Parcel = { rgb: hex('#838d4b'), dry: 0.55, lush: 0.35 }, PASTURE: Parcel = { rgb: hex('#758d4b'), dry: 0.4, lush: 0.4 }, LEY: Parcel = { rgb: hex('#77974a'), dry: 0.12, lush: 0.25 }, CROP: Parcel = { rgb: hex('#9c9a54'), dry: 0.2, lush: 0.05 };
/** What of each there is, by what the map says (of 1). */
const SHARES: Record<Field, readonly (readonly [number, Parcel])[]> = {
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
export const noise = (x: number, z: number, size: number, salt: number) => {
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

/** The parcel at (x, z): which it is, how far on it is from its middle, and how far from the next one's. */
function parcelAt(x: number, z: number) {
  const [px, pz] = bent(x, z), ci = Math.floor(px / PARCEL), cj = Math.floor(pz / PARCEL);
  let near = Infinity, next = Infinity, pi = 0, pj = 0;
  for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
    const m = middle(i, j), d = Math.hypot(m[0] - px, m[1] - pz);
    if (d < near) { next = near; near = d; pi = i; pj = j; } else if (d < next) next = d;
  }
  return { pi, pj, near, next };
}
/** A steady 0..1 for the field at (x, z), its own: what stands along it (the client's fieldWalls.ts). */
export function fieldAt(x: number, z: number): number { const { pi, pj } = parcelAt(x, z); return at(pi, pj, 9); }

/** A wood's floor: fallen needles, moss over them in cushions that run together, and blueberry where it is lightest. */
const NEEDLES = hex('#614a31'), MOSS = hex('#5c6630'), BLUEBERRY = hex('#435c2e');
/** How much of blueberry grows at (x, z) in a wood, 0..1: what stands there goes by it too (the client's nature/undergrowth.ts). */
export const berriesAt = (x: number, z: number) => step(0.46, 0.66, 0.7 * noise(x, z, 19, 21) + 0.3 * noise(x, z, 5, 22));
function floorColour(x: number, z: number): RGB {
  const c = mix(NEEDLES, MOSS, step(0.48, 0.68, 0.55 * noise(x, z, 11, 23) + 0.45 * noise(x, z, 4.3, 24))), light = 0.88 + 0.24 * noise(x, z, 4, 25);
  const [r, g, b] = mix(c, BLUEBERRY, 0.45 * berriesAt(x, z));
  return [r * light, g * light, b * light];
}

/** Under high grass (`tallAt`) one sees down in the shade between the tussocks: so much darker, and duller, is the ground there. The other
 *  fields are as much lighter as nearly keeps the middle colour of a kind, which the land far off is painted with (`meanOpen`). */
const SHADE = 0.88, DULL = 0.05, LIFT: Record<Field, number> = { base: 1.07, grass: 1.09, farmland: 1.03 };
/** The colour of open ground at (x, z), far from houses. `blades`: of the grass that stands on it, without that shade. */
export function openColour(kind: OpenKind, x: number, z: number, blades = false): RGB {
  if (kind === 'forest') return floorColour(x, z);
  const { pi, pj, near, next } = parcelAt(x, z);
  let r = at(pi, pj, 5), k = 0;
  const list = SHARES[kind];
  while (k < list.length - 1 && r >= list[k]![0]) r -= list[k++]![0];
  const p = list[k]![1], patch = 0.65 * noise(x, z, 17, 6) + 0.35 * noise(x, z, 6, 7), light = 0.96 + 0.08 * at(pi, pj, 8);
  let c = mix(p.rgb, DRY, p.dry * step(0.48, 0.72, patch));
  c = mix(c, LUSH, p.lush * step(0.5, 0.26, patch));
  c = mix(c, STRIP, 0.7 * step(BETWEEN, BETWEEN * 0.3, (next - near) / 2));
  if (!blades) {
    const high = step(0.38, 0.55, heightOf(p, patch, (next - near) / 2)), k = light * (LIFT[kind] + (SHADE - LIFT[kind]) * high), grey = (c[0] + c[1] + c[2]) / 3;
    return mix(c, [grey, grey, grey], DULL * high).map((v) => v * k) as RGB;
  }
  return [c[0] * light, c[1] * light, c[2] * light];
}

/** Whether what the map calls farmland is a crop at (x, z), not ley or meadow. */
export function cropAt(x: number, z: number): boolean { const { pi, pj } = parcelAt(x, z); return at(pi, pj, 5) < SHARES.farmland[0]![0]; }

/** How high the grass stands on open ground at (x, z), 0 (mown, or a crop) to 1, by its parcel: a meadow's dry patches and the strip between two
 *  highest, a pasture's in tussocks, a ley's hardly. */
export function tallAt(kind: OpenKind, x: number, z: number): number {
  if (kind === 'forest') return 0;
  const { pi, pj, near, next } = parcelAt(x, z);
  let r = at(pi, pj, 5), k = 0;
  const list = SHARES[kind];
  while (k < list.length - 1 && r >= list[k]![0]) r -= list[k++]![0];
  const p = list[k]![1], patch = 0.65 * noise(x, z, 17, 6) + 0.35 * noise(x, z, 6, 7);
  return heightOf(p, patch, (next - near) / 2);
}
/** The same for a parcel, how dry it is there, and how far it is to the next one. */
function heightOf(p: Parcel, patch: number, edge: number): number {
  return edge < BETWEEN ? 0.9 : p === CROP ? 0 : p === LEY ? 0.18 : (p === MEADOW ? 0.55 : 0.2) + 0.45 * step(0.42, 0.7, patch);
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
  const k = kind === 'forest' ? 1 : openShare(x, z, homes), lawn = hex(GROUND[kind]!);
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
    const x = x0 + (i - 0.5) * OPEN_STEP, z = z0 + (j - 0.5) * OPEN_STEP, k = kind === 'forest' ? 1 : openShare(x, z, homes);
    if (!k) continue;
    const c = openColour(kind, x, z), o = (j * n + i) * 4;
    out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255 * k;
    any = true;
  }
  return any ? out : null;
}

/** The middle colour of a kind's fields, as from far off: of what stands on them, not of the shade under it. */
export function meanOpen(kind: OpenKind): RGB {
  const s: RGB = [0, 0, 0], N = 90;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = openColour(kind, i * 37, j * 37, true); for (let k = 0; k < 3; k++) s[k]! += c[k]! / N / N; }
  return s;
}
