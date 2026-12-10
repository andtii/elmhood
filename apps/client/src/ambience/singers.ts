// Which birds sing when, and from which tree (pure, tested). Derived from the tile's trees and the
// shared clock, like the animals: players standing together hear the same bird in the same tree.
// A tile has a few territories; each moves to another tree now and then, and in every SLOT its
// bird either sings or doesn't. The season, the hour and the weather decide how often, and who.
import { clamp01, ramp, type Air } from './air.ts';
import type { Species } from './songs.ts';

/** Seconds per slot, and slots a bird stays in one tree. */
export const SLOT = 4;
const STAY = 30;

const hash = (a: number, b: number) => {
    let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b | 0, 0x27d4eb2d);
    h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 13), 0x165667b1);
    return (h ^ (h >>> 16)) >>> 0;
};
const unit = (h: number) => (h >>> 8) / 0x1000000;

type Kind = {
    /** how much it sings per month, January first (0..1) */
    months: number[];
    /** where it lives: forest trees, and all other trees */
    woods: number; town: number;
    /** when it sings */
    time: 'day' | 'dawn' | 'night';
    /** how far it carries (m), how loud */
    reach: number; gain: number;
};
// months:                                J    F    M    A    M    J    J    A    S    O    N    D
const M = (...m: number[]) => m;
export const KIND: Record<Exclude<Species, 'jackdaw'>, Kind> = {
    greattit:  { months: M(0.25, 0.5, 0.9, 1, 0.7, 0.4, 0.15, 0.1, 0.2, 0.15, 0.1, 0.15), woods: 0.7, town: 1, time: 'day', reach: 90, gain: 0.5 },
    blackbird: { months: M(0, 0, 0.5, 1, 1, 1, 0.5, 0, 0, 0, 0, 0), woods: 0.6, town: 1, time: 'dawn', reach: 110, gain: 0.6 },
    chaffinch: { months: M(0, 0, 0.2, 1, 1, 0.8, 0.2, 0, 0, 0, 0, 0), woods: 1, town: 0.6, time: 'day', reach: 90, gain: 0.5 },
    warbler:   { months: M(0, 0, 0, 0.3, 1, 1, 0.6, 0.1, 0, 0, 0, 0), woods: 1, town: 0.4, time: 'day', reach: 80, gain: 0.4 },
    sparrow:   { months: M(0.25, 0.3, 0.5, 0.6, 0.6, 0.6, 0.5, 0.5, 0.4, 0.35, 0.3, 0.25), woods: 0, town: 1, time: 'day', reach: 50, gain: 0.35 },
    robin:     { months: M(0.1, 0.15, 0.5, 0.8, 0.8, 0.5, 0.2, 0.3, 0.6, 0.5, 0.2, 0.1), woods: 1, town: 0.4, time: 'dawn', reach: 60, gain: 0.35 },
    pigeon:    { months: M(0, 0.1, 0.4, 0.7, 0.8, 0.8, 0.6, 0.4, 0.1, 0, 0, 0), woods: 0.6, town: 0.5, time: 'day', reach: 110, gain: 0.5 },
    cuckoo:    { months: M(0, 0, 0, 0, 0.6, 0.5, 0, 0, 0, 0, 0, 0), woods: 0.35, town: 0, time: 'day', reach: 120, gain: 0.35 },
    crow:      { months: M(0.3, 0.3, 0.3, 0.25, 0.15, 0.15, 0.15, 0.2, 0.25, 0.3, 0.3, 0.3), woods: 0.6, town: 0.3, time: 'day', reach: 120, gain: 0.3 },
    owl:       { months: M(0.4, 0.6, 0.6, 0.3, 0.1, 0, 0, 0.1, 0.4, 0.5, 0.4, 0.3), woods: 0.6, town: 0.08, time: 'night', reach: 120, gain: 0.45 },
};
type Singer = keyof typeof KIND;
const SINGERS = Object.keys(KIND) as Singer[];

/** The yearly curve at a day of the year, smooth between the months' middles. */
function season(months: number[], doy: number): number {
    const x = (doy / 365.25) * 12 - 0.5, i = Math.floor(x), f = x - i;
    return months[(i + 12) % 12]! * (1 - f) + months[(i + 13) % 12]! * f;
}

/** How much birds sing by the sun, 0..1: a chorus at dawn, a little less by day, some at dusk. */
export function chorus(a: Pick<Air, 'sun' | 'rising'>): { day: number; dawn: number; night: number } {
    const up = ramp(a.sun, -6, -1), low = ramp(a.sun, -8, -2) * ramp(a.sun, 18, 6);
    return {
        day: up * (a.rising ? 0.45 + 0.55 * ramp(a.sun, 25, 8) : 0.4),
        dawn: Math.max(0.12 * up, low * (a.rising ? 1 : 0.75)),
        night: ramp(a.sun, -5, -9),
    };
}

/** How much each kind sings now, for forest trees or others; returns the sum. */
export function weights(a: Air, forest: boolean, out: number[]): number {
    const c = chorus(a);
    const hush = (1 - 0.75 * clamp01(a.rain + a.snowfall)) * (1 - 0.7 * ramp(a.wind, 7, 15));
    let sum = 0;
    for (let i = 0; i < SINGERS.length; i++) {
        const k = KIND[SINGERS[i]!];
        sum += out[i] = season(k.months, a.doy) * (forest ? k.woods : k.town) * c[k.time] * hush;
    }
    return sum;
}

export type Singing = { tree: number; species: Singer; seed: number; delay: number };

const w: number[] = [];
/**
 * The birds of one tile that start to sing in slot number `slot` (SLOT seconds each), appended to
 * `out`. `seed`: the tile's; `nTrees` and `isForest(tree)`: its trees.
 */
export function singersIn(seed: number, nTrees: number, isForest: (i: number) => boolean, slot: number, a: Air, out: Singing[]): Singing[] {
    if (!nTrees) return out;
    const territories = Math.min(9, 2 + Math.floor(nTrees / 45));
    for (let j = 0; j < territories; j++) {
        const base = hash(seed, j), h = hash(base, slot);
        const stay = Math.floor(slot / STAY + unit(base)); // not all at once
        const at = hash(base ^ 0x5bd1e995, stay);
        const tree = at % nTrees;
        const sum = weights(a, isForest(tree), w);
        if (unit(h) >= Math.min(0.6, sum * 0.16)) continue;
        let u = unit(hash(at, 7)) * sum, i = 0;
        while (i < w.length - 1 && u >= w[i]!) u -= w[i++]!;
        if (w[i]! <= 0) continue;
        out.push({ tree, species: SINGERS[i]!, seed: h, delay: unit(hash(h, 3)) * SLOT });
    }
    return out;
}
