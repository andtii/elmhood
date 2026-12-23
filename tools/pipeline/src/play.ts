// What stands on the map's playgrounds (town/play.gen.json, build-play.ts). What the map says stands there stands there; where it says
// only that there is a playground, what one of its size has, close together round its middle: a guess. Pure.
import { edgeDist } from '../../../packages/protocol/src/segment.ts';
import { inRing } from '../../../packages/protocol/src/ring.ts';
import { r2 } from '../../../packages/protocol/src/num.ts';
import { PLAY_ROOM, type PlayKind } from '../../../packages/town-kit/src/play.ts';
import type { XZ } from './osm.ts';

/** A thing: what, where (world x, z) and its long side's way (radians from east towards south); a bench: the way it looks. */
export type Placed = [kind: PlayKind | 'bench', x: number, z: number, angle: number];
/** A playground; `seen`: this many of its things, from the first, are the map's own. */
export type PlayGround = { id: string; seen?: number; things: Placed[] };
/** Is there room for a thing with these half measures here? */
export type Room = (x: number, z: number, angle: number, half: readonly [number, number]) => boolean;

/** The map's words for what stands on a playground that we have. */
const SAYS: Record<string, PlayKind> = {
  swing: 'swings', basketswing: 'basket', slide: 'tower', structure: 'tower', climbingframe: 'tower', springy: 'springer', seesaw: 'seesaw', sandpit: 'sandpit', playhouse: 'playhouse', balancebeam: 'beam',
};
export const saidKind = (t: Record<string, string>): PlayKind | null => (t.amenity || !t.playground ? null : SAYS[t.playground] ?? null);

/** What a playground of so many square metres has, the largest first. */
export function has(area: number): PlayKind[] {
  if (area < 110) return ['sandpit', 'springer'];
  if (area < 210) return ['swings', 'sandpit', 'springer', 'springer'];
  if (area < 420) return ['tower', 'swings', 'sandpit', 'springer', 'springer', 'seesaw'];
  if (area < 900) return ['tower', 'swings', 'basket', 'sandpit', 'playhouse', 'springer', 'springer', 'seesaw', 'beam'];
  return ['tower', 'swings', 'basket', 'swings', 'sandpit', 'playhouse', 'springer', 'springer', 'springer', 'seesaw', 'beam', 'beam'];
}

export const areaOf = (r: readonly XZ[]) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
/** The way of a ring's longest side. */
export function wayOf(r: readonly XZ[]): number {
  let best = 0, a = 0;
  r.forEach((p, i) => { const q = r[(i + 1) % r.length]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > best + 0.01) { best = l; a = Math.atan2(q[1] - p[1], q[0] - p[0]); } });
  return a;
}
const BENCH: readonly [number, number] = [1.1, 0.7], STEP = 0.5, APART = 0.3;
/** So far from its place a thing the map has may be moved to have room (m). */
const NUDGE = 4;

type Box = { x: number; z: number; a: number; half: readonly [number, number] };
const cornersOf = ({ x, z, a, half: [u, v] }: Box, more = 0): XZ[] => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => [x + Math.cos(a) * i * (u + more) - Math.sin(a) * j * (v + more), z + Math.sin(a) * i * (u + more) + Math.cos(a) * j * (v + more)]);
/** Do two turned boxes come nearer each other than APART? */
function meet(p: Box, q: Box): boolean {
  const c = [cornersOf(p, APART / 2), cornersOf(q, APART / 2)];
  for (const a of [p.a, p.a + Math.PI / 2, q.a, q.a + Math.PI / 2]) {
    const [m, n] = c.map((l) => l.map(([x, z]) => x * Math.cos(a) + z * Math.sin(a)));
    if (Math.max(...m!) <= Math.min(...n!) || Math.max(...n!) <= Math.min(...m!)) return false;
  }
  return true;
}

