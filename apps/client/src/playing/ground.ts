// A playground as children play on it: what one can do there and where one gets on, the ways between, clear of all that stands there, a place
// to throw a ball, where a grown-up stands, and the path one comes by. In the tile worker, which knows what stands in the tile. Pure, tested.
import { PLAY_ROOM, SLIDE, swingSeats, type GenTile, type PlayKind, type XZ } from '@elmhood/town-kit';
import { edgeDist } from '../../../../packages/protocol/src/segment.ts';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { PLACES } from '../swings/places.ts';
import { TOYS } from '../swings/toys.ts';
import { groundsOf } from '../world/playgrounds.ts';
import { distToLine } from '../world/nature/clearings.ts';
import type { Site } from '../world/site.ts';

export type Does = 'swing' | 'seesaw' | 'horse' | 'slide' | 'pit' | 'beam' | 'ball';
/** A place to play: `by` beside it, `at` where one gets on, `key` its seat's (none: it has none), `angle` the way its thing runs. */
export type Spot = { does: Does; key: string; x: number; z: number; angle: number; by: XZ; at: XZ; /** which of its two (a pit's corner, a ball's end) */ end: number };
/** `ways[i][j]`: from spot i's `by` to spot j's; the last two are the grown-up's place and where one comes from. Null: none. */
export type Ground = { id: string; x: number; z: number; spots: Spot[]; stand: XZ; gate: XZ; ways: (XZ[] | null)[][] };

/** So much room a child wants beside its middle as it runs (m), and what else keeps its distance. */
const ROOM = 0.35;
/** A ball is thrown so far, and so far off is the path they come by at most (m). */
export const THROW = 4.2, COMES = 45;

const place = (x: number, z: number, angle: number, u: number, v: number): XZ => [x + u * Math.cos(angle) - v * Math.sin(angle), z + u * Math.sin(angle) + v * Math.cos(angle)];
type Box = { x: number; z: number; angle: number; half: readonly [number, number] };
const inBox = (b: Box, x: number, z: number, more: number) => { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.angle), s = Math.sin(b.angle); return Math.abs(dx * c + dz * s) < b.half[0] + more && Math.abs(dz * c - dx * s) < b.half[1] + more; };

