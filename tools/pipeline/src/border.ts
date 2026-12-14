// The world's end at the border of Älmhults kommun (town/kommun.gen.json): what of the country outside is kept
// as scenery, and how far out (BEYOND, packages/protocol/src/kommun.ts). Nothing there has a name, a town or a
// place to go to. Used by everything that writes town/far, the line and the links, and by build-border.ts,
// which cuts the committed files. Pure but for reading the border's file.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BEYOND, inKommun, outsideBy, type Kommun } from '../../../packages/protocol/src/kommun.ts';
import { regionPieces, type Box, type Piece } from './region.ts';

export { BEYOND };
export type Border = Pick<Kommun, 'rings'> & Partial<Box>;
type XZ = [number, number];

export const loadBorder = (root = join(import.meta.dirname, '../../..')): Kommun => JSON.parse(readFileSync(join(root, 'town/kommun.gen.json'), 'utf8'));

/** Is (x, z) in the kommun or at most `beyond` m outside it? */
export const within = (k: Border, x: number, z: number, beyond = 0) => (beyond > 0 ? outsideBy(k, x, z) <= beyond : inKommun(k, x, z));

/** How far one sees at most (m): the far blocks nearer the border than this are kept. */
export const VIEW = 4000;

/** How near the kommun a square comes (m): 0 when they share land. */
export function boxOutsideBy(k: Border, b: Box, step = 250): number {
  let best = Infinity;
  for (let x = b.minX; x <= b.maxX; x += step) for (let z = b.minZ; z <= b.maxZ; z += step) { const d = outsideBy(k, x, z); if (d === 0) return 0; if (d < best) best = d; }
  return best;
}

/** The far blocks' squares: those seen from inside the kommun, in the region (town/region.json) or just round it.
 *  The region is a box and the kommun isn't: its far corners have no block (on the town map they are open land). */
export function farPieces(region: Box, k: Border): Piece[] {
  const near = { minX: region.minX - 5000, maxX: region.maxX + 5000, minZ: region.minZ - 5000, maxZ: region.maxZ + 5000 };
  return regionPieces(near).filter((p) => boxOutsideBy(k, p) < VIEW);
}

/** Which blocks a run is for: those named in `args` (`<px>_<py>`), with `--new` those that have no file yet (the region has
 *  grown: what is there stays as it is, though the map it was made from has changed since), else all. `file`: a block's file. */
export function wanted(args: string[], file: (id: string) => string): (id: string) => boolean {
  const named = new Set(args.flatMap((a) => a.split(/\s+/)).filter((a) => /^-?\d+_-?\d+$/.test(a)));
  if (named.size) return (id) => named.has(id);
  return args.includes('--new') ? (id) => !existsSync(file(id)) : () => true;
}

/** Where between `a` (kept) and `b` (not) the line leaves what is kept, to a centimetre. */
export function crossing(a: XZ, b: XZ, keep: (x: number, z: number) => boolean): number {
  let lo = 0, hi = 1;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  while ((hi - lo) * l > 0.01) { const t = (lo + hi) / 2; if (keep(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) lo = t; else hi = t; }
  return lo;
}

/** The parts of a line that `keep` keeps, cut where it leaves and comes back (looked at every `step` m). */
export function cutLine(pts: XZ[], keep: (x: number, z: number) => boolean, step = 25): XZ[][] {
  const out: XZ[][] = [];
  let cur: XZ[] | null = null;
  const at = (a: XZ, b: XZ, t: number): XZ => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const push = (p: XZ) => { const q = cur![cur!.length - 1]; if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-3) cur!.push(p); };
  const end = () => { if (cur && cur.length > 1) out.push(cur); cur = null; };
  let was = keep(...pts[0]!);
  if (was) cur = [pts[0]!];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= n; k++) {
      const p = at(a, b, (k - 1) / n), q = k === n ? b : at(a, b, k / n), now = keep(...q);
      if (was && !now) { push(at(p, q, crossing(p, q, keep))); end(); }
      if (!was && now) { cur = []; push(at(q, p, crossing(q, p, keep))); }
      if (now && k === n) push(b);
      was = now;
    }
  }
  end();
  return out;
}

