// A crowd at a match, made on the spot (no files): a murmur that rises while it gets exciting, a cheer, an "ooh",
// clapping, also in time. Many throats are noise through the vowels' two bands, shaking a little. Through the bus (bus.ts).
import { out, whiteNoise } from './synth.ts';

/** The two bands of a vowel (Hz): "aah" as one cheers, "ooh" as one sees it go past. */
const AAH = [780, 1250], OOH = [380, 800];

/** `len` s of voices, up in `rise` s; the pitch of it goes from 1 to `slide`. */
function voices(bands: number[], len: number, gain: number, rise: number, slide = 1, at = 0) {
    const o = out(1, true);
    if (!o) return;
    const { ac, g } = o, t = o.t + at, shake = ac.createOscillator(), deep = ac.createGain();
    shake.frequency.value = 5.3; deep.gain.value = gain * 0.22;
    bands.forEach((f, i) => {
        const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain();
        s.buffer = whiteNoise(ac); s.loop = true;
        b.type = 'bandpass'; b.Q.value = 3.2;
        b.frequency.setValueAtTime(f, t); b.frequency.linearRampToValueAtTime(f * slide, t + len);
        v.gain.setValueAtTime(0.0001, t);
        v.gain.exponentialRampToValueAtTime(gain * (i ? 0.6 : 1), t + rise);
        v.gain.setValueAtTime(gain * (i ? 0.6 : 1), t + rise + (len - rise) * 0.25);
        v.gain.exponentialRampToValueAtTime(0.0001, t + len);
        deep.connect(v.gain);
        s.connect(b).connect(v).connect(g);
        s.start(t, Math.random() * 2); s.stop(t + len + 0.05);
    });
    shake.connect(deep); shake.start(t); shake.stop(t + len);
}

/** `n` hands clapping for `len` s, thinning out. */
export function claps(n: number, len: number, gain: number, at = 0) {
    const o = out(gain, true);
    if (!o) return;
    const { ac, g } = o, buffer = whiteNoise(ac);
    for (let i = 0; i < n; i++) {
        const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(), t = o.t + at + len * Math.random() ** 1.5;
        s.buffer = buffer; b.type = 'bandpass'; b.frequency.value = 1100 + Math.random() * 1300; b.Q.value = 1.6;
        v.gain.setValueAtTime(0.35 + Math.random() * 0.65, t); v.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
        s.connect(b).connect(v).connect(g);
        s.start(t, Math.random() * 2, 0.06);
    }
}

/** `n` throats that shout "jaaa" for `len` s, each at a pitch and a moment of its own: what makes a roar people and not wind. */
function throats(n: number, len: number, gain: number, at = 0) {
    const o = out(gain / Math.sqrt(n), true);
    if (!o) return;
    const { ac, g } = o, mouth = [AAH[0]!, AAH[1]!, 2600].map((f, i) => {
        const b = ac.createBiquadFilter(), v = ac.createGain();
        b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 4; v.gain.value = [1, 0.7, 0.25][i]!;
        b.connect(v).connect(g);
        return b;
    });
    for (let i = 0; i < n; i++) {
        const s = ac.createOscillator(), v = ac.createGain(), t = o.t + at + Math.random() * 0.35, l = len * (0.55 + Math.random() * 0.45), f = 170 + 270 * Math.random();
        s.type = 'sawtooth';
        s.frequency.setValueAtTime(f * 0.85, t); s.frequency.linearRampToValueAtTime(f * 1.12, t + 0.25); s.frequency.linearRampToValueAtTime(f * 0.86, t + l);
        v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(1, t + 0.12); v.gain.setValueAtTime(1, t + l * 0.45); v.gain.exponentialRampToValueAtTime(0.0001, t + l);
        s.connect(v);
        for (const m of mouth) v.connect(m);
        s.start(t); s.stop(t + l + 0.05);
    }
}

/** They cheer: `big` 0..1. A great one comes in two waves, with clapping till the end. */
export function cheer(big: number) {
    voices(AAH, 1.6 + 2.4 * big, 0.22 + 0.44 * big, 0.16, 1.1);
    voices([620, 1050], 1.2 + 2.2 * big, 0.15 + 0.35 * big, 0.3, 1.18, 0.12);
    throats(Math.round(6 + 12 * big), 1.3 + 1.7 * big, 0.26 + 0.48 * big, 0.05);
    if (big > 0.6) throats(10, 1.7, 0.5 * big, 1.5);
    claps(Math.round(30 + 90 * big), 2 + 2.6 * big, 0.2 + 0.2 * big, 0.35);
}
/** Clapping in time, to push them on: slow, slow, quick quick quick. */
export function clapAlong() { for (const at of [0, 0.5, 1, 1.25, 1.5]) claps(16, 0.07, 0.17, at); }
/** So close: up and down again. */
export function ooh(gain = 1) { voices(OOH, 1.15, 0.36 * gain, 0.13, 0.72); }

/** The murmur as long as a match goes on: `stir` 0..1, how exciting it is. Its nodes are there only while it is heard. */
export class Murmur {
    private on: { ac: AudioContext; g: GainNode; low: BiquadFilterNode; stop: () => void } | null = null;
    private now = 0;
    update(stir: number, dt: number) {
        this.now += (stir - this.now) * Math.min(1, dt * (stir > this.now ? 2.4 : 0.7));
        if (!this.on) {
            const o = out(0, true);
            if (!o) return;
            const { ac, g } = o, low = ac.createBiquadFilter(), s = ac.createBufferSource(), sway = ac.createOscillator(), deep = ac.createGain(), v = ac.createGain();
            s.buffer = whiteNoise(ac); s.loop = true; s.playbackRate.value = 0.83;
            low.type = 'bandpass'; low.Q.value = 0.9; low.frequency.value = 420;
            sway.frequency.value = 0.37; deep.gain.value = 0.25;
            sway.connect(deep).connect(v.gain);
            s.connect(low).connect(v).connect(g);
            s.start(); sway.start();
            this.on = { ac, g, low, stop: () => { s.stop(); sway.stop(); g.disconnect(); } };
        }
        const { ac, g, low } = this.on;
        g.gain.setTargetAtTime(0.11 + 0.24 * this.now ** 1.4, ac.currentTime, 0.08);
        low.frequency.setTargetAtTime(420 + 420 * this.now, ac.currentTime, 0.12);
    }
    stop() { this.on?.stop(); this.on = null; this.now = 0; }
}
