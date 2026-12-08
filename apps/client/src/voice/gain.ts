// How loud a voice is at a distance (the numbers are in config.ts VOICE). The PannerNode only
// places the sound (HRTF, left/right/behind); its own distance roll-off is turned off and this
// curve drives a gain instead, because Web Audio's built-in models never reach silence (inverse,
// exponential) or sound flat up close (linear).

export type GainCurve = { full: number; rolloff: number; fadeFrom: number; silent: number };

/** Gain 0..1 for a speaker `d` metres away. */
export function voiceGain(d: number, c: GainCurve): number {
    if (!(d >= 0)) return 0; // NaN
    if (d >= c.silent) return 0;
    const g = d <= c.full ? 1 : c.full / (c.full + c.rolloff * (d - c.full));
    if (d <= c.fadeFrom) return g;
    const u = (d - c.fadeFrom) / (c.silent - c.fadeFrom);
    return g * (1 - u * u * (3 - 2 * u)); // smoothstep down to 0
}
