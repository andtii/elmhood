// What the main thread's time goes to, by system, for the performance overlay (Meter.tsx).
// Off (nobody has the overlay on) a call costs one check and nothing else: no clock is read and
// nothing is allocated. Times are a system's own: what it calls that is timed too isn't counted twice.
import { useFrame } from '@sigx/three';

export const timing = { on: false };

/** ms by system since they were last taken */
const spent = new Map<string, number>();
/** ms of timed calls inside the one running now */
let inner = 0;

export function add(label: string, ms: number) { spent.set(label, (spent.get(label) ?? 0) + ms); }

/** Runs `fn` on `label`'s account. */
export function timed<T>(label: string, fn: () => T): T {
    if (!timing.on) return fn();
    const t0 = performance.now(), outer = inner;
    inner = 0;
    try { return fn(); } finally {
        const ms = performance.now() - t0;
        add(label, ms - inner);
        inner = outer + ms;
    }
}

type Frame = Parameters<typeof useFrame>[0];

/** `useFrame`, on `label`'s account. */
export function useTimedFrame(label: string, cb: Frame) {
    return useFrame((state, dt) => {
        if (!timing.on) { cb(state, dt); return; }
        const t0 = performance.now(), outer = inner;
        inner = 0;
        try { cb(state, dt); } finally {
            const ms = performance.now() - t0;
            add(label, ms - inner);
            inner = outer + ms;
        }
    });
}

/** Moves what has been spent into `into` (ms by system) and starts again. */
export function take(into: Map<string, number>) {
    into.clear();
    for (const [k, v] of spent) { into.set(k, v); spent.set(k, 0); }
}

/** What the tiles are doing: how many are on their way, and the last one built. */
export const tiles = { coming: 0, last: '', ms: 0 };
