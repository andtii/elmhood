// The overhead line's masts and wires along the electrified tracks: where each stands and what it holds. Pure, tested: drawn
// by trackMesh.ts, and read by whatever must keep clear of a mast (the platforms' things, tools/scripts/platformLands.ts).
import { inOpening, nearestOnSeg, tileId, tileOfWorld } from '@elmhood/protocol';
import { deckOver } from './decks.ts';
import { at, line, nearestTrack, rank, type Line, type P3, type RailData, type RailEdge } from './railData.ts';

export const CONTACT_H = 5.5;          // contact wire above top of rail
export const MESSENGER_H = 6.75, MESSENGER_SAG = 0.7;
/** A mast stays this far from a road deck over the line (decks.ts), moved along the track as far as MAST_SHIFT m; under a
 *  deck the carrying wire hangs at least UNDER_DECK under its slab, as the real ones are lowered there. */
export const DECK_ROOM = 1, MAST_SHIFT = 25, UNDER_DECK = 0.3;
/** ... and this far from the face of an abutment of the railway's own bridges (m). */
const MAST_BANK = 9;
const MAST_SPAN = 55;

export type Mast = { tile: string; x: number; z: number; R: number; dx: number; dz: number; off: number; attach: P3 };
export type Span = { tile: string; a: P3; b: P3 };
/** per graph (Älmhult's, a town's): the edges' ids repeat between them */
const catenaries = new WeakMap<RailData, { masts: Mast[]; spans: Span[] }>();

function buildChains(data: RailData): Line[] {
    const edges = data.edges.filter((e) => e.electrified)
        .sort((a, b) => rank(a) - rank(b) || b.len - a.len || (a.id < b.id ? -1 : 1));
    const byNode = new Map<string, RailEdge[]>();
    for (const e of edges) for (const id of [e.from, e.to]) { const l = byNode.get(id); if (l) l.push(e); else byNode.set(id, [e]); }
    const used = new Set<string>();
    const chains: Line[] = [];
    const dirAt = (e: RailEdge, atEnd: boolean): [number, number] => {
        // direction of travel leaving the edge at that end (outwards)
        const p = e.pts, a = atEnd ? p[p.length - 2] : p[1], b = atEnd ? p[p.length - 1] : p[0];
        const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
        return [dx / l, dz / l];
    };
    for (const start of edges) {
        if (used.has(start.id)) continue;
        used.add(start.id);
        let pts: P3[] = start.pts.slice();
        for (const forward of [true, false]) {
            let cur = start, curAtEnd = forward;
            for (;;) {
                const node = curAtEnd ? cur.to : cur.from;
                const [ox, oz] = dirAt(cur, curAtEnd);
                let best: { e: RailEdge; fromStart: boolean; dot: number } | null = null;
                for (const e of byNode.get(node) ?? []) {
                    if (used.has(e.id)) continue;
                    const fromStart = e.from === node;
                    const [ix, iz] = dirAt(e, !fromStart); // pointing out of e at that node -> invert
                    const dot = -(ix * ox + iz * oz);
                    if (dot > 0.985 && (!best || dot > best.dot)) best = { e, fromStart, dot };
                }
                if (!best) break;
                used.add(best.e.id);
                if (forward) {
                    const ep = best.fromStart ? best.e.pts : best.e.pts.slice().reverse(); // starts at node
                    pts = pts.concat(ep.slice(1));
                } else {
                    const ep = best.fromStart ? best.e.pts.slice().reverse() : best.e.pts; // ends at node
                    pts = ep.slice(0, -1).concat(pts);
                }
                cur = best.e; curAtEnd = best.fromStart;
            }
        }
        chains.push(line(pts));
    }
    return chains;
}

/** Within this of a platform's line (m) one stands on it; and so far from the middle of any track a mast there stands: 2.4 m from the edge. */
const PLATFORM = 5, BEHIND = 4.1;
/** The mast for the overhead line `s` m along chain `ch` (the k-th: its stagger), where the wire is held, and whether a
 *  road deck is over the mast, its arm or that point (DECK_ROOM m round its outline counting). */
