// Bowling's sounds, made on the spot (no files): the ball's rumble down the lane, the crash of the
// pins, a ball into the gutter or the pit, a little fanfare on a strike, and the hall's murmur (far
// pins, voices) while one is in it. Through the soundscape's bus (section 26), as pool's (pool/sound.ts).
import { ambienceBus } from '../ambience/bus.ts';
import { whiteNoise } from '../ambience/synth.ts';

let lastAt = 0, inFrame = 0;

function burst(freq: number, len: number, gain: number, q: number, type: BiquadFilterType = 'bandpass') {
    const { ac, master } = ambienceBus();
    if (ac.state !== 'running' || gain < 0.002) return;
    const now = ac.currentTime;
    // a crash of ten pins in one moment is a few clacks, not dozens
    if (now - lastAt < 0.006) { if (++inFrame > 5) return; } else inFrame = 0;
    lastAt = now;
    const g = ac.createGain();
    g.connect(master);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + len);
    const n = ac.createBufferSource();
    n.buffer = whiteNoise(ac);
    n.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ac.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    n.connect(f).connect(g);
    n.start(now, Math.random()); n.stop(now + len + 0.02);
}

function note(freq: number, at: number, len: number, gain: number) {
    const { ac, master } = ambienceBus();
    if (ac.state !== 'running') return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + len + 0.02);
}

/** The rumble of a rolling ball: one looping noise, its loudness and pitch set every frame. */
class Rumble {
    private src: AudioBufferSourceNode | null = null;
    private f: BiquadFilterNode | null = null;
    private g: GainNode | null = null;
    set(level: number, speed: number) {
        const { ac, master } = ambienceBus();
        if (ac.state !== 'running') return;
        if (!this.src) {
            if (level < 0.003) return;
            this.src = ac.createBufferSource(); this.src.buffer = whiteNoise(ac); this.src.loop = true;
            this.f = ac.createBiquadFilter(); this.f.type = 'lowpass'; this.f.Q.value = 3;
            this.g = ac.createGain(); this.g.gain.value = 0;
            this.src.connect(this.f).connect(this.g).connect(master);
            this.src.start();
        }
        const t = ac.currentTime;
        this.f!.frequency.setTargetAtTime(90 + speed * 28, t, 0.05);
        this.g!.gain.setTargetAtTime(level, t, 0.06);
        if (level < 0.003) this.stop();
    }
    stop() {
        if (!this.src) return;
        const s = this.src, g = this.g!;
        const { ac } = ambienceBus();
        g.gain.setTargetAtTime(0, ac.currentTime, 0.05);
        s.stop(ac.currentTime + 0.3);
        this.src = null; this.f = null; this.g = null;
    }
}

/** The hall's murmur: low voices and, now and then, pins falling on a lane far off. */
class Murmur {
    private src: AudioBufferSourceNode | null = null;
    private g: GainNode | null = null;
    private next = 0;
    set(level: number) {
        const { ac, master } = ambienceBus();
        if (ac.state !== 'running') return;
        if (!this.src && level > 0.002) {
            this.src = ac.createBufferSource(); this.src.buffer = whiteNoise(ac); this.src.loop = true;
            const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.7;
            this.g = ac.createGain(); this.g.gain.value = 0;
            this.src.connect(f).connect(this.g).connect(master);
            this.src.start();
        }
        if (!this.src) return;
        this.g!.gain.setTargetAtTime(level * 0.035, ac.currentTime, 0.4);
        if (level < 0.002) { this.src.stop(ac.currentTime + 1.5); this.src = null; this.g = null; return; }
        // far pins: a soft crash every 6..20 s
        const now = performance.now();
        if (now > this.next) {
            if (this.next > 0) for (let i = 0; i < 4; i++) setTimeout(() => burst(2600 + Math.random() * 1400, 0.09, 0.02 * level, 3), i * 25 + Math.random() * 40);
            this.next = now + 6000 + Math.random() * 14000;
        }
    }
}

export const rumble = new Rumble(), murmur = new Murmur();

export const bowlSounds = {
    /** the ball set down on the lane */
    release(g = 1) { burst(160, 0.18, 0.12 * g, 1.2, 'lowpass'); },
    /** ball on pin, pin on pin, `v` m/s */
    pin(v: number, g = 1) { burst(2400 + Math.random() * 1800, 0.08 + Math.min(0.08, v * 0.02), Math.min(0.24, 0.05 + v * 0.05) * g, 4); burst(900, 0.05, Math.min(0.08, 0.02 + v * 0.02) * g, 2); },
    /** into a gutter */
    gutter(g = 1) { burst(220, 0.3, 0.08 * g, 1, 'lowpass'); },
    /** into the pit, a pin on the kickback */
    thud(g = 1) { burst(110, 0.25, 0.1 * g, 1, 'lowpass'); },
    /** off a bumper */
    bump(g = 1) { burst(600, 0.08, 0.08 * g, 2); },
    /** a strike: a rising little fanfare */
    strike(g = 1) { [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.09, 0.35, 0.07 * g)); },
    /** a spare: two notes */
    spare(g = 1) { [659, 988].forEach((f, i) => note(f, i * 0.1, 0.3, 0.06 * g)); },
};
