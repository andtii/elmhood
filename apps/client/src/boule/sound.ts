// Boule's sounds, made on the spot (section 59): steel on steel (a bright clack with a ring after
// it), the jack's dry tock, the crunch of a ball landing in the gravel and its roll, the dull thud
// of a board. Through the soundscape's bus, as shuffleboard's (shuffle/sound.ts).
import { ambienceBus } from '../ambience/bus.ts';

/** How loud a court's sounds are at `d` metres from the listener. */
export const bouleGain = (d: number) => Math.max(0, 1 - d / 40) ** 2;

let noise: AudioBuffer | null = null;
function noiseBuf(ac: AudioContext): AudioBuffer {
    if (noise) return noise;
    const b = ac.createBuffer(1, ac.sampleRate * 0.6, ac.sampleRate), d = b.getChannelData(0);
    let r = 99991;
    for (let i = 0; i < d.length; i++) { r = (r * 48271) % 2147483647; d[i] = (r / 1073741823.5 - 1); }
    noise = b;
    return b;
}

function ready() {
    const bus = ambienceBus();
    return bus.ac.state === 'running' ? bus : null;
}

function tone(freq: number, len: number, gain: number, type: OscillatorType = 'sine', bend = 0.97) {
    const bus = ready();
    if (!bus || gain < 0.002) return;
    const { ac, master } = bus, t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * bend, t + len);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + len + 0.02);
}

/** A burst of filtered noise: gravel. */
function grit(len: number, gain: number, freq: number, q = 0.8) {
    const bus = ready();
    if (!bus || gain < 0.002) return;
    const { ac, master } = bus, t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf(ac);
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(master);
    s.start(t, Math.random() * 0.2); s.stop(t + len + 0.02);
}

export const bouleSounds = {
    /** the ball leaves the hand */
    toss(p: number) { grit(0.12, 0.03 + 0.03 * p, 900, 0.6); },
    /** boule on boule, closing at `v` m/s: a clack and the steel ringing on */
    clack(v: number, g = 1) {
        const k = Math.min(1, 0.25 + v / 4) * g;
        tone(2650, 0.05, 0.16 * k, 'square', 0.8);
        tone(3870, 0.35, 0.05 * k, 'sine', 0.999);
        tone(5230, 0.22, 0.03 * k, 'sine', 0.999);
    },
    /** a boule on the jack, or the jack on a boule */
    tock(v: number, g = 1) { const k = Math.min(1, 0.3 + v / 3) * g; tone(1500, 0.05, 0.1 * k, 'triangle', 0.7); tone(2400, 0.08, 0.04 * k); },
    /** landing in the gravel */
    land(v: number, g = 1) { const k = Math.min(1, 0.2 + v / 6) * g; grit(0.22, 0.22 * k, 700, 0.7); grit(0.1, 0.12 * k, 2600, 1.2); tone(120, 0.12, 0.06 * k); },
    /** a board */
    board(v: number, g = 1) { const k = Math.min(1, 0.3 + v / 3) * g; tone(190, 0.16, 0.16 * k, 'triangle', 0.75); grit(0.06, 0.05 * k, 1200); },
    /** rolling in the gravel, now and then while a ball moves (`v` m/s) */
    roll(v: number, g = 1) { grit(0.09, Math.min(0.05, 0.012 + v * 0.01) * g, 1800 + v * 300, 1.5); },
};
