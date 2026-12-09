// Vertical profiles for roads that leave the ground: bridges (layer > 0, bridge=yes) and
// tunnels / underpasses (tunnel=yes), plus the approach edges either side, which become
// embankments or trenches so the road climbs / descends at a sane grade (the DEM knows nothing
// about either). Output: per graded edge, its polyline densified to <= STEP m with the absolute
// road-surface height at each point. Deterministic.
import type { RoadGraph, RoadEdge } from './roads.ts';
import type { XZ } from './osm.ts';
import type { Dem } from './dem.ts';

const STEP = 4;
const LIFT = 0.06;          // road surface above terrain where on the ground (client ROAD_LIFT)
const EXTEND = 170;         // max approach length searched either side, metres
const BRIDGE_CLEAR = 7.3;   // road surface above rail ground where a bridge crosses a track
const ROAD_DEPTH = 5.8;     // road surface below rail ground in a road tunnel (4.7 m clearance + roof)
const PATH_DEPTH = 3.9;     // ... in a foot / cycle tunnel (3 m clearance + roof)
const MIN_BRIDGE = 0.4;     // bridge deck at least this above ground
const ROAD_UNDER = 5.7;     // road surface above a street passing under it (4.7 m clear + deck)
const PATH_UNDER = 4.0;     // ... above a foot / cycle path passing under it (3 m clear + deck)

export type Grade = { pts: XZ[]; h: number[]; ground: number[] };

let memo: Map<string, Grade> | undefined;

