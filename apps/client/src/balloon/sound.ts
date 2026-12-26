// What one hears of the balloons: the burner's roar with a thump as it catches, those of the balloons that go with it, fainter and
// duller, and aboard the wind up there and the basket creaking. All of it made of noise (ambience/engine.ts); how loud: pure, tested.
import type { AmbienceEngine, Grain } from '../ambience/engine.ts';
import { carry } from '../ambience/mix.ts';
import { me } from '../state.ts';
import { balloon, inBasket } from './riding.ts';
import { companyNow, COUNT } from './company.ts';

/** A burner is heard so far off (m), and so many of its company at once, the nearest, softer than one's own. */
export const BURNER_EAR = 620, OTHERS = 0.55;
const HEARD = 3;
/** A balloon's burner `d` m away, burning `fire` (0..1): how loud, and how bright. */
export const burnerSound = (d: number, fire: number) => ({ gain: carry(d, BURNER_EAR) ** 1.4 * 0.4 * fire, bright: 260 + 1900 * Math.exp(-d / 110) * (0.5 + 0.5 * fire) });
/** The wind up there, `up` m over the ground (a level of the mix, 0..1): soft, for one goes with it. */
export const windAloft = (up: number) => 0.42 * Math.max(0, Math.min(1, (up - 4) / 90));
/** The valve, and the gas catching; and what is left hissing out as it goes off. */
export const CATCH: readonly Grain[] = [{ t: 0, d: 0.05, f: 2300, q: 1.5, g: 0.5 }, { t: 0.04, d: 0.7, f: 150, q: 0.6, g: 1.5, low: true }, { t: 0.06, d: 0.3, f: 700, q: 0.5, g: 0.5 }];
export const DIES: readonly Grain[] = [{ t: 0, d: 0.45, f: 3000, q: 0.8, g: 0.22 }, { t: 0.02, d: 0.25, f: 300, q: 0.6, g: 0.4, low: true }];
/** Wicker and rope giving a little: it sticks and slips, many small clicks, quicker or slower towards the end. */
export function creak(r: () => number): Grain[] {
    const n = 9 + Math.floor(r() * 12), f = 380 + 520 * r(), bend = 0.75 + 0.6 * r(), out: Grain[] = [];
    let t = 0, gap = 0.016 + 0.014 * r();
    for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        out.push({ t, d: 0.03, f: f * (1 + (bend - 1) * u), q: 9, g: (0.35 + 0.65 * Math.sin(Math.PI * u)) * (0.7 + 0.6 * r()) });
        t += gap; gap *= bend > 1 ? 0.97 : 1.05;
    }
    return out;
}

/** The nearest that burn just now, seen from (x, y, z): their numbers in `out`; how many. */
export function burning(at: Float32Array, x: number, y: number, z: number, out: number[], dist: number[]): number {
    let n = 0;
    for (let i = 0; i < COUNT; i++) {
        const k = i * 6;
        if (at[k + 3]! <= 0 || at[k + 5]! < 0.05) continue;
        const d = Math.hypot(at[k]! - x, at[k + 1]! - y, at[k + 2]! - z);
        if (d >= BURNER_EAR || (n === HEARD && d >= dist[n - 1]!)) continue;
        let j = n < HEARD ? n++ : n - 1;
        for (; j > 0 && dist[j - 1]! > d; j--) { dist[j] = dist[j - 1]!; out[j] = out[j - 1]!; }
        dist[j] = d; out[j] = i;
    }
    return n;
}

class BalloonSounds {
    private lit = false;
    private wait = 4;
    private readonly who: number[] = [];
    private readonly far: number[] = [];

    /** Ten times a second (ambience/townSounds.ts); `pan`: where a thing at (x, z) is heard. */
    tick(engine: AmbienceEngine, dt: number, pan: (x: number, z: number) => number) {
        const f = balloon.frame, { x, y, z } = me.position, d = Math.hypot(f.x - x, f.y - y, f.z - z);
        if (d < BURNER_EAR) {
            const s = burnerSound(d, f.fire), lit = f.fire > 0.05;
            if (lit) engine.move('ballong', 'burner', s.gain, pan(f.x, f.z), s.bright);
            if (lit !== this.lit) engine.puff(lit ? [...CATCH] : [...DIES], 0.5 * carry(d, 260), pan(f.x, f.z));
            this.lit = lit;
        }
        if (inBasket()) {
            // most as it is lifted, and when one walks about in it
            this.wait -= dt * (1 + 1.6 * f.fire + (me.anim === 'walk' || me.anim === 'run' ? 1.5 : 0));
            if (this.wait <= 0) { this.wait = 4 + 9 * Math.random(); engine.puff(creak(Math.random), 0.1 + 0.1 * Math.random(), Math.random() * 1.2 - 0.6); }
        }
        const at = companyNow.now?.at;
        if (!at) return;
        const n = burning(at, x, y, z, this.who, this.far);
        for (let i = 0; i < n; i++) {
            const b = this.who[i]!, k = b * 6, s = burnerSound(this.far[i]!, at[k + 5]!);
            engine.move(`ballong${b}`, 'burner', s.gain * OTHERS, pan(at[k]!, at[k + 2]!), s.bright);
        }
    }
}
export const balloonSounds = new BalloonSounds();