function mastAt(ch: ReturnType<typeof buildChains>[number], s: number, k: number, data: RailData) {
    const o = { x: 0, y: 0, z: 0, tx: 0, tz: 1, i: 0 };
    at(ch, s, o, o.i);
    const a = at(ch, Math.max(0, s - 3), { ...o }), b = at(ch, Math.min(ch.len, s + 3), { ...o });
    let tx = b.x - a.x, tz = b.z - a.z;
    const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
    const nx = -tz, nz = tx;                       // left of the chain direction
    const stagger = k % 2 ? 0.2 : -0.2;
    const wx = o.x + nx * stagger, wz = o.z + nz * stagger;
    const attach: P3 = [wx, o.y + CONTACT_H, wz];
    // mast side: the nearest clear spot (no other track within 2.6 m), up to 13 m out; on a platform farther from every
    // track, behind the strip one waits behind and clear of the trains' doors, and only for the track right by it; else on
    // the track's other side
    let pick: { side: number; off: number; clear: number } | null = null;
    /** Is it a platform there? (Its line may run along either of its edges, but on that side of the track.) */
    const waits = (side: number, x: number, z: number) => data.stops.some((p) => { const n = nearestOnSeg(x, z, p.a, p.b); return n.d < PLATFORM && ((n.q[0] - o.x) * nx + (n.q[1] - o.z) * nz) * side > 0; });
    for (const side of [1, -1]) {
        for (let off = 3.1; off <= 13; off += 0.5) {
            const px = o.x + nx * side * off, pz = o.z + nz * side * off;
            if (nearestTrack(px, pz, waits(side, px, pz) ? Math.max(BEHIND, off - 1) : 2.6, undefined, data)) continue;
            const near = nearestTrack(o.x + nx * side * 4.5, o.z + nz * side * 4.5, 12, undefined, data);
            const clear = near ? near.d : 99;
            if (!pick || off < pick.off - 0.01 || (Math.abs(off - pick.off) < 0.01 && clear > pick.clear)) pick = { side, off, clear };
            break;
        }
    }
    if (!pick) return { attach, mast: null, underDeck: deckOver(wx, wz, DECK_ROOM) !== null };
    const mx = o.x + nx * pick.side * pick.off, mz = o.z + nz * pick.side * pick.off;
    const t = tileOfWorld(mx, mz);
    const ddx = wx - mx, ddz = wz - mz, dl = Math.hypot(ddx, ddz) || 1;
    // (nor in what passes under the railway's own bridges, or in the bank beside it)
    let underDeck = inOpening(mx, mz, MAST_BANK);
    for (let f = 0; f <= 1 && !underDeck; f += 0.25) underDeck = deckOver(mx + ddx * f, mz + ddz * f, DECK_ROOM) !== null;
    return { attach, underDeck, mast: { tile: tileId(t.tx, t.ty), x: mx, z: mz, R: o.y, dx: ddx / dl, dz: ddz / dl, off: dl, attach } as Mast };
}

/** The carrying wire's height `f` of the way along span a..b: its sag, and under a road deck (decks.ts) at least
 *  UNDER_DECK under its slab, but over the contact wire. */
export function messengerY(a: P3, b: P3, f: number): number {
    const x = a[0] + (b[0] - a[0]) * f, z = a[2] + (b[2] - a[2]) * f, yc = a[1] + (b[1] - a[1]) * f;
    const ym = yc + (MESSENGER_H - CONTACT_H) - MESSENGER_SAG * 4 * f * (1 - f), under = deckOver(x, z, DECK_ROOM);
    return under === null ? ym : Math.max(yc + 0.25, Math.min(ym, under - UNDER_DECK));
}

/** The masts and wires of `data`, worked out the first time somebody asks. */
export function getCatenary(data: RailData) {
    if (!catenaries.has(data)) { const parts = catenaryParts(data); while (!parts.next().done); }
    return catenaries.get(data)!;
}
/** The same some masts at a time (PART), for a long line: what getCatenary gives is there after the last. */
const PART = 60;
export function* catenaryParts(data: RailData) {
    const masts: Mast[] = [], spans: Span[] = [];
    let laid = 0;
    for (const ch of buildChains(data)) {
        if (ch.len < 60) continue;
        const n = Math.max(1, Math.ceil((ch.len - 10) / MAST_SPAN));
        const attach: P3[] = [];
        for (let k = 0; k <= n; k++) {
            if (++laid % PART === 0) yield;
            const s0 = 5 + (k * (ch.len - 10)) / n;
            // where a road deck is over it (decks.ts), the mast goes along the track to the nearest clear place
            let placed: ReturnType<typeof mastAt> | null = null;
            for (let d = 0; d <= MAST_SHIFT && !placed; d++) for (const sg of d ? [1, -1] : [1]) {
                const s = Math.min(ch.len, Math.max(0, s0 + sg * d)), m = mastAt(ch, s, k, data);
                if (m && !m.underDeck) { placed = m; break; }
            }
            placed ??= mastAt(ch, s0, k, data);
            if (!placed) continue;
            attach.push(placed.attach);
            if (placed.mast) masts.push(placed.mast);
        }
        for (let k = 0; k + 1 < attach.length; k++) {
            const t = tileOfWorld(attach[k][0], attach[k][2]);
            spans.push({ tile: tileId(t.tx, t.ty), a: attach[k], b: attach[k + 1] });
        }
    }
    if (!catenaries.has(data)) catenaries.set(data, { masts, spans });
}