export function gradeRoads(g: RoadGraph, rails: XZ[][], dem: Dem): Map<string, Grade> {
  if (memo) return memo;
  const out = new Map<string, Grade>();
  const edges = g.edges;
  const byNode = new Map<string, number[]>();
  edges.forEach((e, i) => { for (const n of [e.from, e.to]) { const l = byNode.get(n); if (l) l.push(i); else byNode.set(n, [i]); } });
  const type = (e: RoadEdge) => (e.tunnel ? 'tunnel' : e.bridge && (e.layer ?? 1) > 0 ? 'bridge' : null);
  const dens = edges.map((e) => densify(e.pts));
  const railSegs: [XZ, XZ][] = [];
  for (const r of rails) for (let i = 0; i + 1 < r.length; i++) railSegs.push([r[i], r[i + 1]]);

  const done = new Uint8Array(edges.length);
  for (let i0 = 0; i0 < edges.length; i0++) {
    const kind = type(edges[i0]);
    if (!kind || done[i0]) continue;
    // a chain of graded edges of the same kind, walked from one end
    const comp = new Set<number>();
    const stack = [i0];
    while (stack.length) {
      const i = stack.pop()!;
      if (comp.has(i)) continue;
      comp.add(i);
      for (const n of [edges[i].from, edges[i].to]) for (const j of byNode.get(n) ?? []) if (!comp.has(j) && type(edges[j]) === kind) stack.push(j);
    }
    for (const i of comp) done[i] = 1;
    // footbridges reached by stairs (e.g. the station footbridge) are hand-modelled structures
    if ([...comp].some((i) => [edges[i].from, edges[i].to].some((n) => (byNode.get(n) ?? []).some((j) => edges[j].kind === 'steps')))) continue;
    const compDeg = (n: string) => (byNode.get(n) ?? []).filter((j) => comp.has(j)).length;
    let start = edges[i0].from;
    for (const i of comp) for (const n of [edges[i].from, edges[i].to]) if (compDeg(n) === 1) { start = n; break; }
    // walk lines until every edge of the component is used
    const pending = new Set(comp);
    while (pending.size) {
      let node = start;
      if (![...pending].some((i) => edges[i].from === node || edges[i].to === node)) {
        const i = [...pending][0]; node = edges[i].from;
      }
      const items: { e: number; rev: boolean }[] = [];
      for (;;) {
        const next = (byNode.get(node) ?? []).find((j) => pending.has(j));
        if (next === undefined) break;
        pending.delete(next);
        const rev = edges[next].to === node;
        items.push({ e: next, rev });
        node = rev ? edges[next].from : edges[next].to;
      }
      if (!items.length) break;
      for (const it of items) done[it.e] = 1;
      grade(items, kind);
    }
  }
  memo = out;
  return out;

  function grade(core: { e: number; rev: boolean }[], kind: 'bridge' | 'tunnel') {
    const walk = edges[core[0].e].kind;
    const isPath = !['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'road', 'track'].includes(walk);
    const maxGrade = isPath ? 0.08 : 0.06;
    const endNode = (it: { e: number; rev: boolean }, atEnd: boolean) => (it.rev !== atEnd ? edges[it.e].to : edges[it.e].from);
    const used = new Set(core.map((c) => c.e));
    const extend = (node: string, dirAway: XZ, name?: string) => {
      const items: { e: number; rev: boolean }[] = [];
      let len = 0, d = dirAway, first = true;
      while (len < EXTEND) {
        const cand = (byNode.get(node) ?? []).filter((j) => !used.has(j) && !type(edges[j]));
        if (!cand.length || (!first && (byNode.get(node) ?? []).length > 2)) break;
        let best = -1, bs = -Infinity;
        for (const j of cand) {
          const p = dens[j], rev = edges[j].to === node;
          const a = rev ? p[p.length - 1] : p[0], b = rev ? p[p.length - 2] : p[1];
          const v = norm([b[0] - a[0], b[1] - a[1]]);
          const s = v[0] * d[0] + v[1] * d[1] + (name && edges[j].name === name ? 0.5 : 0);
          if (s > bs) { bs = s; best = j; }
        }
        if (bs < 0.5) break;
        const rev = edges[best].to === node;
        used.add(best);
        items.push({ e: best, rev });
        const p = rev ? dens[best].slice().reverse() : dens[best];
        len += length(p);
        d = norm([p[p.length - 1][0] - p[p.length - 2][0], p[p.length - 1][1] - p[p.length - 2][1]]);
        node = rev ? edges[best].from : edges[best].to;
        first = false;
      }
      return items;
    };
    const pts0 = oriented(core[0]), ptsN = oriented(core[core.length - 1]);
    const back = extend(endNode(core[0], false), norm([pts0[0][0] - pts0[1][0], pts0[0][1] - pts0[1][1]]), edges[core[0].e].name)
      .map((it) => ({ e: it.e, rev: !it.rev })).reverse();
    const fwd = extend(endNode(core[core.length - 1], true), norm([ptsN[ptsN.length - 1][0] - ptsN[ptsN.length - 2][0], ptsN[ptsN.length - 1][1] - ptsN[ptsN.length - 2][1]]), edges[core[core.length - 1].e].name);
    const items = [...back.map((x) => ({ ...x, core: false })), ...core.map((x) => ({ ...x, core: true })), ...fwd.map((x) => ({ ...x, core: false }))];

    // samples along the whole line
    const S: number[] = [], P: XZ[] = [], G: number[] = [], isCore: boolean[] = [], owner: { item: number; k: number }[] = [];
    let s = 0;
    items.forEach((it, ii) => {
      const p = oriented(it);
      p.forEach((q, k) => {
        if (k === 0 && P.length) { owner.push({ item: ii, k }); s += 0; S.push(s); P.push(q); G.push(dem.height(q[0], q[1])); isCore.push(it.core); return; }
        if (k > 0) s += Math.hypot(q[0] - p[k - 1][0], q[1] - p[k - 1][1]);
        S.push(s); P.push(q); G.push(dem.height(q[0], q[1])); isCore.push(it.core); owner.push({ item: ii, k });
      });
    });
    const N = S.length;
    // targets on the core part
    const T: { s: number; h: number }[] = [];
    let coreMaxG = -Infinity;
    for (let k = 0; k < N; k++) if (isCore[k]) coreMaxG = Math.max(coreMaxG, G[k]);
    for (let k = 0; k < N; k++) {
      if (!isCore[k]) continue;
      if (kind === 'bridge') T.push({ s: S[k], h: G[k] + MIN_BRIDGE });
      else T.push({ s: S[k], h: Math.min(G[k], coreMaxG) - (isPath ? PATH_DEPTH : ROAD_DEPTH) });
    }
    if (kind === 'bridge') for (let k = 0; k + 1 < N; k++) {
      if (!isCore[k] && !isCore[k + 1]) continue;
      for (const [a, b] of railSegs) {
        const x = intersect(P[k], P[k + 1], a, b);
        if (x === null) continue;
        const q: XZ = [P[k][0] + (P[k + 1][0] - P[k][0]) * x, P[k][1] + (P[k + 1][1] - P[k][1]) * x];
        T.push({ s: S[k] + (S[k + 1] - S[k]) * x, h: dem.height(q[0], q[1]) + BRIDGE_CLEAR });
      }
    }
    // streets and paths passing under a bridge keep their clearance (Knutsgatan under Hallandsvägen)
    if (kind === 'bridge') for (let k = 0; k + 1 < N; k++) {
      if (!isCore[k] && !isCore[k + 1]) continue;
      const [p, q] = [P[k], P[k + 1]];
      for (let j = 0; j < edges.length; j++) {
        const o = edges[j];
        if (used.has(j) || type(o) || o.kind === 'steps' || (o.layer ?? 0) > 0) continue;
        const d = dens[j];
        for (let m = 0; m + 1 < d.length; m++) {
          const a = d[m], b = d[m + 1];
          if (Math.max(a[0], b[0]) < Math.min(p[0], q[0]) || Math.min(a[0], b[0]) > Math.max(p[0], q[0])
            || Math.max(a[1], b[1]) < Math.min(p[1], q[1]) || Math.min(a[1], b[1]) > Math.max(p[1], q[1])) continue;
          const x = intersect(p, q, a, b);
          if (x === null) continue;
          const c: XZ = [p[0] + (q[0] - p[0]) * x, p[1] + (q[1] - p[1]) * x];
          T.push({ s: S[k] + (S[k + 1] - S[k]) * x, h: dem.height(c[0], c[1]) + (o.drivable ? ROAD_UNDER : PATH_UNDER) });
        }
      }
    }
    const g0 = G[0] + LIFT, g1 = G[N - 1] + LIFT, L = S[N - 1];
    const h = new Array<number>(N);
    for (let k = 0; k < N; k++) {
      let v = kind === 'bridge' ? -Infinity : Infinity;
      for (const t of T) {
        // grade either side, steepened if the line ends before the ramp would reach the ground
        const before = S[k] < t.s;
        const run = before ? t.s : L - t.s;
        const end = before ? g0 : g1;
        const gr = Math.max(maxGrade, run > 1 ? Math.abs(t.h - end) / run : 0);
        const c = kind === 'bridge' ? t.h - gr * Math.abs(S[k] - t.s) : t.h + gr * Math.abs(S[k] - t.s);
        v = kind === 'bridge' ? Math.max(v, c) : Math.min(v, c);
      }
      const ground = G[k] + LIFT;
      h[k] = kind === 'bridge' ? Math.max(v, ground) : Math.min(v, ground);
    }
    // round the crests / sags a little, keep the ends on the ground
    for (let pass = 0; pass < 3; pass++) {
      const c = h.slice();
      for (let k = 1; k + 1 < N; k++) h[k] = (c[k - 1] + 2 * c[k] + c[k + 1]) / 4;
      h[0] = g0; h[N - 1] = g1;
      for (let k = 0; k < N; k++) {
        const ground = G[k] + LIFT;
        h[k] = kind === 'bridge' ? Math.max(h[k], ground) : Math.min(h[k], ground);
      }
    }
    // write back per edge (in the edge's own direction); approach edges keep only if graded
    items.forEach((it, ii) => {
      const ks: number[] = [];
      for (let k = 0; k < N; k++) if (owner[k].item === ii) ks.push(k);
      if (!ks.length) return;
      const hh = ks.map((k) => r2(h[k])), gg = ks.map((k) => r2(G[k]));
      if (!it.core && hh.every((v, j) => Math.abs(v - gg[j] - LIFT) < 0.03)) return;
      const pts = ks.map((k) => P[k]);
      if (it.rev) { pts.reverse(); hh.reverse(); gg.reverse(); }
      const prev = out.get(edges[it.e].id);
      if (prev && prev.pts.length === pts.length) {
        // shared approach edge: keep the larger departure from the ground
        for (let j = 0; j < pts.length; j++) if (Math.abs(hh[j] - gg[j]) > Math.abs(prev.h[j] - prev.ground[j])) prev.h[j] = hh[j];
      } else out.set(edges[it.e].id, { pts, h: hh, ground: gg });
    });
  }

  function oriented(it: { e: number; rev: boolean }): XZ[] {
    return it.rev ? dens[it.e].slice().reverse() : dens[it.e];
  }
}

/** Splits a graded edge into runs: graded (with heights) and plain (back on the ground). */
export function gradeRuns(gr: Grade): { pts: XZ[]; h?: number[] }[] {
  const off = gr.h.map((v, k) => Math.abs(v - gr.ground[k] - LIFT) > 0.03);
  const runs: { pts: XZ[]; h?: number[] }[] = [];
  let k = 0;
  const n = gr.pts.length;
  while (k < n - 1) {
    const graded = off[k] || off[k + 1];
    let j = k + 1;
    while (j < n - 1 && (off[j] || off[j + 1]) === graded) j++;
    const pts = gr.pts.slice(k, j + 1);
    runs.push(graded ? { pts, h: gr.h.slice(k, j + 1) } : { pts });
    k = j;
  }
  return runs;
}

/** Heights at arbitrary points on (or clipped from) a graded run: nearest-segment interpolation. */
export function heightsAlong(run: { pts: XZ[]; h: number[] }, pts: XZ[]): number[] {
  return pts.map((p) => {
    let best = Infinity, hv = run.h[0];
    for (let i = 0; i + 1 < run.pts.length; i++) {
      const a = run.pts[i], b = run.pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
      const d = Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]);
      if (d < best) { best = d; hv = run.h[i] + (run.h[i + 1] - run.h[i]) * t; }
    }
    return r2(hv);
  });
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const norm = (v: XZ): XZ => { const L = Math.hypot(v[0], v[1]) || 1; return [v[0] / L, v[1] / L]; };
const length = (p: XZ[]) => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };

function densify(pts: XZ[]): XZ[] {
  const out: XZ[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / STEP));
    for (let k = 0; k < n; k++) out.push([r2(ax + ((bx - ax) * k) / n), r2(az + ((bz - az) * k) / n)]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Parameter along p->q where it crosses segment a->b, or null. */
function intersect(p: XZ, q: XZ, a: XZ, b: XZ): number | null {
  const rx = q[0] - p[0], rz = q[1] - p[1], sx = b[0] - a[0], sz = b[1] - a[1];
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((a[0] - p[0]) * sz - (a[1] - p[1]) * sx) / den, u = ((a[0] - p[0]) * rz - (a[1] - p[1]) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}
