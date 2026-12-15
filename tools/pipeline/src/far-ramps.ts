// Ramps up to the road bridges over the railway on the light ground (far-bridges.ts judges which they are: `rail`).
// The deck is level, DECK_CLEAR over the highest rail under it plus its slab; from each end the road comes down at
// GRADE (the bridge's own road) or SIDE_GRADE (a smaller road joining on the bank, which gets a ramp of its own from a
// level junction) until it meets the ground. What is written: the deck's height and, for each road down, its line
// with the bank's top along it (its `spines`). The client raises its ground to that bank (light/banks.ts) and lays
// the roads on it as on any ground. A bridge whose ramps don't work out keeps its gap, with the reason.
import type { FarRoad } from './far-roads.ts';

/** The deck's road over the rails (m): clear under its slab, and the slab. */
export const CLEAR = 6.5, SLAB = 0.8;
/** The grade of the bridge's own road; where that doesn't land within LAND m, STEEP (with a bank of at most
 *  STEEP_BANK m); a smaller road joining on the bank. */
export const GRADE = 0.06, STEEP = 0.07, STEEP_BANK = 7.2, SIDE_GRADE = 0.08, LAND = 200;
/** A ramp eases into its grade over EASE m (from the deck, or from a level junction). */
export const EASE = 20;
/** The bank's sides fall 1 in SIDE; its top reaches SHOULDER m beyond the road's edge (so the ground's 5 m grid holds
 *  the road level across); within RAIL_ROOM m of a rail there is no bank (the client's lightWork.ts RAIL_ROOM), and
 *  the top of a bank (its road) stays a metre beyond that. */
export const SIDE = 2, SHOULDER = 3.75, RAIL_ROOM = 3;

type XZ = [number, number];
/** A road down from the deck: its half width with the shoulder (m), and its points x, z with the bank's top y. */
export type Spine = { w: number; pts: [number, number, number][] };
export type Ramps = { ok: true; deck: number; spines: Spine[]; grade: number; met: string[]; lengths: number[]; banks: number[] }
    | { ok: false; why: string };

export type World = {
    /** the ground drawn at (x, z) */
    ground(x: number, z: number): number;
    /** the nearest rail's distance and top within `max` m, or null */
    rail(x: number, z: number, max: number): { d: number; y: number } | null;
    /** is (x, z) in a town's tile? */
    inTile(x: number, z: number): boolean;
    /** a building's footprint within r m of (x, z)? */
    building(x: number, z: number, r: number): boolean;
    /** what the far picture paints at (x, z): a path, a street, water, or null */
    painted(x: number, z: number): string | null;
};

const pts = (r: FarRoad): XZ[] => { const o: XZ[] = []; for (let i = 0; i + 1 < r.p.length; i += 2) o.push([r.p[i]! / 10, r.p[i + 1]! / 10]); return o; };
const dist = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** How far down a ramp has come `d` m from where it starts level, at grade 1 (eased in over EASE m). */
export const eased = (d: number) => (d < EASE ? (d * d) / (2 * EASE) : d - EASE / 2);

