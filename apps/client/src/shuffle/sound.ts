// Shuffleboard's sounds, made on the spot: the puck pushed off, steel on steel, a puck dropping
// into the gutter. Through the soundscape's bus, as pool's (pool/sound.ts).
import { ambienceBus } from '../ambience/bus.ts';

function tock(freq: number, len: number, gain: number, type: OscillatorType = 'triangle') {
    const { ac, master } = ambienceBus();
    if (ac.state !== 'running' || gain < 0.002) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.7, t + len);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + len + 0.02);
}

export const shufSounds = {
    /** pushed off, `p` 0..1 */
    push(p: number) { tock(220, 0.12, 0.04 + 0.05 * p, 'sine'); },
    /** puck on puck, closing at `v` m/s */
    clack(v: number, g = 1) { tock(1900, 0.07, Math.min(0.2, 0.04 + v * 0.05) * g); tock(3100, 0.04, Math.min(0.1, 0.02 + v * 0.03) * g, 'square'); },
    /** into the gutter or off the end */
    drop(g = 1) { tock(140, 0.18, 0.1 * g, 'sine'); },
};