/** Lays out one playground inside `ring`: `said`, what the map has on it and where; `all`: that is all there is. */
export function layOut(ring: readonly XZ[], said: readonly { kind: PlayKind; p: XZ }[], room: Room, all = said.length > 1 || (said.length > 0 && areaOf(ring) < 60)): Omit<PlayGround, 'id'> {
  const way = wayOf(ring), out: Placed[] = [], boxes: Box[] = [];
  const free = (b: Box) => !boxes.some((o) => meet(o, b)) && room(b.x, b.z, b.a, b.half);
  const put = (kind: Placed[0], b: Box, a = b.a) => { boxes.push(b); out.push([kind, r2(b.x), r2(b.z), r2(Math.atan2(Math.sin(a), Math.cos(a)))]); };
  for (const { kind, p: [x, z] } of said) {
    let best: Box | null = null, far = Infinity;
    for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) for (const [t, turned] of [way, way + Math.PI / 2].entries()) {
      const off = Math.hypot(i, j) * STEP, d = off + t * 0.6, b = { x: x + i * STEP, z: z + j * STEP, a: turned, half: PLAY_ROOM[kind] };
      if (d < far && off <= NUDGE && free(b)) { best = b; far = d; }
    }
    if (best) put(kind, best);
  }
  const seen = out.length ? { seen: out.length } : {};
  if (all) return { ...seen, things: out };
  const known = new Set(out.map((o) => o[0]));
  // the places inside; it begins in the middle, well in from the edge, and each next thing stands as near the first as there is room
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), spots: { x: number; z: number; e: number }[] = [];
  for (let x = Math.min(...xs) + STEP / 2; x < Math.max(...xs); x += STEP) for (let z = Math.min(...zs) + STEP / 2; z < Math.max(...zs); z += STEP) if (inRing(ring, x, z)) spots.push({ x, z, e: Math.min(6, edgeDist(ring, x, z)) });
  let from: XZ = boxes.length ? [boxes[0]!.x, boxes[0]!.z] : [xs.reduce((a, b) => a + b, 0) / ring.length, zs.reduce((a, b) => a + b, 0) / ring.length], begun = boxes.length > 0;
  const nearest = (half: readonly [number, number], over: number): Box | null => {
    let best: Box | null = null, least = Infinity;
    for (const { x, z, e } of spots) {
      const d = Math.hypot(x - from[0], z - from[1]) - (begun ? 0 : 2 * e);
      if (d >= least) continue;
      for (const a of [way, way + Math.PI / 2]) {
        const b = { x, z, a, half };
        if (cornersOf(b, -over).every((p) => inRing(ring, ...p)) && free(b)) { best = b; least = d; break; }
      }
    }
    return best;
  };
  for (const kind of has(areaOf(ring))) {
    if (known.has(kind)) continue;
    // (the room round it may reach a little over the edge)
    const b = nearest(PLAY_ROOM[kind], 0.6);
    if (!b) continue;
    // a spring animal's nose this way and that
    put(kind, b, kind === 'springer' ? b.a + ((out.length * 0.9) % 1.5) - 0.7 : b.a);
    if (!begun) { from = [b.x, b.z]; begun = true; }
  }
  // the benches last, beside it all, looking at it
  if (!boxes.length) return { things: out };
  const cx = boxes.reduce((s, b) => s + b.x, 0) / boxes.length, cz = boxes.reduce((s, b) => s + b.z, 0) / boxes.length;
  for (let i = 0; i < (areaOf(ring) < 210 ? 1 : 2); i++) {
    const b = nearest(BENCH, 0);
    if (!b) break;
    // of its two sides the one that looks at the things
    const [nx, nz] = [-Math.sin(b.a), Math.cos(b.a)], s = nx * (cx - b.x) + nz * (cz - b.z) < 0 ? -1 : 1;
    put('bench', b, Math.atan2(nx * s, nz * s));
  }
  return { ...seen, things: out };
}
