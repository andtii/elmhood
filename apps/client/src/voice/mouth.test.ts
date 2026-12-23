import { describe, expect, it } from 'vitest';
import { Late, Lips, newMouth, newSound, shapeOf, soundOf } from './mouth.ts';
import { speech } from './vowels.ts';

const N = 2048, RATE = 48000;
/** An AnalyserNode's spectrum of the last N samples (dB, a Blackman window). */
function spectrum(x: Float32Array): Float32Array {
    const re = new Float64Array(N), im = new Float64Array(N), out = new Float32Array(N / 2);
    for (let i = 0; i < N; i++) { const a = (2 * Math.PI * i) / N, j = parseInt(i.toString(2).padStart(11, '0').split('').reverse().join(''), 2); re[j] = x[i]! * (0.42 - 0.5 * Math.cos(a) + 0.08 * Math.cos(2 * a)); }
    for (let size = 2; size <= N; size *= 2) for (let i = 0; i < N; i += size) for (let k = 0; k < size / 2; k++) {
        const w = (-2 * Math.PI * k) / size, c = Math.cos(w), s = Math.sin(w), p = i + k, q = p + size / 2, tr = re[q]! * c - im[q]! * s, ti = re[q]! * s + im[q]! * c;
        re[q] = re[p]! - tr; im[q] = im[p]! - ti; re[p]! += tr; im[p]! += ti;
    }
    for (let k = 0; k < N / 2; k++) out[k] = 20 * Math.log10(Math.hypot(re[k]!, im[k]!) / N + 1e-12);
    return out;
}
const at = (x: Float32Array, i: number) => { const w = new Float32Array(N); for (let k = 0; k < N; k++) w[k] = x[i - N + 1 + k] ?? 0; return soundOf(w, spectrum(w), RATE, newSound()); };
/** The mouth through `x`, a picture every 1/60 s: [s, rms, open, wide, stress, says]. */
function through(x: Float32Array, hz = 60) {
    const lips = new Lips(), out: { t: number; rms: number; open: number; wide: number; stress: number; says: boolean }[] = [];
    for (let t = 0; t * RATE < x.length; t += 1 / hz) { const s = at(x, Math.floor(t * RATE)); out.push({ t, rms: s.rms, ...lips.hear(s, 1 / hz) }); }
    return out;
}

describe('the mouth of a voice', () => {
    it('is open for a, round for o and u, wide for e and i, shut for m, nearly for s, whoever speaks', () => {
        for (const pitch of [105, 130, 210, 260]) {
            const m = Object.fromEntries([...'aoueims'].map((c) => { const x = speech(c.repeat(3), { pitch }); return [c, shapeOf(at(x, Math.floor(x.length * 0.55)).bands)]; }));
            const say = JSON.stringify([pitch, m]);
            expect(m.a!.jaw, say).toBeGreaterThan(0.75);
            for (const c of 'oueims') expect(m.a!.jaw, `a over ${c} ${say}`).toBeGreaterThan(m[c]!.jaw + 0.3);
            for (const c of 'ei') expect(m[c]!.wide, `${c} ${say}`).toBeGreaterThan(0.35);
            for (const c of 'ou') expect(m[c]!.wide, `${c} ${say}`).toBeLessThan(-0.35);
            expect(m.m!.jaw, say).toBeLessThan(0.15); expect(m.s!.jaw, say).toBeLessThan(0.2);
        }
    });

    it('follows the voice: open within three pictures of a sound, shut soon after, and in time with it', () => {
        const x = speech('  a   a   a   ', { each: 0.12 }), m = through(x), on = (t: number) => m.find((q) => q.t >= t)!;
        for (const k of [2, 6, 10]) {
            expect(on(k * 0.12 - 0.02).open).toBeLessThan(0.12);
            expect(on(k * 0.12 + 0.07).open, `${k}`).toBeGreaterThan(0.4);
            expect(on(k * 0.12 + 0.3).open).toBeLessThan(0.12);
        }
        // how far behind the loudness it moves: where the two fit best
        const talk = through(speech('mamo sasi  bamema so ami   ome sa'.replace(/b/g, 'm')));
        const fit = (lag: number) => { let a = 0, b = 0, c = 0; const r = talk.map((q) => Math.min(1, q.rms * 8)), mr = r.reduce((p, q) => p + q, 0) / r.length, mo = talk.reduce((p, q) => p + q.open, 0) / talk.length; for (let i = lag; i < talk.length; i++) { const u = r[i - lag]! - mr, v = talk[i]!.open - mo; a += u * v; b += u * u; c += v * v; } return a / Math.sqrt(b * c); };
        const fits = [0, 1, 2, 3, 4, 5, 6].map(fit), best = fits.indexOf(Math.max(...fits));
        console.log(`mouth: behind the loudness by ${Math.round((best * 1000) / 60)} ms, fits ${fits[best]!.toFixed(2)}`);
        expect(best).toBeLessThanOrEqual(3); expect(fits[best]!).toBeGreaterThan(0.6);
    });

    it('keeps still in silence, in a noisy room and at a hum of the mains', () => {
        let seed = 5;
        const noise = Float32Array.from({ length: RATE * 6 }, () => (((seed = (seed * 16807) % 2147483647) / 1073741823.5) - 1) * 0.03);
        const mains = Float32Array.from({ length: RATE * 6 }, (_, i) => 0.03 * Math.sin((2 * Math.PI * 50 * i) / RATE));
        for (const x of [new Float32Array(RATE), noise, mains]) { const late = through(x).filter((q) => q.t > x.length / RATE / 2); expect(Math.max(...late.map((q) => q.open))).toBeLessThan(0.12); }
    });

    it('opens as much for a quiet voice as for a loud one', () => {
        const most = (peak: number) => Math.max(...through(speech('mama mema  momi mama', { peak })).slice(-60).map((q) => q.open));
        expect(Math.abs(most(0.09) - most(0.6))).toBeLessThan(0.2);
        expect(most(0.09)).toBeGreaterThan(0.45);
    });

    it('never jumps, says when it is a pause, and tells a word said harder, once', () => {
        const calm = speech('mami soma  memi osa  ', { peak: 0.12 }), hard = speech('ma', { peak: 0.6 }), x = new Float32Array(calm.length * 2 + hard.length);
        x.set(calm); x.set(hard, calm.length); x.set(calm, calm.length + hard.length);
        const m = through(x);
        for (let i = 1; i < m.length; i++) expect(Math.abs(m[i]!.open - m[i - 1]!.open)).toBeLessThan(0.5);
        const T = calm.length / RATE;
        expect(Math.max(...m.filter((q) => q.t > T && q.t < T + 0.4).map((q) => q.stress))).toBeGreaterThan(0.5);
        expect(m.find((q) => q.t > 0.4)!.says).toBe(true);
        expect(through(new Float32Array(RATE)).at(-1)!.says).toBe(false);
    });

    it('is as late as the loudspeaker is', () => {
        const late = new Late(), m = newMouth();
        let got = 0;
        for (let i = 0; i < 40; i++) { m.open = i / 40; got = late.of(m, i * 16, 200).open; }
        expect(got * 40).toBeGreaterThan(24); expect(got * 40).toBeLessThan(28);   // (39 − 200/16)
        expect(late.of(m, 1000, 0)).toBe(m);
    });
});
