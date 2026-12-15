// Routes over the real track graph: from a portal (where a main track leaves the modelled area)
// through the announced station track to a portal on the other side, never turning sharper than
// a turnout allows. Swedish double track runs on the LEFT, so the left-hand main track is
// preferred for entering and leaving (penalty for the other one, used only when needed).
import { BRANCH, headAt } from '@elmhood/protocol';
import { rail, nodeById, edgeById, line, project, type RailEdge, type P3, type Line } from '../world/rail/railData.ts';

type State = { e: RailEdge; fwd: boolean };
const key = (s: State, layer: number) => `${s.e.id}|${s.fwd ? 1 : 0}|${layer}`;

const exitNode = (s: State) => (s.fwd ? s.e.to : s.e.from);
function dirOut(s: State): [number, number] {
    const p = s.e.pts, a = s.fwd ? p[p.length - 2] : p[1], b = s.fwd ? p[p.length - 1] : p[0];
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
}
function dirIn(s: State): [number, number] {
    const p = s.e.pts, a = s.fwd ? p[0] : p[p.length - 1], b = s.fwd ? p[1] : p[p.length - 2];
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
}

const byNode = new Map<string, RailEdge[]>();
for (const e of rail.edges) for (const id of [e.from, e.to]) { const l = byNode.get(id); if (l) l.push(e); else byNode.set(id, [e]); }

function next(s: State): State[] {
    const n = exitNode(s), [ox, oz] = dirOut(s);
    const out: State[] = [];
    for (const e of byNode.get(n) ?? []) {
        if (e === s.e) continue;
        const t: State = { e, fwd: e.from === n };
        const [ix, iz] = dirIn(t);
        if (ix * ox + iz * oz > 0.82) out.push(t);   // < ~35 degrees: a turnout, not a reversal
    }
    return out;
}

/** Where the branch to Olofström leaves the modelled area, southwards: no portal of the main line's. */
const branchEnds = rail.edges.filter((e) => e.kind === 'branch').flatMap((e) => [e.from, e.to].filter((n) => byNode.get(n)!.length === 1 && nodeById.get(n)!.z > 2000).map((node) => ({ node, side: 'S', edge: e.id })));

/** Portals on a side, the left-hand one (for travel in that direction) first; with `branch`, the south is the branch's. */
function portals(side: 'N' | 'S', entering: boolean, branch = false): { s: State; penalty: number }[] {
    const ps = (branch && side === 'S' ? branchEnds : rail.portals.filter((p) => p.side === side)).map((p) => {
        const e = edgeById.get(p.edge)!;
        const fwd = e.from === p.node;                 // entering: leave the portal node
        const s: State = { e, fwd: entering ? fwd : !fwd };
        return { s, node: nodeById.get(p.node)! };
    });
    if (!ps.length) return [];
    const mx = ps.reduce((a, p) => a + p.node.x, 0) / ps.length, mz = ps.reduce((a, p) => a + p.node.z, 0) / ps.length;
    const scored = ps.map((p) => {
        const [tx, tz] = entering ? dirIn(p.s) : dirOut(p.s);
        const left = (p.node.x - mx) * tz - (p.node.z - mz) * tx;   // left normal of heading (tx, tz) is (tz, -tx)
        return { s: p.s, left };
    }).sort((a, b) => b.left - a.left);
    return scored.map((p, i) => ({ s: p.s, penalty: i === 0 ? 0 : 1500 }));
}

/** Dijkstra over (edge, direction, layer); layer 1 = the target track has been reached. */
function search(starts: { s: State; cost: number; layer: number }[], isTarget: ((e: RailEdge) => boolean) | null, goal: (s: State, layer: number) => number | null): State[] | null {
    type Item = { s: State; layer: number; cost: number; prev: string | null };
    const best = new Map<string, Item>();
    const open: Item[] = [];
    for (const st of starts) {
        const layer = st.layer === 0 && isTarget?.(st.s.e) ? 1 : st.layer;
        const it = { s: st.s, layer, cost: st.cost + st.s.e.len, prev: null };
        const k = key(st.s, layer);
        if (!best.has(k) || best.get(k)!.cost > it.cost) { best.set(k, it); open.push(it); }
    }
    let found: { item: Item; total: number } | null = null;
    while (open.length) {
        open.sort((a, b) => b.cost - a.cost);
        const cur = open.pop()!;
        if (best.get(key(cur.s, cur.layer)) !== cur) continue;
        if (found && cur.cost >= found.total) break;
        const g = goal(cur.s, cur.layer);
        if (g != null && (!found || cur.cost + g < found.total)) found = { item: cur, total: cur.cost + g };
        for (const n of next(cur.s)) {
            const layer = cur.layer === 0 && isTarget?.(n.e) ? 1 : cur.layer;
            const it: Item = { s: n, layer, cost: cur.cost + n.e.len + (n.e.kind === 'main' ? 0 : 20), prev: key(cur.s, cur.layer) };
            const k = key(n, layer);
            const old = best.get(k);
            if (!old || old.cost > it.cost) { best.set(k, it); open.push(it); }
        }
    }
    if (!found) return null;
    const out: State[] = [];
    let it: Item | undefined = found.item;
    while (it) { out.push(it.s); it = it.prev ? best.get(it.prev) : undefined; }
    return out.reverse();
}

