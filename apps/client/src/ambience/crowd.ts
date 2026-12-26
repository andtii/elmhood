// A crowd at a match, made on the spot (no files): a murmur that rises while it gets exciting, a cheer, an "ooh",
// a sigh, clapping. Many throats are noise through the vowels' two bands, shaking a little. Through the bus (bus.ts).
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

/** They cheer: `big` 0..1. */
export function cheer(big: number) {
    voices(AAH, 1.6 + 1.7 * big, 0.2 + 0.42 * big, 0.16, 1.1);
    voices([620, 1050], 1.2 + 1.5 * big, 0.12 + 0.24 * big, 0.3, 1.18, 0.12);
    claps(Math.round(24 + 60 * big), 1.6 + 1.8 * big, 0.16 + 0.14 * big, 0.35);
}
/** So close: up and down again. */
export function ooh(gain = 1) { voices(OOH, 1.15, 0.36 * gain, 0.13, 0.72); }
/** The other side scored. */
export function sigh() { voices([330, 640], 1.3, 0.22, 0.2, 0.7); }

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
        g.gain.setTargetAtTime(0.05 + 0.17 * this.now ** 1.4, ac.currentTime, 0.08);
        low.frequency.setTargetAtTime(420 + 420 * this.now, ac.currentTime, 0.12);
    }
    stop() { this.on?.stop(); this.on = null; this.now = 0; }
}
