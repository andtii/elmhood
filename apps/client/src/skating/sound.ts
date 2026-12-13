// The player's skates on the ice: the scrape of each push, and while gliding a faint hiss; a
// hard scrape when stopping. Synthesized (filtered noise), on the soundscape's bus
// (ambience/bus.ts), so the menu's "Omgivning" volume and the ducking hold. Only the player's own.
import { ambienceBus } from '../ambience/bus.ts';
import { me } from '../state.ts';

let noise: AudioBuffer | null = null;
let pushIn = 0, hiss = 0;

function noiseBuffer(ac: AudioContext) {
    if (noise) return noise;
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) { b = 0.85 * b + 0.15 * (Math.random() * 2 - 1); d[i] = b * 2.2; }  // a little pinked
    return noise;
}

/** One burst of filtered noise: a band at `freq` (Hz), `len` s, peak `gain`, rising for `rise` of it. */
function burst(freq: number, q: number, len: number, gain: number, rise: number) {
    try {
        const bus = ambienceBus(), ac = bus.ac;
        if (ac.state !== 'running') return;
        const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + 0.01;
        src.buffer = noiseBuffer(ac);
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

/** Called every frame (skating/Rinks.tsx): the pushes and the glide for what the player does now. */
export function skateSounds(dt: number) {
    const v = Math.hypot(me.velocity.x, me.velocity.z), on = me.anim === 'skate';
    if (on && v > 0.8) {
        pushIn -= dt;
        if (pushIn <= 0) {
            // a push about every stride: quicker the faster, never a rattle
            pushIn = Math.max(0.55, 3.2 / v);
            burst(5200 + 200 * v, 0.9, 0.35, 0.012 + 0.003 * v, 0.15);
        }
    } else pushIn = 0;
    // slowing hard on the ice: the blades turned across, one long scrape
    const was = hiss;
    hiss = on ? v : 0;
    if (on && dt > 0 && (was - v) / dt > 9 && was > 3) { burst(3800, 0.7, 0.6, 0.05, 0.05); hiss = 0; }
}
