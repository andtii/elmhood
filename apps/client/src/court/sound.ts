// A court match's sounds, made on the spot (no files): the stick on the ball, a shot, the boards,
// the post, a save, the whistle, the horn and the crowd at a goal. Through the soundscape's bus
// (section 26): the menu's volume and the ducking hold for them.
import { ambienceBus } from '../ambience/bus.ts';
import type { TeamEvent } from '@elmhood/sports';

let noise: AudioBuffer | null = null;
function noiseOf(ac: AudioContext) {
    if (noise) return noise;
    noise = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate);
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
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(gain, t + at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
    s.connect(g);
    s.start(t + at);
    s.stop(t + at + len + 0.05);
}

function hiss(len: number, gain: number, freq: number, q = 1, at = 0, attack = 0.005) {
    const o = out(gain);
    if (!o) return;
    const { ac, g, t } = o, s = ac.createBufferSource(), f = ac.createBiquadFilter();
    s.buffer = noiseOf(ac);
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(gain, t + at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
    s.connect(f); f.connect(g);
    s.start(t + at);
    s.stop(t + at + len + 0.05);
}

let boardAt = 0;

/** The sounds of what just happened on the court (`seat`: our side, for the crowd's cheer). */
export function courtSound(events: TeamEvent[], seat: number) {
    for (const e of events) {
        switch (e.k) {
            case 'shot': hiss(0.07, 0.5, 2400, 1.5); tone(900, 0.05, 0.25, 'triangle'); break;
            case 'pass': hiss(0.05, 0.25, 2000, 2); break;
            case 'take': hiss(0.03, 0.08, 3000, 3); break;
            case 'tackle': hiss(0.06, 0.3, 1400, 2); tone(500, 0.05, 0.12, 'square'); break;
            case 'board': {
                const now = performance.now();
                if (now - boardAt > 120) { boardAt = now; hiss(0.12, 0.3, 500, 1.2); tone(180, 0.1, 0.18, 'triangle'); }
                break;
            }
            case 'post': tone(1250, 0.6, 0.25, 'sine'); tone(1890, 0.4, 0.12, 'sine'); break;
            case 'save': hiss(0.1, 0.35, 700, 1); break;
            case 'whistle': tone(2300, 0.35, 0.18, 'square', 0, 1.02); tone(2350, 0.35, 0.1, 'sine'); break;
            case 'ot': tone(2300, 0.25, 0.18, 'square'); tone(2300, 0.5, 0.18, 'square', 0.35); break;
            case 'goal': {
                // the horn, and the crowd: louder for our own goal
                tone(196, 1.3, 0.22, 'sawtooth'); tone(247, 1.3, 0.16, 'sawtooth'); tone(294, 1.3, 0.12, 'sawtooth');
                hiss(2.2, e.team === seat ? 0.5 : 0.25, 900, 0.6, 0.1, 0.25);
                break;
            }
            case 'end': tone(2300, 0.3, 0.2, 'square'); tone(2300, 0.3, 0.2, 'square', 0.4); tone(2300, 0.8, 0.2, 'square', 0.8); break;
        }
    }
}
