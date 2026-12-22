// Streets' lines eased off the houses they run too close to. OpenStreetMap has some a metre or two from a wall, and a car
// keeps to its lane beside the line: it drove through the corner of the house. Where a car's side would come within AIR of
// a wall the line gives way, no more than it takes and no farther than the middle between two houses, and is back where
// the map has it within EASE. The junctions stay, and so do bridges, tunnels and the lines measured by hand. Pure.
import { inRing } from '../../../packages/protocol/src/ring.ts';
import { nearestOnSeg, segsCross } from '../../../packages/protocol/src/segment.ts';
import { MEASURED } from './line-fixes.ts';
import type { RoadEdge } from './roads.ts';

type XZ = [number, number];

/** Half the widest car, and the air it wants to a wall (m). */
export const CAR = 1, AIR = 0.5;
/** Back on the map's line within this (m), and where a junction is nearer than NODE, before it. */
const EASE = 12, NODE = 5;
const STEP = 1;
/** It goes aside by no more than this a metre: between two houses across from each other's ends it would jerk from side to side. */
const SLOPE = 0.2;
/** A line that would move less than this stays (m). */
const LEAST = 0.2;
/** The game's cars keep off these (packages/traffic). */
const QUIET = new Set(['service', 'track']);

/** How far a car's middle is from the street's line (packages/traffic/src/graph.ts). */
export const laneOff = (e: Pick<RoadEdge, 'lanes' | 'oneway' | 'width'>) => {
  const n = Math.max(1, e.lanes);
  return e.oneway ? (n >= 2 ? e.width / 2 - e.width / (2 * n) : 0) : n >= 4 ? e.width / 2 - e.width / (2 * n) : Math.max(1.4, e.width / 4);
};
const smooth = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
const r2 = (v: number) => Math.round(v * 100) / 100;

/** The edge's line, off the houses; the very same when nothing is in its way. */
export function offHouses(e: Pick<RoadEdge, 'way' | 'kind' | 'pts' | 'lanes' | 'oneway' | 'width' | 'bridge' | 'tunnel' | 'drivable'>, houses: readonly XZ[][]): XZ[] {
  const pts = e.pts as XZ[];
  if (!e.drivable || QUIET.has(e.kind) || e.bridge || e.tunnel || MEASURED.has(e.way) || pts.length < 2) return pts;
  const need = laneOff(e) + CAR + AIR, reach = 2 * need + 1;
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  // a house the way goes through, or ends in, isn't beside it
  const near = houses.filter((h) => h.some(([x, z]) => x > x0 - 40 && x < x1 + 40 && z > z0 - 40 && z < z1 + 40)
    && !pts.some(([x, z], i) => inRing(h, x, z) || (i > 0 && h.some((a, k) => segsCross(pts[i - 1]!, pts[i]!, a, h[(k + 1) % h.length]!)))));
  if (!near.length) return pts;
  type At = { p: XZ; s: number; n: XZ; left: number; right: number; kept: boolean };
  const line: At[] = [];
  let s0 = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1]!, pts[i]!], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!l) continue;
    // right of the way it runs, z down the map
    const n: XZ = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], m = Math.max(1, Math.round(l / STEP));
    for (let k = line.length ? 1 : 0; k <= m; k++) line.push({ p: k === m ? b : [a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m], s: s0 + (l * k) / m, n, left: Infinity, right: Infinity, kept: k === 0 || k === m });
    s0 += l;
  }
  for (const q of line) for (const h of near) for (let k = 0; k < h.length; k++) {
    const w = nearestOnSeg(q.p[0], q.p[1], h[k]!, h[(k + 1) % h.length]!);
    if (w.d > reach) continue;
    // how far it is beside it: what lies ahead is no matter of moving aside
    const aside = (w.q[0] - q.p[0]) * q.n[0] + (w.q[1] - q.p[1]) * q.n[1];
    if (Math.abs(aside) < 0.7 * w.d) continue;
    if (aside > 0) q.right = Math.min(q.right, w.d); else q.left = Math.min(q.left, w.d);
  }
  /** What it may move at most to that side, given what stands there. */
  const room = (here: number, there: number) => (there === Infinity ? Infinity : there + here >= 2 * need ? there - need : Math.max(0, (there - here) / 2));
  const push = line.map((q) => (q.left < need && q.left <= q.right ? Math.min(need - q.left, room(q.left, q.right)) : q.right < need ? -Math.min(need - q.right, room(q.right, q.left)) : 0));
  if (!push.some((v) => Math.abs(v) >= LEAST)) return pts;
  const eased = line.map((q) => {
    let v = 0;
    line.forEach((o, j) => { const w = push[j]! * smooth(1 - Math.abs(o.s - q.s) / EASE); if (Math.abs(w) > Math.abs(v)) v = w; });
    v = v > 0 ? Math.min(v, Math.max(0, room(q.left, q.right))) : Math.max(v, -Math.max(0, room(q.right, q.left)));
    return v * smooth(Math.min(q.s, s0 - q.s) / NODE);
  });
  const part = (v: number, sign: number) => Math.max(0, v * sign);
  // (half a step off, as two neighbours on either side of the line share the step between them)
  const moved = line.map((q, i) => {
    const sign = Math.sign(eased[i]!);
    return sign * eased.reduce((least, v, j) => Math.min(least, part(v, sign) + (j === i ? 0 : v * sign > 0 ? SLOPE * Math.abs(line[j]!.s - q.s) : SLOPE * (Math.abs(line[j]!.s - q.s) - STEP / 2))), Infinity);
  });
  const out: XZ[] = [];
  let run: XZ[] = [];
  const end = () => { if (run.length) out.push(...plain(run)); run = []; };
  line.forEach((q, i) => {
    const v = moved[i]!;
    if (Math.abs(v) >= 0.01) run.push([r2(q.p[0] + q.n[0] * v), r2(q.p[1] + q.n[1] * v)]);
    else { end(); if (q.kept) out.push(q.p); }
  });
  end();
  return out;
}

/** A line without the points it can do without (3 cm). */
function plain(pts: XZ[]): XZ[] {
  if (pts.length < 3) return pts;
  const a = pts[0]!, b = pts[pts.length - 1]!;
  let far = 0.03, at = 0;
  for (let i = 1; i < pts.length - 1; i++) { const { d } = nearestOnSeg(pts[i]![0], pts[i]![1], a, b); if (d > far) { far = d; at = i; } }
  return at ? [...plain(pts.slice(0, at + 1)).slice(0, -1), ...plain(pts.slice(at))] : [a, b];
}
