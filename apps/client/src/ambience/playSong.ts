// A bird's song (songs.ts) made into sound: one oscillator with an envelope, out in the open.
import type { Bus } from './bus.ts';
import { songLength, type Song } from './songs.ts';

/** `gain` loud, at `pan`, from `d` metres away (far off, the high notes are lost), `delay` s from now. */
export function playSong(bus: Bus, s: Song, gain: number, pan: number, d: number, delay = 0, ended: () => void = () => {}): void {
    const ac = bus.ac, t0 = ac.currentTime + 0.02 + delay;
    const o = ac.createOscillator(), env = ac.createGain(), lp = ac.createBiquadFilter(), out = ac.createGain(), p = ac.createStereoPanner();
    o.type = s.wave;
    lp.type = 'lowpass';
    lp.frequency.value = (s.wave === 'sawtooth' ? 2600 : 9000) * Math.exp(-d / 120);
    env.gain.value = 0;
    out.gain.value = gain * 0.12;
    p.pan.value = pan;
    for (const n of s.notes) {
        const t = t0 + n.t, a = Math.min(0.02, n.d * 0.3);
        o.frequency.setValueAtTime(n.f0, t);
        o.frequency.linearRampToValueAtTime(n.f1, t + n.d);
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(n.g, t + a);
        env.gain.linearRampToValueAtTime(0, t + n.d);
    }
    o.connect(env).connect(lp).connect(out).connect(p).connect(bus.outdoors);
    o.onended = () => { p.disconnect(); ended(); };
    o.start(t0);
    o.stop(t0 + songLength(s) + 0.1);
}