/** The ramps of bridge `br` among `roads` (all of the region's, so a road cut at a block's edge goes on), or why not. */
export function rampsOf(br: FarRoad, roads: FarRoad[], world: World): Ramps {
    const bp = pts(br);
    // the deck: over the highest rail anywhere under it
    let top = -Infinity;
    for (let i = 0; i + 1 < bp.length; i++) {
        const [a, b] = [bp[i]!, bp[i + 1]!], l = dist(a, b);
        for (let t = 0; t <= l; t += 1) { const r = world.rail(a[0] + ((b[0] - a[0]) * t) / (l || 1), a[1] + ((b[1] - a[1]) * t) / (l || 1), 4); if (r) top = Math.max(top, r.y); }
    }
    if (top === -Infinity) return { ok: false, why: 'no rail under it' };
    const deck = top + CLEAR + SLAB;
    const ends = new Map<string, { r: FarRoad; p: XZ[] }[]>();
    const key = (p: XZ) => `${Math.round(p[0])}_${Math.round(p[1])}`;
    for (const r of roads) {
        if (r === br) continue;
        const p = pts(r);
        for (const e of [p[0]!, p[p.length - 1]!]) for (const k of [key(e)]) (ends.get(k) ?? ends.set(k, []).get(k)!).push({ r, p });
    }
    // the roads from node n (a road in two graphs, a town's and the region's, is one: the first)
    const touching = (n: XZ, not: FarRoad[]) => {
        const out: { r: FarRoad; p: XZ[] }[] = [];
        for (const x of ends.get(key(n)) ?? []) {
            if (not.includes(x.r) || !(dist(x.p[0]!, n) < 1 || dist(x.p[x.p.length - 1]!, n) < 1)) continue;
            const p = dist(x.p[0]!, n) < 1 ? x.p : [...x.p].reverse();
            const same = out.find((o) => { const k = Math.min(8, o.p.length - 1, p.length - 1); return dist(o.p[1]!, p[1]!) < 1 || (k > 0 && dist(o.p[k]!, p[k]!) < 1.5); });
            if (same) { not.push(x.r); continue; }
            out.push({ r: x.r, p });
        }
        return out;
    };
    for (const grade of [GRADE, STEEP]) {
        const spines: Spine[] = [], used: FarRoad[] = [br], met: string[] = [], lengths: number[] = [], banks: number[] = [];
        let why = '';
        /** Down along road `x` from node `n` at `y`, `s0` m into its ramp (0: level there); on along the next road
         *  where it ends on the bank, and a ramp of its own for each other road joining there. */
        const ramp = (n: XZ, y: number, s0: number, x: { r: FarRoad; p: XZ[] }, g: number, depth: number, line: [number, number, number][]): void => {
            if (why) return;
            if (depth > 12) { why = 'too many roads on one ramp'; return; }
            used.push(x.r);
            const p = x.p;
            let along = 0;
            for (let i = 1; i < p.length; i++) {
                const l = dist(p[i - 1]!, p[i]!);
                for (let t = Math.min(2, l); ; t = Math.min(t + 2, l)) {
                    const px = p[i - 1]![0] + ((p[i]![0] - p[i - 1]![0]) * t) / (l || 1), pz = p[i - 1]![1] + ((p[i]![1] - p[i - 1]![1]) * t) / (l || 1), s = s0 + along + t;
                    const yy = y - g * eased(s), gr = world.ground(px, pz);
                    if (yy <= gr) { line.push([px, pz, gr]); lengths.push(Math.round(s)); return; }
                    line.push([px, pz, yy]);
                    banks.push(yy - gr);
                    if (g === STEEP && yy - gr > STEEP_BANK) { why = `a bank over ${STEEP_BANK} m even at ${STEEP * 100} %`; return; }
                    if (s > LAND) { why = `it doesn't land within ${LAND} m at ${g * 100} %`; return; }
                    if (t >= l) break;
                }
                along += l;
            }
            // it ends on the bank: on along the next road (the same kind first), a level junction where others join
            const at = p[p.length - 1]!, yEnd = line[line.length - 1]![2], more = touching(at, used);
            if (!more.length) { why = `the road ends on the bank at (${at.map(Math.round).join(', ')})`; return; }
            const cont = more.find((m) => m.r.k === x.r.k) ?? more[0]!, junction = more.length > 1;
            if (!junction) { ramp(at, y, s0 + along, cont, g, depth + 1, line); return; }
            spines.push({ w: x.r.w / 2 + SHOULDER, pts: line });
            for (const m of more) {
                if (m !== cont) met.push(`a ${m.r.k} road joining at (${at.map(Math.round).join(', ')}): a ramp of its own at ${SIDE_GRADE * 100} %`);
                const l2: [number, number, number][] = [[at[0], at[1], yEnd]];
                ramp(at, yEnd, 0, m, m === cont && m.r.k === br.k ? g : SIDE_GRADE, depth + 1, l2);
                if (!spines.some((sp) => sp.pts === l2)) spines.push({ w: m.r.w / 2 + SHOULDER, pts: l2 });
            }
        };
        for (const e of [bp[0]!, bp[bp.length - 1]!]) {
            const next = touching(e, used);
            if (!next.length) { why = `no road goes on from the deck at (${e.map(Math.round).join(', ')})`; break; }
            const main = next.find((m) => m.r.k === br.k) ?? next[0]!;
            for (const m of next) {
                if (m !== main) met.push(`a ${m.r.k} road joining at the deck's end (${e.map(Math.round).join(', ')}): a ramp of its own at ${SIDE_GRADE * 100} %`);
                const line: [number, number, number][] = [[e[0], e[1], deck]];
                ramp(e, deck, 0, m, m === main ? grade : SIDE_GRADE, 0, line);
                if (!spines.some((sp) => sp.pts === line)) spines.push({ w: m.r.w / 2 + SHOULDER, pts: line });
            }
        }
        // a road ending on a ramp between its points (the simplified line lost the junction there): a ramp of its own
        for (const r of roads) {
            if (why || used.includes(r)) continue;
            const p = pts(r);
            for (const [e, o] of [[p[0]!, p], [p[p.length - 1]!, [...p].reverse()]] as const) {
                const on = onSpine(spines, e);
                if (!on || on.y - world.ground(e[0], e[1]) <= 0.2 || on.d > r.w / 2 + 2) continue;
                met.push(`a ${r.k} road joining a ramp at (${e.map(Math.round).join(', ')}): a ramp of its own at ${SIDE_GRADE * 100} %`);
                const line: [number, number, number][] = [[e[0], e[1], on.y]];
                ramp(e, on.y, 0, { r, p: o }, SIDE_GRADE, 0, line);
                if (!spines.some((sp) => sp.pts === line)) spines.push({ w: r.w / 2 + SHOULDER, pts: line });
                break;
            }
        }
        if (why) { if (grade === GRADE && /land within/.test(why)) continue; return { ok: false, why }; }
        // what the banks meet: the line (a toe RAIL_ROOM m from a rail), a town's tile, a building, other roads
        for (const sp of spines) for (const [x, z, y] of sp.pts) {
            const h = y - world.ground(x, z);
            if (h <= 0.2) continue;
            const toe = sp.w + SIDE * h, r = world.rail(x, z, sp.w + RAIL_ROOM + 1);
            const nearDeck = dist([x, z], bp[0]!) < sp.w + 2 || dist([x, z], bp[bp.length - 1]!) < sp.w + 2;
            if (r && !nearDeck) return { ok: false, why: `a road on a bank comes within ${RAIL_ROOM + 1} m of the line at (${Math.round(x)}, ${Math.round(z)})` };
            const blk = (px: number, pz: number) => `${Math.floor(px / 5000)}_${Math.floor(-pz / 5000)}`, home = blk(bp[0]![0], bp[0]![1]);
            if ([[x - toe, z - toe], [x + toe, z - toe], [x - toe, z + toe], [x + toe, z + toe]].some(([px, pz]) => blk(px!, pz!) !== home))
                return { ok: false, why: `a bank reaches over a far block's edge at (${Math.round(x)}, ${Math.round(z)}) (a cell reads only its own block's roads)` };
            if (world.inTile(x, z)) return { ok: false, why: `a ramp runs into a town's tile at (${Math.round(x)}, ${Math.round(z)})` };
            if (world.building(x, z, toe)) return { ok: false, why: `a building stands on a bank at (${Math.round(x)}, ${Math.round(z)})` };
        }
        // the banks' footprints (a point, the toe's reach), with a box round them all, and the roads under them
        const foot: [number, number, number][] = [];
        for (const sp of spines) for (const [sx, sz, sy] of sp.pts) { const h = sy - world.ground(sx, sz); if (h > 0.2) foot.push([sx, sz, sp.w + SIDE * h]); }
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (const [x, z, r] of foot) { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); z0 = Math.min(z0, z - r); z1 = Math.max(z1, z + r); }
        for (const r of roads) {
            if (used.includes(r)) continue;
            const p = pts(r);
            if (!p.some(([x, z]) => x >= x0 && x <= x1 && z >= z0 && z <= z1)) continue;
            const hit = p.find(([x, z]) => foot.some(([fx, fz, fr]) => Math.hypot(x - fx, z - fz) < fr));
            if (hit) met.push(`a ${r.k} road under a bank at (${hit.map(Math.round).join(', ')})`);
        }
        // what the far picture paints under the banks' sides (not under a road on them): said, not hidden
        const paint = new Map<string, XZ>(), deckLine: Spine = { w: br.w / 2 + SHOULDER, pts: bp.map(([x, z]) => [x, z, deck] as [number, number, number]) };
        for (const [fx, fz, fr] of foot) for (let v = -fr; v <= fr; v += 4) for (let u = -fr; u <= fr; u += 4) {
            const x = fx + u, z = fz + v;
            if (Math.hypot(u, v) > fr || [...spines, deckLine].some((sp) => (onSpine([{ ...sp, w: sp.w + 8 }], [x, z])?.d ?? Infinity) < sp.w + 8)) continue;
            const what = world.painted(x, z);
            if (what && !paint.has(what)) paint.set(what, [x, z]);
        }
        for (const [what, at] of paint) met.push(`${what} painted under a bank at (${at.map(Math.round).join(', ')})`);
        return { ok: true, deck, spines, grade, met, lengths, banks: [Math.max(0, ...banks)] };
    }
    return { ok: false, why: 'no grade lands it' };
}

/** The nearest point on any spine's line to `e` within its width: how far, and the bank's top there. */
function onSpine(spines: Spine[], e: XZ): { d: number; y: number } | null {
    let best: { d: number; y: number } | null = null;
    for (const sp of spines) for (let i = 0; i + 1 < sp.pts.length; i++) {
        const a = sp.pts[i]!, b = sp.pts[i + 1]!, dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
        const t = l2 ? Math.max(0, Math.min(1, ((e[0] - a[0]) * dx + (e[1] - a[1]) * dz) / l2)) : 0;
        const d = Math.hypot(e[0] - a[0] - dx * t, e[1] - a[1] - dz * t);
        if (d < sp.w && (!best || d < best.d)) best = { d, y: a[2] + (b[2] - a[2]) * t };
    }
    return best;
}
