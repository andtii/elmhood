// Emote sounds made with WebAudio (no sound files): a fart and a contented "ahh" after a sip.
// Quieter with distance from the local player; silent beyond RANGE metres.
import { ambienceBus } from '../ambience/bus.ts';
const RANGE = 30;

function ctx() {
    const ac = ambienceBus().ac;
    if (ac.state === 'suspended') void ac.resume();
    return ac;
}
const level = (distance: number) => (distance > RANGE ? 0 : (1 - distance / RANGE) ** 2);

/** A wobbly low raspberry: a sawtooth with a fast wobble in pitch, through a low-pass filter. */
export function fartSound(distance: number, seed = Math.random()) {
    const v = level(distance);
    if (v <= 0) return;
    try {
        const a = ctx(), t = a.currentTime + 0.02, len = 0.55 + 0.35 * seed;
        const o = a.createOscillator(), wob = a.createOscillator(), wobGain = a.createGain();
        const lp = a.createBiquadFilter(), g = a.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(95 + 30 * seed, t);
        o.frequency.exponentialRampToValueAtTime(55, t + len);
        wob.type = 'square';
        wob.frequency.setValueAtTime(22 + 10 * seed, t);
        wobGain.gain.value = 18;
        wob.connect(wobGain).connect(o.frequency);
        lp.type = 'lowpass';
        lp.frequency.value = 420;
        lp.Q.value = 4;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.35 * v, t + 0.04);
        g.gain.setValueAtTime(0.3 * v, t + len * 0.7);
        g.gain.linearRampToValueAtTime(0, t + len);
        o.connect(lp).connect(g).connect(ambienceBus().direct);
        o.start(t); wob.start(t);
        o.stop(t + len + 0.05); wob.stop(t + len + 0.05);
    } catch { /* no audio: fine */ }
}

/** A short satisfied "ahh" after drinking: a soft vowel-ish tone gliding down. */
export function ahhSound(distance: number) {
    const v = level(distance);
    if (v <= 0) return;
    try {
        const a = ctx(), t = a.currentTime + 0.02;
        const o = a.createOscillator(), bp = a.createBiquadFilter(), g = a.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(260, t);
        o.frequency.linearRampToValueAtTime(190, t + 0.6);
        bp.type = 'bandpass'; bp.frequency.value = 800; bp.Q.value = 1.2;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.12 * v, t + 0.08);
        g.gain.linearRampToValueAtTime(0, t + 0.65);
        o.connect(bp).connect(g).connect(ambienceBus().direct);
        o.start(t); o.stop(t + 0.7);
    } catch { /* no audio: fine */ }
}
