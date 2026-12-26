// Being hunted: how afraid one is (0..1), by how near what is after one has come, and the heart that beats
// with it. The world closes in by it: the picture draws together and pales at its edges (view/post.ts), the
// mountain and the music go dull, and one hears one's heart and what comes behind (sound.ts). Pure.
import { clamp } from './noise.ts';

/** `k`: how afraid; `beat`: 1 at a heartbeat, on its way to 0; `near`: the nearest it came (m). */
export type Fear = { k: number; beat: number; phase: number; near: number };
export const calm = (): Fear => ({ k: 0, beat: 0, phase: 0, near: 1e9 });
/** Nothing is felt of it from this far (m), all of it within this. */
export const FEAR = { from: 48, full: 5 };
/** So near (m) and away all the same is a close call. */
export const CLOSE = 5;
/** Seconds between two heartbeats. */
export const pulse = (k: number) => 0.95 - 0.57 * k;

/** On by `dt` s with the hunter `dist` m off (null: none). True when the heart beats. */
export function fearful(f: Fear, dist: number | null, dt: number): boolean {
    const want = dist === null ? 0 : clamp((FEAR.from - dist) / (FEAR.from - FEAR.full), 0, 1) ** 1.4;
    // it takes hold at once and lets go slowly
    f.k += (want - f.k) * (1 - Math.exp(-(want > f.k ? 5 : 1.1) * dt)); if (f.k < 0.004) f.k = 0;
    if (dist !== null) f.near = Math.min(f.near, dist);
    f.beat *= Math.exp(-7 * dt); if (!f.k) { f.phase = 0; return false; }
    if ((f.phase += dt / pulse(f.k)) < 1) return false;
    f.phase %= 1; f.beat = 1; return true;
}
