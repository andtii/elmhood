// Takes a garden's paths and drives on from the plot's edge to the street: a plot ends where the street's
// verge begins, or 12 m before the house, and a path that stopped there ended in the grass. Straight on
// where that meets a street, a path or paving, else with a bend to the nearest one. Pure, tested.
import type { GenTile, XZ } from '@elmhood/town-kit';
import { TRACK_CLEAR, type Site } from '../site.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { segMeet } from '../../../../../packages/protocol/src/segMeet.ts';
import type { Gap } from '../nature/gaps.ts';
import type { Garden, Strip } from './plan.ts';

/** No way goes farther than this beyond its plot (m). */
export const REACH = 24;
const STEP = 0.4;
/** So far to the side a path turns to come round something (radians). */
const ROUND = [0.2, -0.2, 0.4, -0.4, 0.6, -0.6];
/** Where no way goes. */
export const SHUT = /^(water|pitch|cemetery|platform|railway)$/;
/** A works' or a shop's land: its ground is hard and bare, so no path is worn there. */
export const YARD = /^(industrial|commercial)$/;
/** A way goes through a hedge, a fence or a wall on the map that it meets across (m of it): it has an opening there. */
const THROUGH = 1.6, OPENS = /^(hedge|fence|wall)$/;
/** A street or a path no farther past the tile's edge than this is as good as reached there (m). */
const PAST = 1.5;
/** A way runs this far in under the street's edge, so no grass shows between (m); it is cut away there (ground/layers.ts). */
const UNDER = 0.4;

export type Way = Strip[] | 'hedge' | null;
/** Does a way that leaves its tile at its `b` go on to a street in the next one (overEdges.ts)? */
export type Beyond = (s: Strip) => boolean;

/** The strip `s` with what takes it to a street; 'hedge' when something on the map it can't go through (a guard rail, a
 *  hedge along its way) stands in it, and it ends there; null when there is no way. */
export function toStreet(s: Strip, site: Site, bounds: GenTile['bounds'], others: readonly XZ[][], beyond: Beyond = () => false): Way {
    const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1, on: XZ = [(s.b[0] - s.a[0]) / l, (s.b[1] - s.a[1]) / l], half = s.w / 2;
    let hedge = false, loose: Strip[] | null = null, over: Strip[] | null = null;
    const outside = ([x, z]: XZ) => x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ;
    /** The street may lie in the next tile: as far as this one goes (the plot itself may reach over the edge). */
    const edge = (u: XZ): XZ => {
        const to = (k: 0 | 1, lo: number, hi: number) => (u[k] > 1e-6 ? (hi - s.b[k]) / u[k] : u[k] < -1e-6 ? (lo - s.b[k]) / u[k] : Infinity), d = Math.min(to(0, bounds.minX, bounds.maxX), to(1, bounds.minZ, bounds.maxZ));
        return [s.b[0] + u[0] * d, s.b[1] + u[1] * d];
    };
    /** From a door that hangs just over the edge: does it come back into its own tile at once? */
    const home = (p: XZ, u: XZ) => [1, 2, 3].some((k) => !outside([p[0] + u[0] * k, p[1] + u[1] * k]));
    /** Where a way from the plot's edge towards `u` comes to a street, or null; at the tile's edge when the street lies right behind it (a tile's
     *  own roads reach some way past it). `loose`: the first way that leaves the tile with no street that near. */
    const go = (u: XZ, far: number): XZ | null => {
        const across = [0, half, -half];
        let through = 0;
        for (let d = 0; d <= far; d += STEP) {
            const p: XZ = [s.b[0] + u[0] * d, s.b[1] + u[1] * d];
            if (outside(p) && !(outside(s.a) && home(p, u))) {
                // (a way that has left its tile bends nowhere in it; one that begins past its edge is as it is)
                if (outside(s.b) && u !== on) return null;
                if (outside(s.a)) { if (beyond(s)) over = [{ ...s, on: true }]; else loose ??= [{ ...s, open: true }]; return null; }
                const e = edge(u), last: Strip = { ...s, a: u === on ? s.a : s.b, b: e }, first = u === on ? [] : [s];
                if (beyond(last)) { over = [...first, { ...last, over: 'b', on: true }]; return null; }
                for (let k = 0; k <= PAST; k += 0.3) if (site.onPaving(e[0] + u[0] * k, e[1] + u[1] * k)) return e;
                loose ??= [...first, { ...last, open: true }];
                return null;
            }
            if (site.onPaving(p[0], p[1])) return [p[0] + u[0] * UNDER, p[1] + u[1] * UNDER];
            if (!site.atBarrier(p[0], p[1], 0.4)) through = 0;
            else if ((through += STEP) > THROUGH || site.atBarrier(p[0], p[1], 0.4, OPENS)) { hedge = true; return null; }
            if (site.onTrack(p[0], p[1], TRACK_CLEAR) || site.atPoint(p[0], p[1], half + 0.2)) return null;
            for (const o of across) {
                const x = p[0] - u[1] * o, z = p[1] + u[0] * o;
                if (site.inHouse(x, z) || site.onArea(x, z, SHUT) || others.some((r) => inRing(r, x, z))) return null;
            }
        }
        return null;
    };
    const end = go(on, REACH);
    if (end) return [{ ...s, b: end }];
    if (over) return over;
    const q = site.street(s.b[0], s.b[1]), d = q ? Math.hypot(q[0] - s.b[0], q[1] - s.b[1]) : 0;
    if (q && d > 0.1 && d < REACH) {
        const u: XZ = [(q[0] - s.b[0]) / d, (q[1] - s.b[1]) / d];
        // (not back through the garden it comes from)
        const bent = u[0] * on[0] + u[1] * on[1] > (s.kind === 'drive' ? 0.5 : 0) ? go(u, REACH) : null;
        if (bent) return [s, { ...s, a: s.b, b: bent }];
        if (over) return over;
    }
    // round what stands right before it: a lamp, a tree
    if (s.kind === 'path') for (const turn of ROUND) {
        const [c, n] = [Math.cos(turn), Math.sin(turn)], beside = go([on[0] * c - on[1] * n, on[1] * c + on[0] * n], REACH / 2);
        if (beside) return [s, { ...s, a: s.b, b: beside }];
        if (over) return over;
    }
    // out of the tile all the same, when nothing better is to be had in it
    if (loose) return loose;
    return hedge ? 'hedge' : null;
}

