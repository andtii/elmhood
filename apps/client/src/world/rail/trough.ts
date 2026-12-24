// The cable trough along the main line: a concrete channel level with the ground, its lids a metre long, which the signals' and the crossings' cables
// lie in. Along the line's one side, past the masts' feet, and left out where something else is: a road or path, a platform, a bridge, another track.
// Which side it lies on is a guess, by rule (the east, or the south where the line runs that way). Pure but for the builder it draws into.
import { tint, type SurfaceBuilder } from '../ground/builder.ts';
import { deckOver } from './decks.ts';
import { overBridge } from './bridges.ts';
import { nearestTrack, type RailData, type RailEdge } from './railData.ts';
import type { Section } from './rails.ts';

/** From the track's middle to the trough's (m): past the masts' feet and the signals'. Its half width, and how far its lids stand over the ground. */
export const TROUGH = 3.85;
const HALF = 0.19, OVER = 0.05, DEEP = 0.6;
/** Its height goes by the ground at these places along it (m). */
const STEADY = [-6, -4, -2, 0, 2, 4, 6];
/** Its lids lie no higher than this over the rails' tops (m; less than 0: under them), some ten centimetres over the ballast's crown. Where the ground is
 *  higher, a bank by a bridge or the side of a cutting, it goes down into the earth, twice as fast as that rises, and not up over it. */
export const HIGHEST = -0.1;
const level = (y: number, top: number) => (y > top + HIGHEST ? top + HIGHEST - Math.min(DEEP, 2 * (y - top - HIGHEST)) : y);
/** Each tile draws it to its own border, and there it lies on the ground, which the two have the same just there; over this far from it (m) it comes to its own height. */
const EASE = 8;

/** No other track is nearer its middle than this (m), on whichever side. */
const ROOM = 2.6;
const LID = tint('#a09d96'), SIDE = tint('#7d7a74');

/** Which side of `e`'s way at S it lies on: 1 or -1 (times the normal (-tz, tx)). */
export const troughSide = (S: Section): 1 | -1 => { const nx = -S.tz, nz = S.tx; return nx + 0.3 * nz > 0 ? 1 : -1; };

/** Is there a trough beside `e` at S? `taken`: a road, a platform or such is at (x, z). */
export function hasTrough(e: RailEdge, S: Section, data: RailData, taken: (x: number, z: number) => boolean): boolean {
    if (!e.electrified || e.kind !== 'main') return false;
    const s = troughSide(S), at = (o: number): [number, number] => [S.x - S.tz * s * o, S.z + S.tx * s * o], [x, z] = at(TROUGH);
    if (overBridge(x, z, S.y) || deckOver(x, z, 1.5) !== null) return false;
    // (the line's own side only: nothing of the railway beyond it)
    const n = nearestTrack(x, z, TROUGH - 0.1, undefined, data), far = nearestTrack(...at(TROUGH + 4), 4 + TROUGH - 0.3, undefined, data);
    if ((n && n.d < Math.max(ROOM, TROUGH - 0.4)) || far) return false;
    return ![-0.6, 0, 0.6].some((o) => taken(...at(TROUGH + o)));
}

/** It goes down into the earth before a platform's end: from so far off (m), and it is DEEP down this near. */
const DOWN = [9, 4] as const;
/** How far down it has gone at S (m), by where the platforms are. */
export function sinks(S: Section, walled: (x: number, z: number) => boolean): number {
    const o = troughSide(S) * TROUGH, x = S.x - S.tz * o, z = S.z + S.tx * o;
    for (let d = 0; d < DOWN[0]; d += 0.5) if (walled(x + S.tx * d, z + S.tz * d) || walled(x - S.tx * d, z - S.tz * d)) return DEEP * Math.min(1, (DOWN[0] - d) / (DOWN[0] - DOWN[1]));
    return 0;
}

/** A piece of it that shows between two that are in the earth is at least so long (m): shorter ones would be scraps of lid in the grass. */
const SHOWS = 15;
/** Which sections `S` of a track have it: those of `has` whose ground, `land` at the trough, is low enough for it to show, in pieces of some length, and
 *  two more past each end of one, where it goes down. */
export function troughShown(S: readonly Section[], has: (i: number) => boolean, land: (S: Section) => number): (i: number) => boolean {
    const ups: boolean[] = [], longs: boolean[] = [], up = (i: number) => (ups[i] ??= has(i) && land(S[i]!) + OVER <= S[i]!.y + HIGHEST);
    const long = (i: number): boolean => {
        if (i < 0 || i >= S.length || !up(i)) return false;
        if (longs[i] !== undefined) return longs[i]!;
        let a = i, b = i;
        while (a > 0 && S[i]!.s - S[a]!.s < SHOWS && up(a - 1)) a--;
        while (b < S.length - 1 && S[b]!.s - S[a]!.s < SHOWS && up(b + 1)) b++;
        // (where it ends at a road or a platform, or the track does, it isn't the earth that hides the rest)
        const hidden = (k: number) => k >= 0 && k < S.length && has(k);
        return longs[i] = S[b]!.s - S[a]!.s >= SHOWS || !hidden(a - 1) && !hidden(b + 1);
    };
    return (i) => has(i) && [0, -1, 1, -2, 2].some((k) => long(i + k));
}