export function playGrounds(t: Pick<GenTile, 'id' | 'bounds' | 'roads'>, site: Site): Ground[] {
    const out: Ground[] = [], { minX, maxX, minZ, maxZ } = t.bounds;
    for (const g of groundsOf(t.id)) {
        const things = g.things.filter((p) => p[0] !== 'bench') as [PlayKind, number, number, number][];
        if (things.length < 2) continue;
        const cx = things.reduce((s, p) => s + p[1], 0) / things.length, cz = things.reduce((s, p) => s + p[2], 0) / things.length;
        const boxes: Box[] = things.map(([k, x, z, angle]) => ({ x, z, angle, half: PLAY_ROOM[k] })), near = site.near(cx, cz, COMES + 25);
        const open = (x: number, z: number) => x > minX + 0.4 && x < maxX - 0.4 && z > minZ + 0.4 && z < maxZ - 0.4
            && !near.houses.some(({ it, box }) => x > box.x0 - 1 && x < box.x1 + 1 && z > box.z0 - 1 && z < box.z1 + 1 && (inRing(it.footprint, x, z) || edgeDist(it.footprint, x, z) < ROOM))
            && !near.roads.some(({ it, box }) => it.width > 4 && x > box.x0 - 6 && x < box.x1 + 6 && z > box.z0 - 6 && z < box.z1 + 6 && distToLine([x, z], it.pts) < it.width / 2 + 0.5) && !near.onTrack(x, z, 5) && !near.onArea(x, z, /^(water|parking)$/) && !near.atBarrier(x, z, ROOM) && !near.atPoint(x, z, 0.55);
        const free = (x: number, z: number, more = 0) => !boxes.some((b) => inBox(b, x, z, more)) && open(x, z);
        const clear = (a: XZ, b: XZ) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3); for (let i = 0; i <= n; i++) if (!free(a[0] + ((b[0] - a[0]) * i) / (n || 1), a[1] + ((b[1] - a[1]) * i) / (n || 1))) return false; return true; };

        const spots: Spot[] = [], add = (does: Does, key: string, x: number, z: number, angle: number, by: XZ, at: XZ, end = 0) => { if (free(...by)) spots.push({ does, key, x, z, angle, by, at, end }); };
        const named = (x: number, z: number) => TOYS.find((q) => Math.hypot(q.x - x, q.z - z) < 0.05);
        for (const [k, x, z, a] of things) {
            const P = (u: number, v: number) => place(x, z, a, u, v);
            if (k === 'swings') for (const s of swingSeats(x, z, a)) {
                const p = PLACES.find((q) => Math.hypot(q.x - s.x, q.z - s.z) < 0.05);
                if (p) add('swing', p.key, s.x, s.z, a, P(s.u, 2.55), P(s.u, 0.75));
            } else if (k === 'seesaw') for (const e of [0, 1]) { const o = e ? 1 : -1; add('seesaw', named(x, z)?.seats[e]!.key ?? '', x, z, a, P(2.4 * o, 0), P(1.95 * o, 0), e); }
            else if (k === 'springer') add('horse', named(x, z)?.seats[0]!.key ?? '', x, z, a, P(0, 1.2), P(0, 0.55));
            else if (k === 'tower') { if ([-2.9, -1, 1, 2.85].every((u) => open(...P(u, ROUND)))) add('slide', named(x, z)?.seats[0]!.key ?? '', x, z, a, P(-3.65, 0), P(SLIDE.ladder - 0.2, 0)); }
            else if (k === 'sandpit') for (const e of [0, 1]) { const o = e ? 1 : -1; add('pit', '', x, z, a, P(2.3 * o, 2.3 * o), P(1.95 * o, 1.95 * o), e); }
            else if (k === 'beam') add('beam', '', x, z, a, P(-2.1, 0), P(-1.75, 0));
        }
        // some steps apart on open ground, the nearest to the middle
        const about = (ok: (p: XZ, a: number) => boolean): [XZ, number] | null => { for (let r = 2; r < 13; r += 1) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, p: XZ = [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; if (ok(p, a)) return [p, a]; } return null; };
        const ends = (p: XZ, a: number) => [place(p[0], p[1], a + Math.PI / 2, -THROW / 2, 0), place(p[0], p[1], a + Math.PI / 2, THROW / 2, 0)] as const;
        const ball = about((p, a) => clear(...ends(p, a)));
        if (ball) { const [p, a] = ball; boxes.push({ x: p[0], z: p[1], angle: a + Math.PI / 2, half: [THROW / 2 - 0.3, 0.3] }); ends(p, a).forEach((q, e) => add('ball', '', p[0], p[1], a + Math.PI / 2, q, q, e)); }
        const stand = about((p) => free(p[0], p[1], 0.3) && spots.every((s) => Math.hypot(s.by[0] - p[0], s.by[1] - p[1]) > 1))?.[0];
        if (!stand || spots.length < 3) continue;

        // the ways: straight, or round the corners of what stands there
        const corners = boxes.flatMap((b) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => place(b.x, b.z, b.angle, i! * (b.half[0] + 0.3), j! * (b.half[1] + 0.3)))).filter((p) => free(...p));
        const nodes: XZ[] = [...spots.map((s) => s.by), stand, ...corners], n = nodes.length, m = spots.length + 1, seen = new Map<number, number>();
        const step = (i: number, j: number) => { const k = i < j ? i * n + j : j * n + i; let d = seen.get(k); if (d === undefined) seen.set(k, d = clear(nodes[i]!, nodes[j]!) ? Math.hypot(nodes[i]![0] - nodes[j]![0], nodes[i]![1] - nodes[j]![1]) : Infinity); return d; };
        const from = (s: number): (XZ[] | null)[] => {
            const d = nodes.map((_, i) => (i === s ? 0 : Infinity)), by = nodes.map(() => -1), done = nodes.map(() => false);
            for (;;) {
                let i = -1;
                for (let k = 0; k < n; k++) if (!done[k] && d[k]! < Infinity && (i < 0 || d[k]! < d[i]!)) i = k;
                if (i < 0) break;
                done[i] = true;
                for (let k = 0; k < n; k++) if (!done[k] && d[i]! + Math.hypot(nodes[i]![0] - nodes[k]![0], nodes[i]![1] - nodes[k]![1]) < d[k]!) { const e = d[i]! + step(i, k); if (e < d[k]!) { d[k] = e; by[k] = i; } }
            }
            return nodes.map((_, i) => { if (d[i] === Infinity) return null; const way: XZ[] = []; for (let k = i; k >= 0; k = by[k]!) way.unshift(nodes[k]!); return way; });
        };
        // the path they come by: the nearest place on one that is seen from somewhere on the ground
        const paths = t.roads.filter((r) => !r.tunnel && !r.bridge && r.kind !== 'steps' && r.width <= 4).flatMap((r) => r.pts.slice(1).flatMap((b, i) => { const a = r.pts[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(l / 3)); return Array.from({ length: k }, (_, q): XZ => [a[0] + ((b[0] - a[0]) * q) / k, a[1] + ((b[1] - a[1]) * q) / k]); }))
            .map((p) => ({ p, d: Math.hypot(p[0] - cx, p[1] - cz) })).filter((q) => q.d > 9 && q.d < COMES).sort((a, b) => a.d - b.d);
        let gate: XZ | null = null, last = -1;
        const toStand = from(m - 1);
        for (const { p } of paths) {
            last = nodes.findIndex((q, i) => toStand[i] !== null && clear(p, q));
            if (last >= 0) { gate = p; break; }
        }
        if (!gate) continue;
        const ways = Array.from({ length: m }, (_, i) => (i === m - 1 ? toStand : from(i)));
        const kept = spots.map((_, i) => i).filter((i) => toStand[i] !== null), rows = [...kept, m - 1];
        const toGate = rows.map((i) => { const w = ways[i]![last]; return w ? [...w, gate!] : null; });
        out.push({
            id: g.id, x: cx, z: cz, spots: kept.map((i) => spots[i]!), stand, gate,
            ways: [...rows.map((i, a) => [...rows.map((j) => ways[i]![j]!), toGate[a]!]), [...toGate.map((w) => (w ? [...w].reverse() : null)), null]],
        });
    }
    return out;
}
/** So far to the side of the tower one runs round it, back to its ladder (m). */
export const ROUND = 2.05;
