// Mountain-bike trails (MTB) down Paradisbacken (pure, tested in trails.test.ts). Each one winds
// from the top down the hill at an even grade, turning in a hairpin at the edges of its side of
// the hill: the blue one gentle enough to ride up, the red one steeper and twistier. They are
// made from the hill itself (packages/protocol/src/landforms.ts), so they follow it if it moves.
// The trees on them are cleared (world/tileIndex.ts), and they are drawn by Mtb.tsx.
import { LANDFORMS, lift, type Landform } from '@elmhood/protocol';
import type { Clearing, XZ } from '../world/nature/clearings.ts';

export type MtbTrail = {
    id: string;
    name: string;
    /** its marks' colour */
    colour: string;
    /** half the width of the ridden dirt (m) */
    half: number;
    /** from the top down to the foot: world x, z every few metres */
    pts: XZ[];
    /** its length (m) */
    len: number;
};

/** How a trail runs down a hill: which side (angle from the top, world atan2(z, x)), how far round
 *  it may wander each way before a hairpin, how steep (rise per metre along it), which way first. */
export type Plan = { id: string; name: string; colour: string; half: number; side: number; spread: number; grade: number; turn: 1 | -1 };

export const PLANS: Plan[] = [
    { id: 'bla', name: 'Blå leden', colour: '#2f6fd6', half: 0.8, side: -0.55, spread: 0.5, grade: 0.08, turn: 1 },
    { id: 'rod', name: 'Röda leden', colour: '#d8342c', half: 0.6, side: 0.45, spread: 0.32, grade: 0.15, turn: -1 },
];

/** Starts this far from the top (m) and runs on this far past the foot (m). */
const FROM = 6, PAST = 10;

/** A trail down hill `f` by plan `p`, a point every `every` metres. */
export function makeTrail(f: Landform, p: Plan, every = 3): MtbTrail {
    const at = (d: number, a: number): XZ => [f.x + d * Math.cos(a), f.z + d * Math.sin(a)];
    const pts: XZ[] = [at(FROM, p.side)];
    let d = FROM, a = p.side, dir: number = p.turn, len = 0, since = 0;
    const dd = 0.25;
    while (d < f.r + PAST) {
        // how far round it must go for this step down to be no steeper than the grade
        const dh = lift(f, f.x + d, f.z) - lift(f, f.x + d + dd, f.z);
        const ds = dh / p.grade, round = ds > dd ? Math.sqrt(ds * ds - dd * dd) : 0;
        let na = a + (dir * round) / d;
        // a hairpin at the edge of its side of the hill
        const hairpin = Math.abs(na - p.side) > p.spread;
        if (hairpin) { dir = -dir; na = a + (dir * round) / d; }
        const step = Math.hypot(dd, round);
        // (a point at every hairpin, so the line between two never cuts the corner downhill)
        if (hairpin && since > 0) { pts.push(at(d, a)); since = 0; }
        d += dd; a = na; len += step; since += step;
        if (since >= every) { pts.push(at(d, a)); since = 0; }
    }
    pts.push(at(d, a));
    return { id: p.id, name: p.name, colour: p.colour, half: p.half, pts, len };
}

/** The trails of every hill that is a sledding hill in winter: in summer it is for bikes. */
export const MTB_TRAILS: MtbTrail[] = LANDFORMS.filter((f) => f.sled).flatMap((f) => PLANS.map((p) => makeTrail(f, p)));

/** A place `back` m before a trail's end, `side` m beside it (to the right of the way down), and the way it runs there. */
export function besideFoot(t: MtbTrail, back: number, side: number): { x: number; z: number; ux: number; uz: number } {
    let i = t.pts.length - 1, left = back;
    for (; i > 1; i--) {
        const l = Math.hypot(t.pts[i]![0] - t.pts[i - 1]![0], t.pts[i]![1] - t.pts[i - 1]![1]);
        if (left <= l) break;
        left -= l;
    }
    const [ax, az] = t.pts[i - 1]!, [bx, bz] = t.pts[i]!, l = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / l, uz = (bz - az) / l;
    return { x: bx - ux * left - uz * side, z: bz - uz * left + ux * side, ux, uz };
}

/** The middle of the row of bicycle hoops by each hill's red trail's foot (Mtb.tsx). */
export const HOOPS = MTB_TRAILS.filter((t) => t.id === 'rod').map((t) => besideFoot(t, 4, 4.5));

/** Where no tree may stand: the trails and a metre and a half either side, and round the bicycles
 *  (a spruce's branches reach some 4 m). */
export const MTB_CLEARINGS: Clearing[] = [
    ...MTB_TRAILS.map((t) => ({ pts: t.pts, r: t.half + 1.5 })),
    ...HOOPS.map((h): Clearing => ({ pts: [[h.x, h.z]], r: 7 })),
];

/** A dirt kicker on a trail for the BMXes: its foot at (x, z), facing down the trail (ux, uz), `len` m
 *  long rising `h` m over the ground to its lip, `w` m wide. */
export type Jump = { x: number; z: number; ux: number; uz: number; len: number; h: number; w: number };

/** The kickers down a trail (a 22° face: the bikes ride up to 24°): on its straight stretches only (no hairpin from the run-up to the
 *  landing), the first `from` m below the top, at least `every` m apart, none in the last `end` m. */
export function trailJumps(t: MtbTrail, every = 32, from = 20, end = 18): Jump[] {
    const pts = t.pts, out: Jump[] = [];
    const segs: { ax: number; az: number; ux: number; uz: number; l: number; at: number }[] = [];
    let at = 0;
    for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i]!, l = Math.hypot(bx - ax, bz - az);
        if (l < 1e-6) continue;
        segs.push({ ax, az, ux: (bx - ax) / l, uz: (bz - az) / l, l, at });
        at += l;
    }
    const dirAt = (d: number) => segs.find((s) => d >= s.at && d < s.at + s.l) ?? segs[segs.length - 1]!;
    let last = -1e9;
    for (let d = from; d < at - end; d += 1) {
        if (d - last < every) continue;
        // straight from 6 m before the foot to 12 m past it: the run-up, the kicker and the landing
        const a = dirAt(d - 6), b = dirAt(d + 12), c = dirAt(d);
        if (a.ux * b.ux + a.uz * b.uz < 0.97 || a.ux * c.ux + a.uz * c.uz < 0.97) continue;
        const k = d - c.at;
        out.push({ x: c.ax + c.ux * k, z: c.az + c.uz * k, ux: c.ux, uz: c.uz, len: 2.5, h: 1.0, w: 2.2 });
        last = d;
    }
    return out;
}

/** The red trail's kickers: that is the BMX run (paradis/). */
export const JUMPS: Jump[] = MTB_TRAILS.filter((t) => t.id === 'rod').flatMap((t) => trailJumps(t));
