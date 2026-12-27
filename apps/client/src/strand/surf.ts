// What one hears on the beach. The waves: made on the spot like the town's other short sounds (ambience/synth.ts), one for each
// wave that runs up the sand (place.ts WAVE), louder nearer the water. The birds: gulls over the bay, warblers and sparrows in
// the pines behind. Out in the open: muffled under water by the bus. The man who sings: singer.ts.
import { ambienceBus } from '../ambience/bus.ts';
import { playSong } from '../ambience/playSong.ts';
import { sing, type Song } from '../ambience/songs.ts';
import { rng } from '../world/nature/rand.ts';
import { out, whiteNoise } from '../ambience/synth.ts';
import { WAVE } from './place.ts';

/** Noise in a band, up to `gain` at `at` + `up` s and gone at `at` + `len`; its pitch falls from `f0` to `f1` Hz. */
function roll(at: number, up: number, len: number, gain: number, f0: number, f1: number, low: boolean): void {
    const o = out(0.0001, true);
    if (!o) return;
    const { ac, g } = o, t = o.t + at, s = ac.createBufferSource(), f = ac.createBiquadFilter();
    s.buffer = whiteNoise(ac); s.loop = true;
    f.type = low ? 'lowpass' : 'bandpass'; f.Q.value = low ? 0.3 : 0.5;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + up);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g);
    s.start(t, (at * 0.37) % 2); s.stop(t + len + 0.1);
}

/** A gull: a long call that falls, and a few short ones after it, now and then. */
function gull(r: () => number): Song {
    const notes: Song['notes'] = [], f = 980 + 220 * r(), n = 2 + Math.floor(r() * 5);
    let t = 0;
    for (let i = 0; i < n; i++) {
        const d = i ? 0.2 + 0.08 * r() : 0.5 + 0.25 * r(), top = f * (i ? 1.12 - 0.03 * i : 1);
        notes.push({ t, d: d * 0.3, f0: top * 0.78, f1: top, g: 0.5 }, { t: t + d * 0.3, d: d * 0.7, f0: top, f1: top * 0.66, g: 0.55 });
        t += d + 0.07 + 0.05 * r();
    }
    return { wave: 'sawtooth', notes };
}

export class Surf {
    private bird = 2.5;
    /** One bird after another, a few seconds between them. */
    private birds(t: number): void {
        if (t < this.bird) return;
        const r = rng((t * 1000) | 0), bus = ambienceBus();
        this.bird = t + 2.2 + 4.5 * r();
        if (bus.ac.state !== 'running') return;
        const kind = r(), pan = 1.6 * r() - 0.8;
        if (kind < 0.4) playSong(bus, gull(r), 0.3 + 0.3 * r(), pan, 50 + 60 * r());
        else playSong(bus, sing(kind < 0.75 ? 'warbler' : 'sparrow', r), 0.35 + 0.25 * r(), pan, 25 + 25 * r());
    }

    private wave = NaN;
    /** Every frame: `t` the waves' clock (s), `off` how far the water is (m). */
    tick(t: number, off: number): void {
        this.birds(t);
        const n = Math.floor(t / WAVE);
        if (n === this.wave) return;
        this.wave = n;
        const k = 0.55 / (1 + (Math.max(0, off) / 26) ** 1.5) + 0.12, big = 0.8 + 0.35 * Math.sin(n * 2.4);
        // the sea itself, always there; the wave that breaks; its water running up the sand, and hissing back
        roll(0, 3, WAVE + 4, 0.10 * k, 320, 240, true);
        roll(0, 0.9, 4.6, 0.30 * k * big, 900, 260, true);
        roll(0.5, 1.1, 3.6, 0.085 * k * big, 2600, 1500, false);
        roll(2.4, 1.6, 4.4, 0.04 * k * big, 4200, 3000, false);
    }
}
