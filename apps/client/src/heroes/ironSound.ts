// The hero emote's sound (hjältedagen, emotes/state.ts HERO_EMOTE): a deep spoken "I am Iron Man"
// (the browser's own speech synthesis) and then a short heavy guitar riff, made with WebAudio from
// distorted power chords. The riff is our own, written for this: not the melody of any song.
// Quieter with distance from the local player, silent beyond RANGE metres, like emotes/sound.ts.
import { ambienceBus } from '../ambience/bus.ts';
const RANGE = 30;
const level = (distance: number) => (distance > RANGE ? 0 : (1 - distance / RANGE) ** 2);

function ctx() {
    const ac = ambienceBus().ac;
    if (ac.state === 'suspended') void ac.resume();
    return ac;
}

/** The riff: [root note in semitones above E2, start in beats, length in beats, palm-muted]. */
export const RIFF: [number, number, number, boolean][] = [
    [0, 0, 0.5, true], [0, 0.5, 0.5, true], [0, 1, 0.5, true], [12, 1.5, 1, false], [10, 2.5, 0.5, false],
    [0, 3, 0.5, true], [0, 3.5, 0.5, true], [8, 4, 0.5, false], [7, 4.5, 1.5, false],
];
const BEAT = 0.26;   // seconds
const E2 = 82.41;

/** The riff's length in seconds. */
export const riffSeconds = () => Math.max(...RIFF.map(([, at, len]) => at + len)) * BEAT;

function distortion(a: AudioContext) {
    const ws = a.createWaveShaper(), n = 1024, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(4 * x); }
    ws.curve = curve;
    ws.oversample = '2x';
    return ws;
}

function riff(v: number, start: number) {
    const a = ctx(), t0 = a.currentTime + start;
    const drive = distortion(a), lp = a.createBiquadFilter(), out = a.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.8;
    out.gain.value = 0.16 * v;
    drive.connect(lp).connect(out).connect(ambienceBus().direct);
    for (const [semi, at, len, mute] of RIFF) {
        const t = t0 + at * BEAT, d = len * BEAT * (mute ? 0.55 : 0.95);
        const root = E2 * 2 ** (semi / 12);
        const g = a.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(1.6, t + 0.008);
        g.gain.exponentialRampToValueAtTime(mute ? 0.05 : 0.5, t + d);
        g.gain.linearRampToValueAtTime(0, t + d + 0.04);
        g.connect(drive);
        // a power chord: root, fifth and octave, two slightly detuned saws each
        for (const ratio of [1, 1.5, 2]) {
            for (const det of [-6, 6]) {
                const o = a.createOscillator();
                o.type = 'sawtooth';
                o.frequency.value = root * ratio;
                o.detune.value = det;
                o.connect(g);
                o.start(t); o.stop(t + d + 0.06);
            }
        }
    }
}

/** "I am Iron Man", then the riff. */
export function ironSound(distance: number) {
    const v = level(distance);
    if (v <= 0) return;
    try {
        const synth = globalThis.speechSynthesis;
        if (synth && typeof SpeechSynthesisUtterance !== 'undefined') {
            const u = new SpeechSynthesisUtterance('I am Iron Man');
            u.lang = 'en-GB';
            const voice = synth.getVoices().find((x) => x.lang.startsWith('en'));
            if (voice) u.voice = voice;
            u.pitch = 0.2; u.rate = 0.75; u.volume = Math.min(1, 0.3 + v);
            synth.speak(u);
        }
    } catch { /* no speech: fine */ }
    try { riff(v, 1.35); } catch { /* no audio: fine */ }
}