export type Route = { line: Line; stop: number | null };

function toLine(states: State[]): Line {
    const pts: P3[] = [];
    for (const s of states) {
        const p = s.fwd ? s.e.pts : s.e.pts.slice().reverse();
        for (let i = pts.length ? 1 : 0; i < p.length; i++) pts.push(p[i]);
    }
    return line(pts);
}

/** Edges of a station track; where the track has a platform, only the edges along it (a
 *  crossover can carry the same number). */
const trackEdge = (track: string) => {
    const stops = rail.stops.filter((s) => s.tracks.includes(track));
    return (e: RailEdge) => {
        if (e.track !== track) return false;
        if (!stops.length) return true;
        const l = line(e.pts);
        return stops.some((s) => project(l, (s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2).d < 15
            || project(l, s.a[0], s.a[1]).d < 15 || project(l, s.b[0], s.b[1]).d < 15);
    };
};
const hasTrack = (track: string) => rail.edges.some((e) => e.track === track);

/** Where people come onto Älmhult's platforms: the station house, and the footbridge's stairs (x, z). */
export const WAY_IN: [number, number] = [3, -3];

/** Where the head of a train of length `len` stops on `l` for `track` (null: no platform found). */
export function stopOn(l: Line, track: string, len: number): number | null {
    for (const st of rail.stops) {
        if (!st.tracks.includes(track)) continue;
        const a = project(l, st.a[0], st.a[1]), b = project(l, st.b[0], st.b[1]);
        if (a.d > 15 || b.d > 15) continue;
        return headAt(Math.min(a.s, b.s), Math.max(a.s, b.s), len, project(l, WAY_IN[0], WAY_IN[1]).s);
    }
    return null;
}

/** Chainage nearest to the station (reference point for passing trains). */
export function stationOn(l: Line): number {
    return project(l, 0, 40).s;
}

const cache = new Map<string, Route | null>();

/** A route for travelling `dir` ('N' | 'S'), via `track` if given ('' = through on the main line; BRANCH = through, to or
 *  from the branch to Olofström).
 *  mode: 'through' (enter and leave), 'in' (enter and end on the track), 'out' (start on the track and leave). */
export function route(dir: string, track: string, mode: 'through' | 'in' | 'out'): Line | null {
    const k = `${dir}|${track}|${mode}`;
    if (cache.has(k)) return cache.get(k)?.line ?? null;
    const from = dir === 'N' ? 'S' : 'N', to = dir === 'N' ? 'N' : 'S';
    const useTrack = track && hasTrack(track) ? track : '';
    const branch = track === BRANCH, exits = portals(to, false, branch);
    const exitPenalty = (s: State) => {
        const n = exitNode(s);
        const p = exits.find((x) => exitNode(x.s) === n && x.s.e === s.e);
        return p ? p.penalty : null;
    };
    let states: State[] | null = null;
    if (mode === 'out') {
        if (!useTrack) { cache.set(k, null); return null; }
        // start on the track edge(s), heading the right way (any direction that can reach an exit)
        const starts = rail.edges.filter(trackEdge(useTrack)).flatMap((e) => [{ s: { e, fwd: true }, cost: 0, layer: 1 }, { s: { e, fwd: false }, cost: 0, layer: 1 }]);
        // begin at the first track edge reached: trim the leading track edges later via stop chainage
        states = search(starts, null, (s) => exitPenalty(s));
    } else {
        const starts = portals(from, true, branch).map((p) => ({ s: p.s, cost: p.penalty, layer: useTrack ? 0 : 1 }));
        if (mode === 'in' && useTrack) {
            // to the track's last edge: it may be several, and the first may end before the platform
            const along = trackEdge(useTrack);
            states = search(starts, along, (s) => (along(s.e) && !next(s).some((n) => along(n.e)) ? 0 : null));
        }
        else states = search(starts, useTrack ? trackEdge(useTrack) : null, (s, layer) => (layer === 1 ? exitPenalty(s) : null));
    }
    const l = states ? toLine(states) : null;
    cache.set(k, l ? { line: l, stop: null } : null);
    return l;
}
