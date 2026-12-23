// The same spectrum for drawing the surface and floating on it. Directions spread about
// the prevailing wind. Round each deep-water frequency to whole cycles per short clock
// period so even a float shader can follow epoch seconds without a jump at the wrap.
import { DEEP } from './lake.ts';

export const WAVE_PERIOD = 128;
const tau = 2 * Math.PI;
function swell(length: number, bearing: number, amplitude: number, phase: number) {
    const k = tau / length;
    const omega = Math.round(Math.sqrt(9.81 * k) * WAVE_PERIOD / tau) * tau / WAVE_PERIOD;
    return { kx: k * Math.cos(bearing), kz: k * Math.sin(bearing), omega, amplitude, phase };
}

export const SWELLS = [
    swell(9.8, -0.5, 0.115, 0),
    swell(6.1, 0.22, 0.072, 2.4),
    swell(4.3, -1.12, 0.046, 4.1),
    swell(2.7, -0.31, 0.027, 1.7),
] as const;

/** Local depth is a measure of room for waves to grow: the lake bed deepens
 * with distance from land (lakeDepth), so a narrow pond stays sheltered. */
export function waveScale(wind: number, depth: number): number {
    const room = Math.max(0, Math.min(1, depth / DEEP));
    return room * room * (0.025 + 0.975 * Math.max(0, Math.min(1, wind / 12)));
}

/** Metres above still water. Pass serverNow()/1000, wind in m/s, depth in metres
 * (zero in a pool). Optional slopes are rise/run at the given depth. */
export function waveAt(x: number, z: number, seconds: number, wind: number, depth: number, out?: { dx: number; dz: number }): number {
    const scale = waveScale(wind, depth), t = seconds % WAVE_PERIOD;
    let h = 0, dx = 0, dz = 0;
    for (let i = 0; i < SWELLS.length; i++) {
        const w = SWELLS[i]!;
        const p = x * w.kx + z * w.kz - t * w.omega + w.phase;
        h += w.amplitude * Math.sin(p);
        if (out) {
            const slope = w.amplitude * Math.cos(p);
            dx += w.kx * slope;
            dz += w.kz * slope;
        }
    }
    if (out) { out.dx = dx * scale; out.dz = dz * scale; }
    return h * scale;
}
