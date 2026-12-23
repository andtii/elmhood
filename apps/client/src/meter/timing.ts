// What the main thread's time goes to, by system, for the performance overlay (Meter.tsx).
// Off (nobody has the overlay on) a call costs one check and nothing else: no clock is read and
// nothing is allocated. Times are a system's own: what it calls that is timed too isn't counted twice.
import { useFrame } from '@sigx/three';

export const timing = { on: false };

/** ms by system since they were last taken */
const spent = new Map<string, number>();
/** the longest call of a system since they were last taken, when it said what it was */
const longest = new Map<string, { ms: number; what: string }>();
/** ms of timed calls inside the one running now */
let inner = 0;

export function add(label: string, ms: number) { spent.set(label, (spent.get(label) ?? 0) + ms); }

/** Runs `fn` on `label`'s account; `what`: the very thing it does, to tell a hitch by. */
export function timed<T>(label: string, fn: () => T, what?: string): T {
    if (!timing.on) return fn();
    const t0 = performance.now(), outer = inner;
    inner = 0;
    try { return fn(); } finally {
        const ms = performance.now() - t0;
        add(label, ms - inner);
        if (what && ms > (longest.get(label)?.ms ?? 0)) longest.set(label, { ms, what });
        inner = outer + ms;
    }
}

/** Which turn each frame what is made now runs in (`useFrame`'s priority): the lower the sooner, in the order they came within one. The world and what stands before the player
 *  has -1, the player and the rest 0 (Game.tsx, start/later.tsx): so what comes late still runs before the player where it did. */
export const frameTurn = { now: 0 };

type Frame = Parameters<typeof useFrame>[0];

/** The priority of what gathers up what all others have said this frame (patches on the ground, breath): it runs after them,
 *  also after those mounted later, as most of what moves is (Rest.tsx, LATER). */
export const AFTER_ALL = 1;

/** `useFrame`, on `label`'s account. */
export function useTimedFrame(label: string, cb: Frame, priority = frameTurn.now) {
    return useFrame((state, dt) => {
        if (!timing.on) { cb(state, dt); return; }
        const t0 = performance.now(), outer = inner;
        inner = 0;
        try { cb(state, dt); } finally {
            const ms = performance.now() - t0;
            add(label, ms - inner);
            inner = outer + ms;
        }
    }, { priority });
}

/** Moves what has been spent into `into` (ms by system), and what took longest into `what`, and starts again. */
export function take(into: Map<string, number>, what: Map<string, string>) {
    into.clear(); what.clear();
    for (const [k, v] of longest) what.set(k, v.what);
    longest.clear();
    for (const [k, v] of spent) { into.set(k, v); spent.set(k, 0); }
}

/** What the tiles are doing: how many are on their way, and the last one built. */
export const tiles = { coming: 0, last: '', ms: 0 };