/** Draws it from A to B, on the ground `land(S, o, along)`, o m to the side and so far on; `far`: how far along it is from the trough at a section to the tile's border (m); `ends`: which of its ends are open to see; `under`: how far it has gone down there (m). */
export function layTrough(b: SurfaceBuilder, A: Section, B: Section, land: (S: Section, o: number, along: number) => number, far: (S: Section) => number, type: number, ends: [boolean, boolean], under: (S: Section) => number = () => 0) {
    const row = (S: Section) => {
        const s = troughSide(S), nx = -S.tz * s, nz = S.tx * s, on = (o: number, d: number) => land(S, s * o, d);
        const mid = STEADY.reduce((q, d) => q + on(TROUGH, d), 0) / STEADY.length;
        // (as steady as a real one, over the ground's coarse folds, and never under them)
        const d = far(S), k = Math.min(1, d / EASE), w = k * k * (3 - 2 * k), near = Math.min(1.5, d);
        const fold = Math.max(...[TROUGH - HALF, TROUGH + HALF].flatMap((o) => [-near, 0, near].map((q) => on(o, q)))), here = on(TROUGH, 0);
        const y = (here + OVER) * (1 - w) + Math.max(mid + OVER, fold + 0.02) * w, over = level(Math.max(y, here + 0.02 + (fold - here) * w), S.y) - under(S);
        return { S, nx, nz, y: over, p: [TROUGH - HALF, TROUGH + HALF].map((q) => [S.x + nx * q, S.z + nz * q] as const) };
    };
    const a = row(A), c = row(B);
    const v = (r: typeof a, k: 0 | 1, y: number, n: readonly [number, number, number], col: typeof LID, u: number) => b.v(r.p[k]![0], y, r.p[k]![1], n[0], n[1], n[2], col, u, k ? HALF * 2 : 0, type, 0.9);
    const UP = [0, 1, 0] as const, t = [v(a, 0, a.y, UP, LID, A.s), v(a, 1, a.y, UP, LID, A.s), v(c, 1, c.y, UP, LID, B.s), v(c, 0, c.y, UP, LID, B.s)] as const;
    b.triUp(t[0], t[1], t[2]); b.triUp(t[0], t[2], t[3]);
    for (const k of [0, 1] as const) {
        const g = k ? 1 : -1, n = [a.nx * g, 0, a.nz * g] as const;
        b.quadFacing(v(a, k, a.y, n, SIDE, A.s), v(c, k, c.y, n, SIDE, B.s), v(c, k, c.y - DEEP, n, SIDE, B.s), v(a, k, a.y - DEEP, n, SIDE, A.s), n[0], n[2]);
    }
    for (const [i, r] of [a, c].entries()) if (ends[i]) {
        const g = i ? 1 : -1, n = [r.S.tx * g, 0, r.S.tz * g] as const;
        b.quadFacing(v(r, 0, r.y, n, SIDE, 0.5), v(r, 1, r.y, n, SIDE, 0.5), v(r, 1, r.y - DEEP, n, SIDE, 0.5), v(r, 0, r.y - DEEP, n, SIDE, 0.5), n[0], n[2]);
    }
}

/** The parts of the way along `S` whose trough is in the box, cut where it crosses the box's border: from and to, and whether the trough goes on beyond each (`has` at a section). */
export function* troughIn(S: readonly Section[], { minX, maxX, minZ, maxZ }: { minX: number; maxX: number; minZ: number; maxZ: number }, has: (i: number) => boolean): Generator<[Section, Section, boolean, boolean]> {
    const inside = (q: Section) => { const s = troughSide(q) * TROUGH, x = q.x - q.tz * s, z = q.z + q.tx * s; return x >= minX && x < maxX && z > minZ && z <= maxZ; };
    const mix = (a: Section, b: Section, f: number): Section => { const m = (p: number, q: number) => p + (q - p) * f; return { x: m(a.x, b.x), y: m(a.y, b.y), z: m(a.z, b.z), tx: m(a.tx, b.tx), tz: m(a.tz, b.tz), s: m(a.s, b.s) }; };
    for (let i = 0; i + 1 < S.length; i++) {
        const a = S[i]!, b = S[i + 1]!, p = inside(a), q = inside(b);
        if ((!p && !q) || !has(i) || !has(i + 1)) continue;
        let from = a, to = b;
        if (p !== q) {
            // where it crosses: half and half again
            let lo = 0, hi = 1;
            for (let k = 0; k < 24; k++) { const f = (lo + hi) / 2; if (inside(mix(a, b, f)) === p) lo = f; else hi = f; }
            if (p) to = mix(a, b, lo); else from = mix(a, b, hi);
        }
        yield [from, to, from === a && (!i || !has(i - 1)), to === b && (i + 2 >= S.length || !has(i + 2))];
    }
}
