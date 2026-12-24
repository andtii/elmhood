// The asphalt between a pavement and a large house: it was laid by the house, not by the town, so it is of another
// grey, with a joint of tar where the pavement ends, and behind it the house has its own drains and what was dug up for its pipes. Where they lie follows from the street and the asphalt
// alone, a guess like the streets' mends (mends.ts, which it is mended by). Pure, tested.
import type { XZ } from '@elmhood/town-kit';
import { hashString } from '@elmhood/protocol';
import { rng } from '../nature/rand.ts';
import type { Poly } from './cut.ts';
import type { MendedStreet } from './mends.ts';

/** A straight piece of it along a street: from `a` to `b` where the pavement ends, `out` away from the street, so deep (m); `far`: how deep at each step from `a` to `b`; `along`: which street, and which side of it. */
export type Forecourt = { a: XZ; b: XZ; out: XZ; deep: number; far: number[]; edge: string; along: string };

/** Looked at so close; one shallower or shorter is only a wide pavement; the deepest there is (m). */
const STEP = 1, SHALLOW = 1.6, SHORT = 5, DEEPEST = 14;

/** Along both sides of a street, `behind` its edge (m) where the pavement ends. `free`: whether a place is asphalt that belongs to a house's front. */
export function forecourtsOf(s: { pts: readonly XZ[]; width: number; edge: string }, behind: number, free: (p: XZ) => boolean): Forecourt[] {
    const all: Forecourt[] = [];
    for (let i = 0; i + 1 < s.pts.length; i++) {
        const [ax, az] = s.pts[i]!, [bx, bz] = s.pts[i + 1]!, L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / STEP);
        if (L < SHORT) continue;
        const t: XZ = [(bx - ax) / L, (bz - az) / L];
        for (const side of [-1, 1]) {
            const out: XZ = [-t[1] * side, t[0] * side], at = (u: number, v: number): XZ => { const o = s.width / 2 + behind + v; return [ax + t[0] * u + out[0] * o, az + t[1] * u + out[1] * o]; };
            let from = -1, deeps: number[] = [];
            for (let k = 0; k <= n + 1; k++) {
                let deep = 0.2;
                while (k <= n && deep <= DEEPEST && free(at(k * STEP, deep))) deep += 0.4;
                for (let by = 0.2; by > 0.02; by /= 2) deep += k <= n && free(at(k * STEP, deep - by)) ? 0 : -by;
                if (deep >= SHALLOW) { if (from < 0) from = k; deeps.push(deep); continue; }
                // (as deep as most of it is)
                if (from >= 0 && (deeps.length - 1) * STEP >= SHORT) all.push({ a: at(from * STEP, 0), b: at((k - 1) * STEP, 0), out, deep: [...deeps].sort((p, q) => p - q)[Math.floor(deeps.length / 2)]!, far: deeps, edge: `${s.edge}:${i}:${side}:${from}`, along: `${s.edge}:${side}` });
                from = -1; deeps = [];
            }
        }
    }
    return all;
}

/** As a street to be mended: along its middle, as wide as it is deep. */
export function asStreet({ a, b, out, deep, edge }: Forecourt): MendedStreet {
    const o = deep / 2;
    return { pts: [[a[0] + out[0] * o, a[1] + out[1] * o], [b[0] + out[0] * o, b[1] + out[1] * o]], width: deep, edge };
}

/** The joint's width; the length of its pieces, and how many of them are left (m). */
const JOINT = 0.034, PIECE = 5, LEFT = 0.8;

/** The joint of tar where the pavement ends, in pieces: here and there it is worn away. */
export function jointOf({ a, b, out, edge }: Forecourt): Poly[] {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / PIECE)), w = JOINT, chance = rng(hashString(edge)), polys: Poly[] = [];
    const at = (u: number, v: number) => [a[0] + (b[0] - a[0]) * u + out[0] * v, 0, a[1] + (b[1] - a[1]) * u + out[1] * v];
    for (let i = 0; i < n; i++) { const end = chance() < 0.5 ? 0 : 0.15 * chance(); if (chance() < LEFT) polys.push([at(i / n, 0), at((i + 1 - end) / n, 0), at((i + 1 - end) / n, w), at(i / n, w)]); }
    return polys;
}

/** One drain to so much of it (m), a little nearer the house than its middle; a shallow one drains to the street. */
const DRAIN_EVERY = 22, DRAINED = 3;

export function drainsOf({ a, b, out, deep, edge }: Forecourt): { p: XZ; t: XZ }[] {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t: XZ = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], first = DRAIN_EVERY * (0.25 + 0.5 * rng(hashString(`${edge} drain`))()), all: { p: XZ; t: XZ }[] = [];
    if (deep >= DRAINED) for (let u = first; u < L - 1; u += DRAIN_EVERY) all.push({ p: [a[0] + t[0] * u + out[0] * deep * 0.55, a[1] + t[1] * u + out[1] * deep * 0.55], t });
    return all;
}

/** The whole of it, in pieces as long as its far side is straight. */
export function groundOf({ a, b, out, far }: Forecourt): Poly[] {
    const n = far.length - 1, polys: Poly[] = [], at = (k: number, v: number) => [a[0] + ((b[0] - a[0]) * k) / n + out[0] * v, 0, a[1] + ((b[1] - a[1]) * k) / n + out[1] * v];
    for (let i = 0; i < n;) {
        let j = i + 1;
        const straight = (to: number) => far.slice(i + 1, to).every((v, k) => Math.abs(v - (far[i]! + ((far[to]! - far[i]!) * (k + 1)) / (to - i))) < 0.06);
        while (j < n && straight(j + 1)) j++;
        polys.push([at(i, JOINT), at(j, JOINT), at(j, far[j]!), at(i, far[i]!)]);
        i = j;
    }
    return polys;
}

/** How much newer (above 0) or paler with age (below) it is than the pavement: -1..1, the same for all of a street's side. */
export const ageOf = ({ along }: Pick<Forecourt, 'along'>) => { const r = rng(hashString(`${along} age`))(); return r < 0.5 ? -0.5 - r : r; };
