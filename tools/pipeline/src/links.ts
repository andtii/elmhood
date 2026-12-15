// Roads between two towns' road graphs, so that cars drive from one to the other (packages/traffic/src/links.ts): the
// road out there (the far blocks' roads, town/far/r*.json, the same lines the light ground draws) from one graph's dead
// end to the other's, cut at a hand-over point on a straight stretch about half way. Each graph gets its half as
// edges ending at that point (a node with control 'link'), written to town/links.gen.json. Pure.

export type XZ = [number, number];
type FarRoad = { k: string; w: number; l: number; o?: 1; b?: unknown; p: number[] };
export type RoadsNode = { id: string; x: number; z: number; control?: string };
export type RoadsEdge = { id: string; way: string; from: string; to: string; kind: string; drivable: boolean; lanes: number; oneway: boolean; maxspeed: number; width: number; surface: string; pts: number[][] };

/** A hand-over at least this far from a junction, a bridge's ramps or the line (m), on a stretch this straight. */
export const CLEAR = 150, STRAIGHT = 50, BEND = 0.09;
/** Speed limits on a link: OSM's for the road (80 on G 600), lower within SLOW_NEAR m of a bridge's deck (50 there). */
export const SPEED = 80, SLOW = 50, SLOW_NEAR = 300;
/** A link's edges are at most this long (m): a lane counts for the tile of its middle (spawning, packages/traffic
 *  graph.ts tileLanes), so a long one would have no cars near its ends. */
export const PIECE = 200;

const pts = (r: FarRoad): XZ[] => { const o: XZ[] = []; for (let i = 0; i + 1 < r.p.length; i += 2) o.push([r.p[i]! / 10, r.p[i + 1]! / 10]); return o; };
const dist = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const key = (p: XZ) => `${Math.round(p[0])}_${Math.round(p[1])}`;

/** The road from `from` to `to` over `roads` (pieces joined end to end, `kind` first): its points, or null. */
export function chain(roads: FarRoad[], from: XZ, to: XZ, kind: string): { line: XZ[]; pieces: FarRoad[] } | null {
    const adj = new Map<string, { to: string; w: number; r: FarRoad; p: XZ[] }[]>(), at = new Map<string, XZ>();
    for (const r of roads) {
        const p = pts(r);
        if (p.length < 2) continue;
        let L = 0;
        for (let i = 1; i < p.length; i++) L += dist(p[i - 1]!, p[i]!);
        const a = key(p[0]!), b = key(p[p.length - 1]!), w = L * (r.k === kind ? 1 : 5);
        at.set(a, p[0]!); at.set(b, p[p.length - 1]!);
        (adj.get(a) ?? adj.set(a, []).get(a)!).push({ to: b, w, r, p });
        (adj.get(b) ?? adj.set(b, []).get(b)!).push({ to: a, w, r, p: [...p].reverse() });
    }
    const nearest = (q: XZ) => { let best = '', d = Infinity; for (const [k, p] of at) { const e = dist(p, q); if (e < d) { d = e; best = k; } } return d < 2 ? best : ''; };
    const s = nearest(from), t = nearest(to);
    if (!s || !t) return null;
    // Dijkstra (a few hundred pieces: a plain list will do)
    const D = new Map<string, number>([[s, 0]]), prev = new Map<string, { k: string; p: XZ[]; r: FarRoad }>(), done = new Set<string>();
    for (;;) {
        let u = '', du = Infinity;
        for (const [k, d] of D) if (!done.has(k) && d < du) { du = d; u = k; }
        if (!u || u === t) break;
        done.add(u);
        for (const e of adj.get(u) ?? []) if (du + e.w < (D.get(e.to) ?? Infinity)) { D.set(e.to, du + e.w); prev.set(e.to, { k: u, p: e.p, r: e.r }); }
    }
    if (!prev.has(t)) return null;
    const parts: XZ[][] = [], pieces: FarRoad[] = [];
    for (let u = t; u !== s;) { const p = prev.get(u)!; parts.unshift(p.p); pieces.unshift(p.r); u = p.k; }
    const line: XZ[] = [from];
    for (const p of parts) for (const q of p) if (dist(q, line[line.length - 1]!) > 0.05) line.push(q);
    if (dist(line[line.length - 1]!, to) > 0.05) line.push(to); else line[line.length - 1] = to;
    return { line, pieces };
}