/** A far block's roads up to BEYOND.roads outside the kommun. A bridge is kept whole, with its ramps, or not at all. */
export function cutRoads<R extends { p: number[]; b?: unknown }>(roads: R[], k: Border): R[] {
  const keep = (x: number, z: number) => within(k, x, z, BEYOND.roads);
  return roads.flatMap((r) => {
    const pts: XZ[] = [];
    for (let i = 0; i + 1 < r.p.length; i += 2) pts.push([r.p[i]! / 10, r.p[i + 1]! / 10]);
    if (r.b) return keep(...pts[0]!) ? [r] : [];
    const parts = cutLine(pts, keep);
    // (untouched: the same numbers as they were)
    if (parts.length === 1 && parts[0]!.length === pts.length && parts[0]!.every((p, i) => Math.hypot(p[0] - pts[i]![0], p[1] - pts[i]![1]) < 0.05)) return [r];
    return parts.map((q) => ({ ...r, p: q.flatMap(([x, z]) => [Math.round(x * 10), Math.round(z * 10)]) }));
  });
}

type RailNode = { id: string; x: number; y: number; z: number };
type RailPortal = { node: string; side: 'N' | 'S'; edge: string };
type RailEdge = { id: string; from: string; to: string; kind: string; pts: [number, number, number][] };

/** The railway up to BEYOND.line outside the kommun. A track that goes on is cut there: its end is a node of its
 *  own (kind `border`), and on a main track a portal, as where the line leaves the region. Pieces out there joined to
 *  nothing that reaches the kommun go too. */
export function cutRail<N extends RailNode, E extends RailEdge, P extends RailPortal>(nodes: N[], edges: E[], portals: P[], k: Border): { nodes: N[]; edges: E[]; portals: RailPortal[]; cut: string[] } {
  const keep = (x: number, z: number) => within(k, x, z, BEYOND.line), cut: RailPortal[] = [], out: E[] = [], made: N[] = [];
  const r2 = (v: number) => Math.round(v * 100) / 100;
  for (const e of edges) {
    const ok = e.pts.map((p) => keep(p[0], p[2]));
    if (ok.every(Boolean)) { out.push(e); continue; }
    if (ok[0] === ok[ok.length - 1]) continue;   // wholly outside (nothing goes out and comes back that far off)
    const fwd = ok[0]!, pts = fwd ? e.pts : e.pts.toReversed(), i = (fwd ? ok : ok.toReversed()).lastIndexOf(true), a = pts[i]!, b = pts[i + 1]!;
    const t = crossing([a[0], a[2]], [b[0], b[2]], keep), end: [number, number, number] = [r2(a[0] + (b[0] - a[0]) * t), r2(a[1] + (b[1] - a[1]) * t), r2(a[2] + (b[2] - a[2]) * t)];
    const kept = [...pts.slice(0, i + 1), end], node = `b${e.id}`;
    made.push({ id: node, x: end[0], y: end[1], z: end[2], kind: 'border' } as unknown as N);
    if (e.kind === 'main') cut.push({ node, side: end[2] < 0 ? 'N' : 'S', edge: e.id });
    out.push(fwd ? { ...e, to: node, pts: kept } : { ...e, from: node, pts: kept.toReversed() });
  }
  // what still hangs together with a track inside the kommun
  const at = new Map<string, E[]>();
  for (const e of out) for (const n of [e.from, e.to]) (at.get(n) ?? at.set(n, []).get(n)!).push(e);
  const held = new Set(out.filter((e) => e.pts.some((p) => within(k, p[0], p[2])))), todo = [...held];
  while (todo.length) { const e = todo.pop()!; for (const n of [e.from, e.to]) for (const f of at.get(n)!) if (!held.has(f)) { held.add(f); todo.push(f); } }
  const left = out.filter((e) => held.has(e)), used = new Set(left.flatMap((e) => [e.from, e.to]));
  return { nodes: [...nodes, ...made].filter((n) => used.has(n.id)).sort((a, b) => (a.id < b.id ? -1 : 1)), edges: left,
    portals: [...portals, ...cut].filter((p) => used.has(p.node)).sort((a, b) => (a.node < b.node ? -1 : 1)), cut: made.map((n) => n.id).filter((id) => used.has(id)) };
}
