// Mountain-bike trails (MTB) down Paradisbacken (pure, tested in trails.test.ts). Each one winds
// from the top down the hill at an even grade, turning in a hairpin at the edges of its side of
// the hill: the blue one gentle enough to ride up, the red one steeper and twistier. They are
// made from the hill itself (packages/protocol/src/landforms.ts), so they follow it if it moves.
// The trees on them are cleared (world/tileIndex.ts), and they are drawn by Mtb.tsx.
import { LANDFORMS, lift, segDist, type Landform } from '@elmhood/protocol';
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

/** Where no tree may stand: the trails and a metre and a half either side. */
export const MTB_CLEARINGS: Clearing[] = MTB_TRAILS.map((t) => ({ pts: t.pts, r: t.half + 1.5 }));

/** A banked bend round a hairpin: a flat round of dirt about (x, z), and a bank on its outer side, whose middle lies
 *  towards (ox, oz). `half`: the trail's. */
export type Bend = { x: number; z: number; ox: number; oz: number; half: number };
/** The round is IN m wide (its radius), the bank rises from there to its crest at CREST, H high, and is down again at OUT;
 *  it goes ROUND rad to each side of its middle, lower towards its ends. No steeper than what a bicycle climbs (24°). */
export const BANK = { IN: 2, CREST: 4.4, OUT: 7.2, H: 0.62, ROUND: 1.75 };

/** How high the bend's dirt is over the ground, `d` m from its middle, `a` rad round from its bank's. */
export function bankAt(d: number, a: number): number {
    const { IN, CREST, OUT, H, ROUND } = BANK, e = Math.min(1, (ROUND - Math.abs(a)) / 0.6);
    if (d <= IN || d >= OUT || e <= 0) return 0;
    const t = d < CREST ? (d - IN) / (CREST - IN) : (OUT - d) / (OUT - CREST);
    return H * t * t * (3 - 2 * t) * e * e * (3 - 2 * e);
}

/** The bends of a trail: where it turns back sharply. */
export function bendsOf(t: MtbTrail): Bend[] {
    const out: Bend[] = [];
    for (let i = 1; i + 1 < t.pts.length; i++) {
        const [ax, az] = t.pts[i - 1]!, [x, z] = t.pts[i]!, [bx, bz] = t.pts[i + 1]!;
        const u = Math.hypot(x - ax, z - az), v = Math.hypot(bx - x, bz - z);
        if (u < 0.05 || v < 0.05) continue;
        const ux = (x - ax) / u, uz = (z - az) / u, vx = (bx - x) / v, vz = (bz - z) / v;
        if (ux * vx + uz * vz > -0.2) continue;
        // out of it is on ahead of whoever comes in: the round lies a little back from the point where the lines meet
        const ox = ux - vx, oz = uz - vz, l = Math.hypot(ox, oz);
        out.push({ x: x - (ox / l) * 1.2, z: z - (oz / l) * 1.2, ox: ox / l, oz: oz / l, half: t.half });
    }
    return out;
}
export const BENDS: Bend[] = MTB_TRAILS.flatMap(bendsOf);
/** ...and no tree on their banks. */
export const BEND_CLEARINGS: Clearing[] = BENDS.map((b) => ({ pts: [[b.x, b.z]], r: BANK.OUT + 0.8 }));

/** The hills with trails, with all that belongs to them. */
const HILLS = LANDFORMS.filter((f) => f.sled).map((f) => ({ x: f.x, z: f.z, r: f.r + PAST + BANK.OUT }));
const LINES = MTB_TRAILS.map((t) => ({ half: t.half + 0.5, pts: t.pts }));
/** How well the ground holds a wheel in a turn: 0 off the trails, 1.3 on their packed dirt, 2.2 in a banked bend. */
export function holdAt(x: number, z: number): number {
    if (!HILLS.some((f) => Math.hypot(x - f.x, z - f.z) < f.r)) return 0;
    if (BENDS.some((b) => Math.hypot(x - b.x, z - b.z) < BANK.OUT)) return 2.2;
    return LINES.some((t) => t.pts.some((b, i) => i > 0 && segDist(x, z, t.pts[i - 1]!, b) < t.half)) ? 1.3 : 0;
}

/** A dirt kicker on a trail for the BMXes: its foot at (x, z), facing down the trail (ux, uz), `len` m
 *  long rising `h` m over the ground to its lip, `w` m wide. Behind the lip it slopes down again over JUMP_BACK m: gently
 *  enough to roll down slowly, and to ride up for whoever comes up the trail (with the hill's own slope under 24°). */
export const JUMP_BACK = 4.2;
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
    const bends = bendsOf(t);
    let last = -1e9;
    for (let d = from; d < at - end; d += 1) {
        if (d - last < every) continue;
        // straight from 6 m before the foot to 12 m past it: the run-up, the kicker and the landing
        const a = dirAt(d - 6), b = dirAt(d + 12), c = dirAt(d);
        if (a.ux * b.ux + a.uz * b.uz < 0.97 || a.ux * c.ux + a.uz * c.uz < 0.97) continue;
        // ...and off the banks
        if (bends.some((e) => [d, d + 2.5 + JUMP_BACK].some((q) => Math.hypot(c.ax + c.ux * (q - c.at) - e.x, c.az + c.uz * (q - c.at) - e.z) < BANK.OUT + 1.5))) continue;
        const k = d - c.at;
        out.push({ x: c.ax + c.ux * k, z: c.az + c.uz * k, ux: c.ux, uz: c.uz, len: 2.5, h: 1.0, w: 2.2 });
        last = d;
    }
    return out;
}

/** The red trail's kickers: that is the BMX run (paradis/). */
export const JUMPS: Jump[] = MTB_TRAILS.filter((t) => t.id === 'rod').flatMap((t) => trailJumps(t));

/** Is (x, z) on a kicker, or so near that a bicycle's probe meets it, whichever way one rides? */
export const onJump = (x: number, z: number) => JUMPS.some((j) => {
    const dx = x - j.x, dz = z - j.z, along = dx * j.ux + dz * j.uz;
    return along > -4 && along < j.len + JUMP_BACK + 4 && Math.abs(dz * j.ux - dx * j.uz) <= j.w / 2;
});

/** Distance to a lip down the face, including the few metres where a bicycle's
 *  obstacle probe would see the ramp as a wall. Only on the approach side. */
export function lipAhead(x: number, z: number, yaw: number) {
    for (const j of JUMPS) {
        const dx = x - j.x, dz = z - j.z;
        const along = dx * j.ux + dz * j.uz;
        if (along < -4 || along > j.len || Math.abs(dz * j.ux - dx * j.uz) > j.w / 2) continue;
        if (-Math.sin(yaw) * j.ux - Math.cos(yaw) * j.uz > 0.9) return j.len - along;
    }
    return Infinity;
}
