// The player's board: the wheels' roll (a low rumble, rougher on paving, silent in the air), the
// clack of an ollie's pop and of a landing, the scrape of a grind and a slide. Synthesized from
// noise, on the soundscape's bus (ambience/bus.ts), so the "Omgivning" volume and the ducking hold.
// Only the player's own; others' boards are heard through nothing yet.
import { ambienceBus } from '../ambience/bus.ts';

let noise: AudioBuffer | null = null;
let roll: { src: AudioBufferSourceNode; f: BiquadFilterNode; g: GainNode } | null = null;
let grind: { src: AudioBufferSourceNode; f: BiquadFilterNode; g: GainNode } | null = null;

/** What the riding says each frame (skater.ts): speed on the ground, how rough, grinding. */
export const boardSound = { v: 0, rough: 0, grinding: false, slide: false, on: false };

function noiseBuffer(ac: AudioContext) {
    if (noise) return noise;
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) { b = 0.7 * b + 0.3 * (Math.random() * 2 - 1); d[i] = b * 1.8; }
    return noise;
}

function loop(freq: number, q: number, type: BiquadFilterType) {
    const bus = ambienceBus(), ac = bus.ac;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuffer(ac); src.loop = true;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.value = 0;
    src.connect(f).connect(g).connect(bus.outdoors);
    src.start();
    return { src, f, g };
}

/** A short knock: a pop, a landing, a board hitting the ground. */
export function clack(gain = 0.06, freq = 900) {
    try {
        const bus = ambienceBus(), ac = bus.ac;
        if (ac.state !== 'running') return;
        const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + 0.005;
        src.buffer = noiseBuffer(ac);
        f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.4;
        g.gain.setValueAtTime(gain, t);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.12);
        src.connect(f).connect(g).connect(bus.outdoors);
        src.start(t, Math.random()); src.stop(t + 0.15);
    } catch { /* no audio: fine */ }
}

/** Every frame: the loops follow what the board does. */
export function skateSounds(_dt: number) {
    try {
        const s = boardSound;
        if (!s.on && !roll && !grind) return;
        const ac = ambienceBus().ac;
        if (ac.state !== 'running') return;
        const t = ac.currentTime;
        if (s.on && !roll) roll = loop(220, 0.8, 'lowpass');
        if (s.on && !grind) grind = loop(2600, 2.5, 'bandpass');
        if (roll) {
            const want = s.on && !s.grinding ? Math.min(0.05, s.v * 0.006) * (1 + s.rough) : 0;
            roll.g.gain.setTargetAtTime(want, t, 0.06);
            roll.f.frequency.setTargetAtTime(160 + s.v * 22 + s.rough * 500, t, 0.1);
        }
        if (grind) grind.g.gain.setTargetAtTime(s.on && s.grinding ? (s.slide ? 0.035 : 0.025) : 0, t, 0.04);
        if (!s.on && roll && roll.g.gain.value < 0.0005) { roll.src.stop(); roll = null; grind?.src.stop(); grind = null; }
    } catch { /* no audio: fine */ }
}
