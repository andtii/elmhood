// Short sounds made on the spot (no files), for the games and what the player does: a tone, a hiss,
// a burst of soft noise. Everything goes out through the soundscape's bus (bus.ts), so the menu's
// volume and the ducking hold for it; nothing is made while the browser holds the sound back.
import { ambienceBus } from './bus.ts';

/** Longer than any hiss: one that outlasts its noise is cut short. */
const NOISE_S = 2.5;
let white: AudioBuffer | null = null, soft: AudioBuffer | null = null;

function fill(ac: AudioContext, seconds: number, next: () => number) {
    const b = ac.createBuffer(1, Math.floor(ac.sampleRate * seconds), ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = next();
    return b;
}

/** White noise, 2.5 s of it, made once. */
export const whiteNoise = (ac: AudioContext) => (white ??= fill(ac, NOISE_S, () => Math.random() * 2 - 1));

/** A second of noise with its highs taken down: breath, snow, ice. */
export function softNoise(ac: AudioContext) {
    let b = 0;
    return (soft ??= fill(ac, 1, () => { b = 0.85 * b + 0.15 * (Math.random() * 2 - 1); return b * 2.2; }));
}

/** A gain of its own into the bus (`outdoors`: muffled while one is in a hall; `pan`: -1 left, 1 right), or null when nothing can be heard. */
export function out(gain: number, outdoors = false, pan = 0) {
    const bus = ambienceBus(), { ac } = bus;
    if (ac.state !== 'running') return null;
    const g = ac.createGain();
    g.gain.value = gain;
    const to = outdoors ? bus.outdoors : bus.master;
    if (pan) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(to); } else g.connect(to);
    return { ac, g, t: ac.currentTime };
}

/** Up from nothing to `gain` in `attack` s from `t`, and down to nothing at `t + len`. */
function swell(g: GainNode, t: number, gain: number, attack: number, len: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
}

/** A game's `tone` and `hiss`, with how fast each rises (s): the shorter, the harder the knock. */
export function synth(rise: { tone: number; hiss: number }, outdoors = false, pan = 0) {
    return {
        /** `freq` Hz for `len` s from `at` s on, ending at `freq * slide`. */
        tone(freq: number, len: number, gain: number, type: OscillatorType = 'sine', at = 0, slide = 1) {
            const o = out(gain, outdoors, pan);
            if (!o) return;
            const { ac, g } = o, t = o.t + at, s = ac.createOscillator();
            s.type = type;
            s.frequency.setValueAtTime(freq, t);
            if (slide !== 1) s.frequency.exponentialRampToValueAtTime(freq * slide, t + len);
            swell(g, t, gain, rise.tone, len);
            s.connect(g);
            s.start(t);
            s.stop(t + len + 0.05);
        },
        /** Noise round `freq` Hz (`q`: how narrow) for `len` s from `at` s on. */
        hiss(len: number, gain: number, freq: number, q = 1, at = 0, attack = rise.hiss) {
            const o = out(gain, outdoors, pan);
            if (!o) return;
            const { ac, g } = o, t = o.t + at, s = ac.createBufferSource(), f = ac.createBiquadFilter();
            s.buffer = whiteNoise(ac);
            f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
            swell(g, t, gain, attack, len);
            s.connect(f); f.connect(g);
            s.start(t);
            s.stop(t + len + 0.05);
        },
    };
}

/** A burst of soft noise, a breath or a scrape: a band at `freq` (Hz), `len` s, peak `gain`, rising for `rise` of it. */
export function burst(freq: number, q: number, len: number, gain: number, rise: number) {
    try {
        const bus = ambienceBus(), ac = bus.ac;
        if (ac.state !== 'running') return;
        const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + 0.01;
        src.buffer = softNoise(ac);
        src.loop = true;
        f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(gain, t + len * rise);
        g.gain.exponentialRampToValueAtTime(0.0005, t + len);
        src.connect(f).connect(g).connect(bus.master);
        src.start(t, Math.random() * 0.8);
        src.stop(t + len + 0.05);
    } catch { /* no audio: fine */ }
}