/** The openings in the map's hedges, fences and walls where the gardens' ways go through them (nature/gaps.ts). */
export function openings(gardens: readonly Pick<Garden, 'strips'>[], barriers: readonly { kind: string; pts: readonly XZ[] }[]): Gap[] {
    const out: Gap[] = [];
    for (const b of barriers) if (OPENS.test(b.kind)) for (let i = 1; i < b.pts.length; i++) for (const g of gardens) for (const s of g.strips) {
        const at = segMeet(s.a, s.b, b.pts[i - 1]!, b.pts[i]!);
        if (at) out.push({ x: at[0], z: at[1], r: s.w / 2 + 0.25 });
    }
    return out;
}

/** A wide drive with a lamp or a tree before it: one car's width of it, along its one side or its other. */
function beside(s: Strip): Strip[] {
    const w = 2.3, off = (s.w - w) / 2, l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1;
    if (s.kind !== 'drive' || off < 0.8) return [];
    const x = (-(s.b[1] - s.a[1]) / l) * off, z = ((s.b[0] - s.a[0]) / l) * off;
    return [1, -1].map((k) => ({ ...s, w, a: [s.a[0] + x * k, s.a[1] + z * k], b: [s.b[0] + x * k, s.b[1] + z * k] }));
}

/** Every garden's ways to the street; one that has nowhere to go goes, a drive with its car. `more`: other ground they don't go through. */
export function waysOut(gardens: Garden[], site: Site, bounds: GenTile['bounds'], beyond?: Beyond, more: readonly XZ[][] = []) {
    for (const g of gardens) {
        const [x, z] = g.plot[0]!, others = [...gardens.filter((o) => o !== g && Math.hypot(o.plot[0]![0] - x, o.plot[0]![1] - z) < 90).map((o) => o.plot), ...more];
        g.strips = g.strips.flatMap((s) => {
            if (s.laid) return [s];
            const near = site.near(s.b[0], s.b[1], REACH + 6), way = toStreet(s, near, bounds, others, beyond) ?? beside(s).map((n) => toStreet(n, near, bounds, others, beyond)).find((n) => n && n !== 'hedge') ?? null;
            // (a path may end at a hedge: one goes round it; nobody drives there)
            if (way === 'hedge' && s.kind === 'path') return [s];
            if ((!way || way === 'hedge') && s.kind === 'drive') g.things = g.things.filter((t) => t.kind !== 'car');
            return way === 'hedge' ? [] : way ?? [];
        });
        if (!g.strips.length) g.things = g.things.filter((t) => t.kind !== 'mailbox');
    }
}
