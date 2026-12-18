// Basket's sounds, made on the spot (no recordings): the ball on the wooden floor, the rim's ring,
// the board's thud, the net's swish and the crowd. Through the soundscape's bus, as shuffleboard's.
import { ambienceBus } from '../ambience/bus.ts';

function tone(freq: number, len: number, gain: number, type: OscillatorType, drop = 0.6, at = 0) {
    const { ac, master } = ambienceBus();
    if (ac.state !== 'running' || gain < 0.002) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * drop), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + len + 0.03);
}

let noiseBuf: AudioBuffer | null = null;
function noise(len: number, gain: number, f0: number, f1: number, q: number, attack = 0.01, at = 0) {
    const { ac, master } = ambienceBus();
    if (ac.state !== 'running' || gain < 0.002) return;
    if (!noiseBuf) {
        noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ac.currentTime + at, src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf;
    bp.type = 'bandpass'; bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(bp).connect(g).connect(master);
    src.start(t, Math.random()); src.stop(t + len + 0.05);
}

export const bkSounds = {
    /** the ball leaves the hands */
    throw(g = 1) { noise(0.12, 0.05 * g, 900, 400, 1.2); },
    /** the ball on the floor at `v` m/s: a hollow thump in a big hall */
    bounce(v: number, g = 1) {
        const k = Math.min(1, v / 6) * g;
        tone(95, 0.16, 0.22 * k, 'sine', 0.55);
        tone(190, 0.08, 0.06 * k, 'triangle', 0.7);
        noise(0.05, 0.05 * k, 2200, 900, 2);
        tone(95, 0.3, 0.03 * k, 'sine', 0.55, 0.11);       // the hall gives it back
    },
    /** steel: the rim rings */
    rim(v: number, g = 1) {
        const k = Math.min(1, v / 4) * g;
        tone(620, 0.5, 0.09 * k, 'triangle', 0.98);
        tone(1530, 0.35, 0.05 * k, 'sine', 0.99);
        tone(2410, 0.22, 0.03 * k, 'sine', 0.99);
        noise(0.04, 0.06 * k, 3000, 2000, 3);
    },
    /** the board: a dull thud with a rattle */
    board(v: number, g = 1) {
        const k = Math.min(1, v / 5) * g;
        tone(150, 0.14, 0.14 * k, 'square', 0.6);
        noise(0.12, 0.08 * k, 700, 300, 1.5);
    },
    /** through the net */
    swish(g = 1) { noise(0.32, 0.16 * g, 5200, 1800, 0.9, 0.02); noise(0.22, 0.06 * g, 9000, 4000, 1.4, 0.03, 0.05); },
    /** the crowd: a cheer, bigger for a swish or a three */
    cheer(big: number, g = 1) {
        for (let i = 0; i < 6; i++) noise(1.1 + 0.4 * big + Math.random() * 0.4, (0.035 + 0.03 * big) * g, 700 + Math.random() * 900, 500 + Math.random() * 300, 1.1, 0.12, i * 0.05);
        if (big > 0.5) for (let i = 0; i < 3; i++) tone(1800 + Math.random() * 600, 0.25, 0.02 * g, 'sine', 1.3, 0.2 + i * 0.12);   // whistles
    },
    /** the crowd sighs */
    aww(g = 1) { noise(0.9, 0.04 * g, 500, 260, 1.4, 0.15); },
    /** the meter crosses into the "perfekt" zone */
    tick() { tone(1320, 0.06, 0.04, 'sine', 1); },
};
