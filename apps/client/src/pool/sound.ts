// Pool's sounds, made on the spot (no files): the cue's tock, ball on ball, a ball off a cushion,
// a ball dropping into a pocket. Through the soundscape's bus (section 26): the menu's volume, the
// ducking and the muffling indoors hold for them. Louder the harder, quieter the farther off.
import { ambienceBus } from '../ambience/bus.ts';

let noise: AudioBuffer | null = null;
function noiseOf(ac: AudioContext) {
    if (noise) return noise;
    noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.3), ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
}

/** How loud a sound `d` metres away is (1 up close, silent from 18 m). */
export const distGain = (d: number) => Math.max(0, 1 - d / 18) ** 2;

let lastAt = 0, inFrame = 0;

function click(freq: number, len: number, gain: number, q: number, tone: number) {
    const { ac, master } = ambienceBus();
    if (ac.state !== 'running' || gain < 0.002) return;
    // a burst of clacks in one moment (the break) is a few, not dozens
    const now = ac.currentTime;
    if (now - lastAt < 0.004) { if (++inFrame > 4) return; } else inFrame = 0;
    lastAt = now;
    const g = ac.createGain();
    g.connect(master);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + len);
    const n = ac.createBufferSource();
    n.buffer = noiseOf(ac);
    const f = ac.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    n.connect(f).connect(g);
    n.start(now); n.stop(now + len + 0.02);
    if (tone > 0) {
        const o = ac.createOscillator(), og = ac.createGain();
        o.frequency.value = tone;
        og.gain.setValueAtTime(gain * 0.5, now);
        og.gain.exponentialRampToValueAtTime(0.0001, now + len * 0.8);
        o.connect(og).connect(master);
        o.start(now); o.stop(now + len);
    }
}

export const poolSounds = {
    /** the cue meets the cue ball, `p` 0..1 */
    cue(p: number, g = 1) { click(1800, 0.06, (0.05 + 0.12 * p) * g, 3, 900); },
    /** two balls, closing at `v` m/s */
    ball(v: number, g = 1) { click(3200, 0.05, Math.min(0.22, 0.03 + v * 0.03) * g, 6, 2600 + Math.min(v, 6) * 80); },
    /** a cushion, met at `v` m/s */
    rail(v: number, g = 1) { click(260, 0.09, Math.min(0.16, 0.02 + v * 0.025) * g, 1.5, 140); },
    /** into a pocket */
    pocket(g = 1) { click(500, 0.12, 0.1 * g, 2, 180); setTimeout(() => click(380, 0.1, 0.06 * g, 2, 150), 90); },
};
