// How a figure's feet go when it walks and runs (pure, tested): the foot that is down stays where it was
// put while the body goes on over it, rolling from heel to toe; the other is lifted and brought forward.
// In body units (a grown figure's metres), for figures with legs as figure.ts makes them.

/** From the leg's pivot (figure.ts legTop) to the shoe's middle: down and forwards; half the shoe's height and length. */
const DOWN = 0.304, AHEAD = 0.035, HALF = 0.058, LONG = 0.12, TOP = 0.36;
/** How far the body goes on over a foot while it is down, at most. */
const REACH = 0.6;
/** Of a walk's stride each foot is down at most this much. */
const DOWN_FOR = 0.6;

/** How long a stride (two steps) is at `v` body units a second. */
export const strideAt = (v: number) => 0.55 + 0.28 * v;
/** How much of a stride of that length each foot is down. */
export const downAt = (stride: number) => Math.min(DOWN_FOR, REACH / stride);

/** Where a leg is: how it is turned (+ forwards), and its pivot's place from its rest: up, and backwards. */
export type Leg = { turn: number; up: number; back: number };

/** The shoe's middle over its lowest point, for a leg turned so. */
const over = (turn: number) => Math.hypot(HALF * Math.cos(turn), LONG * Math.sin(turn));
/** How far the pivot is up from rest for the shoe to touch the ground, turned so. */
export const standing = (turn: number) => DOWN * Math.cos(turn) - AHEAD * Math.sin(turn) + over(turn) - TOP;
/** The shoe's middle, behind the pivot. */
const behind = (turn: number) => -DOWN * Math.sin(turn) - AHEAD * Math.cos(turn);

/** A foot's way from behind (−1) to before (1) while it is in the air, `q` 0..1 of it: off with `k` of the speed the ground had under it, and put down with it. The animals' too (wildlife/gait.ts). */
export const forward = (q: number, k: number) => -1 + 2 * q * q * (3 - 2 * q) - 2 * k * q * (1 - q) * (1 - 2 * q);

/** How far a leg turns to each side for a foot that is down over `way`. */
const widest = (way: number) => Math.min(0.72, way * 1.12);

/**
 * The leg whose foot is put down before the body at phase 0 (0..1 of a stride of length `stride`) and lifted
 * behind it at `down`. `lift`: how high it is brought forward; `kick`: how far up behind it swings, running
 * (radians). `much`: 0 standing still .. 1. Written into `out`.
 */
export function legAt(phase: number, stride: number, down: number, lift: number, kick: number, much: number, out: Leg): Leg {
    const way = stride * down, wide = widest(way), p = phase - Math.floor(phase);
    let turn: number, back: number, up = 0;
    if (p < down) {
        // down: even over the ground, and as far on as the shoe rolls
        const q = p / down;
        turn = wide * (1 - 2 * q);
        back = way * (q - 0.5) + HALF * turn - behind(turn) + behind(0);
    } else {
        // in the air: off with the speed it had, and put down with the ground's again (running, some of it)
        const q = (p - down) / (1 - down), k = Math.min(1.1, (1 - down) / down);
        const e = forward(q, k);
        const s = Math.sin(Math.PI * q);
        turn = wide * e;
        const f = e * 0.5 + 0.5;   // (on past its ends as the leg turns on past them)
        const end = way / 2 - HALF * wide - behind(-wide) + behind(0), start = -way / 2 + HALF * wide - behind(wide) + behind(0);
        back = end + (start - end) * f;
        turn -= kick * s * s * (1 - q);
        up = lift * s * s;
    }
    out.turn = turn * much;
    out.back = back * much;
    out.up = standing(out.turn) + up * much;
    return out;
}

/** Where the shoe is, for a leg so: its lowest point over the ground, and its middle behind the body. */
export const shoeAt = (l: Leg) => ({ height: l.up - standing(l.turn), back: l.back + behind(l.turn) });
