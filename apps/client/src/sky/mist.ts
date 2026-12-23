// Mist lying low over the ground on a clear, calm morning: how much there is (pure, tested), and how high it
// lies round the player. Drawn as more of the haze there already is (worldShading.ts): how much of it is between
// the eye and a corner of a surface is worked out at the corner, so no pixel costs more.
import type { Environment } from './environment.ts';
import { smooth } from './light.ts';
import { mist } from './worldShading.ts';

/** How damp the ground is by month: the nights of late summer and autumn are long, and the ground still warm. */
const DAMP = [0.45, 0.45, 0.5, 0.6, 0.75, 0.75, 0.8, 1, 1, 1, 0.7, 0.5];

/** How much mist there is, 0..1. It comes in the night, is thickest round sunrise, and is gone when the sun has
 *  warmed the ground; on a fine evening a little of it comes at sunset. Wind, cloud, rain and snow keep it away. */
export function mistOf(e: Pick<Environment, 'hour' | 'date' | 'sunElevation' | 'wind' | 'cloudCover' | 'rain' | 'snowfall' | 'fog'>): number {
    const sun = e.sunElevation;
    const when = e.hour < 13 ? smooth(sun, -22, -6) * (1 - smooth(sun, 5, 15)) : 0.45 * (1 - smooth(sun, -1, 5)) * smooth(sun, -14, -6);
    const air = (1 - smooth(e.wind, 2.5, 5.5)) * (1 - smooth(e.cloudCover, 0.45, 0.85)) * (1 - smooth(Math.max(e.rain, e.snowfall), 0, 0.15)) * (1 - smooth(e.fog, 0.1, 0.5));
    return when * air * (DAMP[Number(e.date.slice(5, 7)) - 1] ?? 0.6);
}

/** How thick it is at the ground (a metre of it takes so much of the light), and how fast it thins out upwards (m). */
const THICK = 0.022, DEEP = 3;
/** Where the ground is looked at round the player: rings, m. */
const RINGS = [0, 60, 140], EVERY = 0.5;

/** The level the mist lies at round (x, z): on the lower part of the ground there, so that it fills the hollows
 *  and a hill stands out of it. Null where no ground has loaded. */
export function lowGround(x: number, z: number, heightAt: (x: number, z: number) => number | null): number | null {
    const at: number[] = [];
    for (const r of RINGS) for (let k = 0; k < (r ? 8 : 1); k++) {
        const y = heightAt(x + r * Math.cos(k * Math.PI / 4), z + r * Math.sin(k * Math.PI / 4));
        if (y != null) at.push(y);
    }
    return at.length ? at.sort((a, b) => a - b)[Math.floor(at.length * 0.4)]! : null;
}

let level = NaN, look = 0, px = NaN, pz = NaN;
/** Each frame: how much of it there is now, and at what level it lies. `far`: where the haze ends (m). */
export function updateMist(dt: number, e: Environment, x: number, z: number, far: number, heightAt: (x: number, z: number) => number | null) {
    const k = mistOf(e);
    if (k < 0.01) { mist.set(0, 0, 0, 0); level = NaN; return; }
    look -= dt;
    if (look <= 0 || Number.isNaN(level)) {
        look = EVERY;
        const y = lowGround(x, z, heightAt);
        // (after a jump it lies there at once; walking, it follows the land slowly)
        if (y != null) level = Number.isNaN(level) || Math.hypot(x - px, z - pz) > 80 ? y : level + (y - level) * 0.08;
        px = x; pz = z;
    }
    if (Number.isNaN(level)) { mist.set(0, 0, 0, 0); return; }
    mist.set(THICK * k, level, 1 / DEEP, far * 0.72);
}
