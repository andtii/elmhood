// What one hears of a fire: the flames' soft flutter, and the wood crackling, snaps in bouts with a pop now and then. Made of noise
// (ambience/engine.ts), from where the fire is. How loud, and what a snap is: pure, tested.
import { FIRE_PLACES } from '@elmhood/protocol';
import type { AmbienceEngine, Grain } from '../ambience/engine.ts';
import { carry } from '../ambience/mix.ts';
import { me } from '../state.ts';
import { burning } from './state.ts';

/** A fire is heard so far off (m). */
export const FIRE_EAR = 32;
/** One `d` m away, burning `k` (0..1): how loud its flames are and how bright, how loud its snaps, and how many bouts of them a second
 *  (the embers go on snapping, seldom, as the flames die down). */
export const fireSound = (d: number, k: number) => {
    const near = k > 0 ? carry(Math.max(0, d - 1.5), FIRE_EAR) : 0;
    return { flames: 0.075 * near * k, bright: 260 + 420 * near * k, snaps: 0.6 * near * (0.45 + 0.55 * k), often: 1.2 + 3.6 * k };
};
/** A bout: a few dry snaps close together, one in seven of them opened by a pop, one in twelve ending in sap hissing out. */
export function snaps(r: () => number): Grain[] {
    const out: Grain[] = [], n = 1 + Math.floor(r() ** 2 * 6);
    let t = r() * 0.08;
    if (r() < 1 / 7) out.push({ t, d: 0.09, f: 420 + 300 * r(), q: 0.8, g: 1.6 }, { t, d: 0.014, f: 2600, q: 0.6, g: 2 });
    for (let i = 0; i < n; i++) {
        out.push({ t, d: 0.006 + 0.016 * r(), f: 1500 + 4200 * r(), q: 0.7 + r(), g: 0.35 + 1.5 * r() ** 2 });
        t += 0.012 + 0.09 * r() ** 2;
    }
    if (r() < 1 / 12) out.push({ t, d: 0.5 + 0.6 * r(), f: 4200, q: 1.2, g: 0.12 });
    return out;
}

class FireSounds {
    /** Ten times a second (ambience/townSounds.ts); `pan`: where a thing at (x, z) is heard. */
    tick(engine: AmbienceEngine, dt: number, now: number, pan: (x: number, z: number) => number) {
        const { x, z } = me.position;
        for (const p of FIRE_PLACES) {
            const d = Math.hypot(p.x - x, p.z - z), k = d < FIRE_EAR ? burning(p.id, now) : 0;
            if (k <= 0) continue;
            const s = fireSound(d, k), at = pan(p.x, p.z);
            engine.move(`eld-${p.id}`, 'burner', s.flames, at, s.bright);
            if (Math.random() < s.often * dt) engine.puff(snaps(Math.random), s.snaps, at);
        }
    }
}
export const fireSounds = new FireSounds();
