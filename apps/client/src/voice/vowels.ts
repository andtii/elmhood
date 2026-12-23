// Made-up speech, for the tests and the voice check's microphone: a buzz as from vocal cords through a mouth's resonances (the formants of
// Swedish vowels in the textbooks), a hum, a hiss. Nobody's voice. Pure.
export type Say = 'a' | 'o' | 'u' | 'e' | 'i' | 'm' | 's' | ' ';
/** Formants (Hz) and how loud. */
const FORMANTS: Record<'a' | 'o' | 'u' | 'e' | 'i' | 'm', [number, number, number, number]> = {
    a: [700, 1100, 2500, 1], o: [420, 760, 2500, 0.85], u: [310, 720, 2300, 0.7], e: [430, 2100, 2700, 0.85], i: [270, 2250, 3000, 0.7], m: [250, 1000, 2200, 0.3],
};

/** `say`, each sound `each` s long, at `rate` samples a second, by a voice of `pitch` Hz; its loudest at `peak`. */
export function speech(say: string, { rate = 48000, pitch = 120, each = 0.16, peak = 0.4 } = {}): Float32Array {
    const n = Math.round(each * rate), out = new Float32Array(n * say.length);
    let phase = 0, seed = 11;
    const noise = () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5) - 1;
    for (let s = 0; s < say.length; s++) {
        const c = say[s] as Say;
        if (c === ' ') continue;
        const f = c === 's' ? null : FORMANTS[c], y = [0, 0, 0, 0, 0, 0];
        let last = 0, glottis = 0;
        for (let i = 0; i < n; i++) {
            // soft at both ends of each sound
            const edge = Math.min(1, i / (0.02 * rate), (n - i) / (0.02 * rate));
            let v: number;
            if (!f) { const w = noise(); v = (w - last) * 0.18; last = w; } else {
                phase += (pitch * (1 + 0.05 * Math.sin((i + s * n) / rate * 7))) / rate;
                let pulse = 0;
                if (phase >= 1) { phase -= 1; pulse = 1; }
                glottis = glottis * 0.97 + pulse;       // (a cord's pulse falls off some 6..12 dB an octave)
                v = 0;
                for (let k = 0; k < 3; k++) {
                    const bw = 70 + 40 * k + (c === 'm' ? 60 : 0), r = Math.exp((-Math.PI * bw) / rate), a1 = 2 * r * Math.cos((2 * Math.PI * f[k]!) / rate);
                    // one after the other, as through a throat
                    const x = k ? v : glottis, q = (1 - a1 + r * r) * x + a1 * y[k * 2]! - r * r * y[k * 2 + 1]!;
                    y[k * 2 + 1] = y[k * 2]!; y[k * 2] = q; v = q;
                }
                v *= f[3];
            }
            out[s * n + i] = v * edge;
        }
    }
    // each sound as loud as it is said, whatever its resonances make of it
    for (let s = 0; s < say.length; s++) {
        const c = say[s] as Say, part = out.subarray(s * n, (s + 1) * n);
        let most = 0;
        for (const v of part) most = Math.max(most, Math.abs(v));
        const goal = c === ' ' ? 0 : peak * (c === 's' ? 0.25 : FORMANTS[c][3]);
        if (most > 0) for (let i = 0; i < part.length; i++) part[i]! *= goal / most;
    }
    return out;
}
