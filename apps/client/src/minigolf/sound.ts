// Bangolf's sounds, made on the spot (no files): the putter's tock, the ball off a wall or a
// post, the cup's plop, a splash, the crossing's bell, the crowd's cheer, a moose, notes, a fanfare.
// Through the soundscape's bus (section 26): the menu's volume and the ducking hold for them.
import { ambienceBus } from '../ambience/bus.ts';

let noise: AudioBuffer | null = null;
function noiseOf(ac: AudioContext) {
    if (noise) return noise;
    noise = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
}

function out(gain: number) {
    const { ac, master } = ambienceBus();
    if (ac.state !== 'running') return null;
    const g = ac.createGain();
    g.gain.value = gain;
    g.connect(master);
    return { ac, g, t: ac.currentTime };
}

function tone(freq: number, len: number, gain: number, type: OscillatorType = 'sine', at = 0, slide = 1) {
    const o = out(gain);
    if (!o) return;
    const { ac, g, t } = o, s = ac.createOscillator();
    s.type = type;
    s.frequency.setValueAtTime(freq, t + at);
    if (slide !== 1) s.frequency.exponentialRampToValueAtTime(freq * slide, t + at + len);
    g.gain.setValueAtTime(0, t);
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(gain, t + at + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
    s.connect(g);
    s.start(t + at);
    s.stop(t + at + len + 0.05);
}

function hiss(len: number, gain: number, freq: number, q = 1, at = 0) {
    const o = out(gain);
    if (!o) return;
    const { ac, g, t } = o, s = ac.createBufferSource(), f = ac.createBiquadFilter();
    s.buffer = noiseOf(ac);
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(gain, t + at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
    s.connect(f); f.connect(g);
    s.start(t + at);
    s.stop(t + at + len + 0.05);
}

const safe = (f: () => void) => { try { f(); } catch { /* no sound is no matter */ } };

export const sounds = {
    putt: (p: number) => safe(() => { hiss(0.05, 0.25 + p * 0.3, 2400, 2); tone(900, 0.06, 0.15, 'triangle'); }),
    wall: (v: number) => safe(() => { hiss(0.04, Math.min(0.35, 0.05 + v * 0.08), 3200, 4); tone(1600, 0.03, Math.min(0.12, v * 0.03), 'square'); }),
    post: (v: number) => safe(() => tone(700, 0.08, Math.min(0.2, 0.04 + v * 0.05), 'triangle')),
    mover: () => safe(() => { tone(220, 0.12, 0.2, 'triangle', 0, 0.7); hiss(0.08, 0.15, 900, 2); }),
    lip: () => safe(() => { tone(1200, 0.05, 0.12, 'triangle'); tone(900, 0.06, 0.1, 'triangle', 0.06); }),
    cup: () => safe(() => { tone(320, 0.12, 0.35, 'sine', 0, 0.55); tone(180, 0.1, 0.3, 'sine', 0.09, 0.6); }),
    splash: () => safe(() => { hiss(0.45, 0.4, 900, 0.7); hiss(0.25, 0.25, 2600, 1.5, 0.05); tone(500, 0.15, 0.08, 'sine', 0, 0.5); }),
    tunnel: () => safe(() => { tone(160, 0.35, 0.15, 'sawtooth', 0, 1.6); hiss(0.4, 0.12, 400, 1); }),
    back: () => safe(() => tone(260, 0.3, 0.15, 'triangle', 0, 0.5)),
    note: (i: number) => safe(() => tone([523, 587, 659, 784, 880, 1047][i % 6]!, 0.35, 0.18, 'triangle')),
    bell: () => safe(() => { for (let k = 0; k < 3; k++) { tone(392, 1.6, 0.18, 'sine', k * 0.7); tone(784, 1.0, 0.06, 'sine', k * 0.7); } }),
    crossing: () => safe(() => { for (let k = 0; k < 6; k++) tone(1250, 0.12, 0.08, 'square', k * 0.25); }),
    moose: () => safe(() => tone(140, 0.9, 0.22, 'sawtooth', 0, 0.6)),
    quack: () => safe(() => { tone(600, 0.12, 0.12, 'sawtooth', 0, 0.6); tone(560, 0.12, 0.1, 'sawtooth', 0.16, 0.6); }),
    horn: () => safe(() => { tone(330, 0.3, 0.12, 'square'); tone(415, 0.3, 0.1, 'square'); }),
    goal: () => safe(() => { hiss(1.6, 0.35, 700, 0.4); hiss(1.2, 0.2, 1800, 0.6, 0.1); tone(1800, 0.25, 0.1, 'sine', 0, 1.2); tone(1800, 0.5, 0.1, 'sine', 0.3, 1.2); }),
    whistle: () => safe(() => tone(1800, 0.5, 0.1, 'sine', 0, 1.3)),
    fanfare: (big: boolean) => safe(() => {
        const ns = big ? [523, 659, 784, 1047, 784, 1047] : [523, 659, 784];
        ns.forEach((f, i) => { tone(f, 0.28, 0.16, 'triangle', i * 0.13); tone(f / 2, 0.28, 0.08, 'square', i * 0.13); });
    }),
};

/** A theme's own sound when the ball meets its thing (a mover or the theme's tunnel). */
export function themeSound(theme: string, look: string) {
    if (look === 'train' || look === 'boom') sounds.crossing();
    else if (look === 'duck') sounds.quack();
    else if (look === 'leg') sounds.moose();
    else if (look === 'bus') sounds.horn();
    else if (look === 'keeper') sounds.whistle();
    else if (theme === 'loop') sounds.whistle();
    else sounds.mover();
}
