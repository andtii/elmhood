// Where the ground between the towns changes from one source to the other. A town is built on one ground as a
// whole; the far blocks and the line reach into all of them. Round a town still built on the old ground they
// keep it, exactly as it was, as far out as anything of the town's reaches (its tracks end EXTENT_PAD outside
// its box, the light cells beside its tiles take their edges), then go over to the new. The ground and the
// rails change over the same metres, so a bank doesn't stand where neither source has one.
//
// A lake has one level from end to end, and the two grounds have it metres apart (Möckeln: 134.0 and 136.38).
// So a lake that would lie on both keeps the old ground whole, its shores with it; and so any lake by those. Pure.
import type { Box } from './region.ts';

export const KEEP = 400, EASE = 500;
/** How far from such a lake's shore its ground is all the old: its banks (20 m) and the 50 m grid round them. */
export const KEEP_LAKE = 150;
/** The lakes' pixels (build-lakes.ts). */
const PX = 10;

const fade = (d: number) => { const u = Math.max(0, Math.min(1, d / EASE)); return 1 - u * u * (3 - 2 * u); };

/** How much of the old ground there is at a point: 1 within KEEP of a town in `old` and KEEP_LAKE of a lake that
 *  lies near one, 0 from EASE beyond that. `lakes`: the middles of each lake's 10 m pixels. */
export function oldShare(old: readonly Box[], lakes: readonly [number, number][][] = []): (x: number, z: number) => number {
  const towns = (x: number, z: number) => {
    let d = Infinity;
    for (const b of old) d = Math.min(d, Math.hypot(Math.max(0, b.minX - x, x - b.maxX), Math.max(0, b.minZ - z, z - b.maxZ)));
    return fade(d - KEEP);
  };
  let rest = lakes.filter((l) => l.length).map((px) => ({ px, at: lakeDistance(px) }));
  const held: ((x: number, z: number) => number)[] = [];
  const share = (x: number, z: number) => {
    let w = towns(x, z);
    for (const at of held) { if (w >= 1) break; w = Math.max(w, fade(at(x, z) - KEEP_LAKE)); }
    return w;
  };
  for (;;) {
    const hit = rest.filter((l) => l.px.some(([x, z]) => share(x, z) > 0));
    if (!hit.length) return share;
    held.push(...hit.map((l) => l.at));
    rest = rest.filter((l) => !hit.includes(l));
  }
}

/** The distance from a point to a lake (0 in it), exact up to `R`, Infinity beyond. `px`: the middles of its pixels. */
export function lakeDistance(px: readonly [number, number][], R = KEEP_LAKE + EASE) {
  const B = 100, key = (i: number, j: number) => i * 100_003 + j;
  const own = new Set(px.map(([x, z]) => key(Math.floor(x / PX), Math.floor(z / PX)))), shore = new Map<number, [number, number][]>();
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of px) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    const i = Math.floor(x / PX), j = Math.floor(z / PX);
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => own.has(key(i + a!, j + b!)))) continue;
    const k = key(Math.floor(x / B), Math.floor(z / B)), l = shore.get(k);
    if (l) l.push([x, z]); else shore.set(k, [[x, z]]);
  }
  return (x: number, z: number): number => {
    if (x < x0 - R || x > x1 + R || z < z0 - R || z > z1 + R) return Infinity;
    if (own.has(key(Math.floor(x / PX), Math.floor(z / PX)))) return 0;
    let d = R;
    const ci = Math.floor(x / B), cj = Math.floor(z / B);
    // ring after ring of squares: none beyond the nearest found
    for (let r = 0; r <= Math.ceil(R / B) && (r - 1) * B < d; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i += Math.abs(j) === r ? 1 : 2 * r || 1)
      for (const [a, b] of shore.get(key(ci + i, cj + j)) ?? []) d = Math.min(d, Math.hypot(a - x, b - z));
    return d >= R ? Infinity : d;
  };
}

/** How far past a made hill's reach (m) its ground goes over from the old to the new. */
export const HILL_EASE = 40;

/** How much of the old ground there is round the made hills (landforms): 1 within a hill's reach, 0 from
 *  HILL_EASE beyond it. A hill was shaped on the old ground, smooth and level there, and its trails and
 *  sledding with it; the new ground has hills and hollows of its own under it (Paradisbacken stands on the
 *  foot of the real Paradishöjden), which would come on top. So a made hill keeps the ground it was made on.
 *  Pure. */
export function hillShare(hills: readonly { x: number; z: number; r: number }[]): (x: number, z: number) => number {
  return (x, z) => {
    let w = 0;
    for (const f of hills) {
      const u = Math.max(0, Math.min(1, (Math.hypot(x - f.x, z - f.z) - f.r) / HILL_EASE));
      w = Math.max(w, 1 - u * u * (3 - 2 * u));
    }
    return w;
  };
}

/** Whether `share` gives any of the old ground in `box` (and `pad` metres round it), looked at every `step`
 *  metres: a town on the new ground whose box no held lake reaches is built on the new alone, byte for byte as
 *  before. Pure. */
export function reaches(share: (x: number, z: number) => number, box: Box, pad: number, step = 10): boolean {
  for (let x = box.minX - pad; x <= box.maxX + pad; x += step) for (let z = box.minZ - pad; z <= box.maxZ + pad; z += step) if (share(x, z) > 0) return true;
  return false;
}
