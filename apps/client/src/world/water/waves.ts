// The same spectrum for drawing the surface and floating on it. Directions spread about
// the prevailing wind. Round each deep-water frequency to whole cycles per short clock
// period so even a float shader can follow epoch seconds without a jump at the wrap.
const OPEN_DEPTH = 2.5;

export const WAVE_PERIOD = 128;
const tau = 2 * Math.PI;
function swell(length: number, bearing: number, phase: number) {
    const k = tau / length;
    const omega = Math.round(Math.sqrt(9.81 * k) * WAVE_PERIOD / tau) * tau / WAVE_PERIOD;
    return { x: Math.cos(bearing), z: Math.sin(bearing), kx: k * Math.cos(bearing), kz: k * Math.sin(bearing), omega, phase };
}

export const SWELLS = [
    swell(6.1, 0, 0),
    swell(9.8, tau / 8, 2.4),
    swell(4.3, tau / 4, 4.1),
    swell(7.7, 3 * tau / 8, 1.7),
    swell(5.2, tau / 2, 0.6),
    swell(8.9, 5 * tau / 8, 3.2),
    swell(4.7, 3 * tau / 4, 2.8),
    swell(9.2, 7 * tau / 8, 5.3),
] as const;

type Direction = { x: number; z: number };
const EAST = { x: 1, z: 0 };
/** The sum of the positive squared projections on eight compass points
 * is two for every unit heading. That caps the crest at 26 cm in any wind. */
export function amplitude(w: Direction, wind: Direction): number {
    return 0.13 * Math.max(0, w.x * wind.x + w.z * wind.z) ** 2;
}

/** Local depth is a measure of room for waves to grow: the lake bed deepens
 * with distance from land (lakeDepth), so a narrow pond stays sheltered. */
export function waveScale(wind: number, depth: number): number {
    const room = Math.max(0, Math.min(1, depth / OPEN_DEPTH));
    return room * room * (0.025 + 0.975 * Math.max(0, Math.min(1, wind / 12)));
}

/** Metres above still water. Pass serverNow()/1000, wind in m/s, depth in metres
 * (zero in a pool). Optional slopes are rise/run at the given depth. */
export function waveAt(x: number, z: number, seconds: number, wind: number, depth: number, out?: { dx: number; dz: number }, windDir: Direction = EAST): number {
    const scale = waveScale(wind, depth), t = seconds % WAVE_PERIOD;
    let h = 0, dx = 0, dz = 0;
    for (let i = 0; i < SWELLS.length; i++) {
        const w = SWELLS[i]!;
        const a = amplitude(w, windDir);
        if (!a) continue;
        const p = x * w.kx + z * w.kz - t * w.omega + w.phase;
        h += a * Math.sin(p);
        if (out) {
            const slope = a * Math.cos(p);
            dx += w.kx * slope;
            dz += w.kz * slope;
        }
    }
    if (out) { out.dx = dx * scale; out.dz = dz * scale; }
    return h * scale;
}