/** Along `line`: its cumulative lengths. */
export function lengths(line: XZ[]): number[] {
    const c = [0];
    for (let i = 1; i < line.length; i++) c.push(c[i - 1]! + dist(line[i - 1]!, line[i]!));
    return c;
}
/** The point s m along `line`. */
export function pointAt(line: XZ[], cum: number[], s: number): XZ {
    let i = 0;
    while (i + 2 < line.length && cum[i + 1]! < s) i++;
    const t = (s - cum[i]!) / ((cum[i + 1]! - cum[i]!) || 1);
    return [line[i]![0] + (line[i + 1]![0] - line[i]![0]) * t, line[i]![1] + (line[i + 1]![1] - line[i]![1]) * t];
}
const headingAt = (line: XZ[], cum: number[], s: number) => { const a = pointAt(line, cum, s - 1), b = pointAt(line, cum, s + 1); return Math.atan2(b[1] - a[1], b[0] - a[0]); };

/** The hand-over: the point nearest half way along `line` that is on a straight (heading within BEND rad over
 *  ±STRAIGHT m) and at least CLEAR m from every point in `avoid` (junctions, bridges and their ramps, the line). */
export function handOver(line: XZ[], avoid: XZ[]): { s: number; at: XZ } | null {
    const cum = lengths(line), L = cum[cum.length - 1]!;
    for (let d = 0; d < L / 2 - STRAIGHT; d += 5) for (const s of d ? [L / 2 + d, L / 2 - d] : [L / 2]) {
        if (s < STRAIGHT + 1 || s > L - STRAIGHT - 1) continue;
        const at = pointAt(line, cum, s), h0 = headingAt(line, cum, s);
        let ok = avoid.every((p) => dist(p, at) >= CLEAR);
        for (let o = -STRAIGHT; ok && o <= STRAIGHT; o += 5) { const dh = Math.abs(((headingAt(line, cum, s + o) - h0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI); if (dh > BEND) ok = false; }
        if (ok) return { s, at };
    }
    return null;
}

/** Where a road leaves `line` near `near`: the end of one of `roads` (not one of the line's own `pieces`) within JOINS m
 *  of the line, the nearest to `near` within 30 m; and `line` with that point in it (once, between the two points it
 *  lies between), so a cut can be made there. Null: no road leaves there. */
export function joinOn(roads: FarRoad[], line: XZ[], pieces: FarRoad[], near: XZ): { at: XZ; line: XZ[] } | null {
    let at: XZ | null = null, best = 30;
    for (const r of roads) {
        if (pieces.includes(r)) continue;
        const p = pts(r);
        for (const q of [p[0]!, p[p.length - 1]!]) if (q && offLine(line, q) < JOINS && dist(q, near) < best) { best = dist(q, near); at = q; }
    }
    if (!at) return null;
    if (line.some((q) => dist(q, at!) < 0.05)) return { at, line };
    let k = 0, d = Infinity;
    for (let i = 0; i + 1 < line.length; i++) {
        const a = line[i]!, b = line[i + 1]!, dx = b[0] - a[0], dz = b[1] - a[1];
        const u = Math.max(0, Math.min(1, ((at[0] - a[0]) * dx + (at[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        const e = dist([a[0] + u * dx, a[1] + u * dz], at);
        if (e < d) { d = e; k = i; }
    }
    return { at, line: [...line.slice(0, k + 1), at, ...line.slice(k + 1)] };
}

/** The edges of one side of a link: `line` from the graph's dead end `endId` to the hand-over node `nodeId`, cut where
 *  the speed limit changes (SLOW within SLOW_NEAR of a deck in `decks`), and at each of `cuts` (a point of `line`: a
 *  node with its id, where a road that another link starts from leaves this one). Ids start with `prefix`. */
export function sideEdges(line: XZ[], endId: string, nodeId: string, prefix: string, decks: XZ[], road: { w: number; l: number }, cuts: { at: XZ; id: string }[] = []): { nodes: RoadsNode[]; edges: RoadsEdge[] } {
    const slow = (p: XZ) => decks.some((d) => dist(d, p) < SLOW_NEAR);
    const nodes: RoadsNode[] = [], edges: RoadsEdge[] = [];
    let from = endId, cur: XZ[] = [line[0]!], speed = slow(line[0]!) ? SLOW : SPEED, k = 0;
    const flush = (to: string) => {
        edges.push({ id: `${prefix}:${k++}`, way: prefix, from, to, kind: 'tertiary', drivable: true, lanes: road.l, oneway: false, maxspeed: speed, width: road.w, surface: 'asphalt', pts: cur.map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100]) });
    };
    // the points every PIECE m at most (a cut where a piece is longer), then cut where the speed changes or a piece is long
    const fine: XZ[] = [line[0]!];
    for (let i = 1; i < line.length; i++) {
        const a = line[i - 1]!, b = line[i]!, l = dist(a, b), n = Math.ceil(l / PIECE);
        for (let k = 1; k <= n; k++) fine.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    line = fine;
    let run = 0;
    for (let i = 1; i < line.length; i++) {
        const p = line[i]!, sp = slow(p) ? SLOW : SPEED, cut = cuts.find((c) => dist(c.at, p) < 0.05);
        cur.push(p);
        run += dist(line[i - 1]!, p);
        if ((cut || sp !== speed || run + (i + 1 < line.length ? dist(p, line[i + 1]!) : 0) > PIECE) && i < line.length - 1) {
            run = 0;
            const id = cut ? cut.id : `${prefix}:n${k}`;
            nodes.push({ id, x: Math.round(p[0] * 100) / 100, z: Math.round(p[1] * 100) / 100 });
            flush(id);
            from = id; cur = [p]; speed = sp;
        }
    }
    flush(nodeId);
    return { nodes, edges };
}

/** A dual carriageway where the link meets the graph: the link's `line` starts at `end`, the dead end of one
 *  carriageway, and `twin` is the other's, a few metres beside it. The link meets both MERGE m along: from there a
 *  one-way piece to each, the way its carriageway drives (`endIn`: the graph's lane at `end` leads into the town, so
 *  cars go from the link to `end` and come back from `twin`). The rest of `line`, from the merge node on. Where the
 *  two carriageways are cut far apart along the road, the way to `twin` is longer than an edge may be (PIECE): it is
 *  cut into equal pieces, with nodes between them (`nodes`, besides the merge `node`). */
export const MERGE = 40;
export function twinEnds(line: XZ[], end: RoadsNode, endIn: boolean, twin: RoadsNode, prefix: string, road: { w: number; l: number }): { line: XZ[]; node: RoadsNode; nodes: RoadsNode[]; edges: RoadsEdge[] } {
    const cum = lengths(line), at = pointAt(line, cum, MERGE), r = (p: XZ) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
    const node: RoadsNode = { id: `${prefix}:merge`, x: r(at)[0]!, z: r(at)[1]! };
    const toEnd = [at, ...line.filter((_, i) => cum[i]! < MERGE).reverse()];
    const piece = (id: string, from: string, to: string, p: XZ[]): RoadsEdge => ({ id, way: prefix, from, to, kind: 'tertiary', drivable: true, lanes: 1, oneway: true, maxspeed: SLOW, width: road.w / 2, surface: 'asphalt', pts: p.map(r) });
    // from the twin's end to the merge, in pieces of at most PIECE m
    const t0: XZ = [twin.x, twin.z], n = Math.max(1, Math.ceil(dist(t0, at) / PIECE));
    const stops: XZ[] = Array.from({ length: n + 1 }, (_, i) => [t0[0] + ((at[0] - t0[0]) * i) / n, t0[1] + ((at[1] - t0[1]) * i) / n] as XZ);
    const nodes: RoadsNode[] = stops.slice(1, -1).map((p, i) => ({ id: `${prefix}:twin:n${i + 1}`, x: r(p)[0]!, z: r(p)[1]! }));
    const ids = [twin.id, ...nodes.map((k) => k.id), node.id];
    const twins = stops.slice(1).map((p, i) => endIn
        ? piece(`${prefix}:twin${i ? `:${i}` : ''}`, ids[i]!, ids[i + 1]!, [stops[i]!, p])
        : piece(`${prefix}:twin${i ? `:${i}` : ''}`, ids[i + 1]!, ids[i]!, [p, stops[i]!]));
    const edges = endIn
        ? [piece(`${prefix}:end`, node.id, end.id, toEnd), ...twins]
        : [piece(`${prefix}:end`, end.id, node.id, [...toEnd].reverse()), ...twins.reverse()];
    return { line: [at, ...line.filter((_, i) => cum[i]! > MERGE)], node, nodes, edges };
}

/** A road's end this near a link's line (m) joins it: a junction the hand-over keeps clear of. As wide as a dual
 *  carriageway, whose other half's junctions lie beside the line the link follows. */
export const JOINS = 15;
/** How far `p` is from `line` (m). */
export function offLine(line: XZ[], p: XZ): number {
    let d = Infinity;
    for (let i = 1; i < line.length; i++) {
        const a = line[i - 1]!, b = line[i]!, dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
        const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)) : 0;
        d = Math.min(d, Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]));
    }
    return d;
}
