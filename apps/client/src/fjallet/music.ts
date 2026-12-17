// Paradisfjället's sound: the music (score.ts) played by synthesizers and drums made in Web Audio, and
// the run's sounds: the wind by speed, the edge's hiss, landings, the rail's scrape, rings, tricks, a
// fall, the turbo, the countdown and the crowd at the finish. All of it made here, no recordings.
import { load, save } from '../storage.ts';
import { STEP, hz, notesAt, type Note } from './score.ts';

const VOL_KEY = 'elmhood:fjallet-volume';

export class Sound {
    readonly ctx: AudioContext;
    private master: GainNode;
    private music: GainNode;
    private musicTone: BiquadFilterNode;
    private sfx: GainNode;
    private noise: AudioBuffer;
    private verb: ConvolverNode;
    private timer = 0;
    private next = 0;
    private bar = 0;
    private step = 0;
    /** 0 the menu, 1 riding, 2 the turbo */
    level = 0;
    private wind: { g: GainNode; f: BiquadFilterNode };
    private edge: { g: GainNode; f: BiquadFilterNode };
    private grind: { g: GainNode; f: BiquadFilterNode };
    volume: number;

    constructor() {
        this.ctx = new AudioContext();
        const c = this.ctx;
        this.volume = Number(load(VOL_KEY) ?? 0.8);
        if (!Number.isFinite(this.volume)) this.volume = 0.8;
        this.master = c.createGain(); this.master.gain.value = this.volume;
        const comp = c.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
        this.master.connect(comp).connect(c.destination);
        this.music = c.createGain(); this.music.gain.value = 0.55;
        this.musicTone = c.createBiquadFilter(); this.musicTone.type = 'lowpass'; this.musicTone.frequency.value = 18000;
        this.music.connect(this.musicTone).connect(this.master);
        this.sfx = c.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
        // noise, and a short room for the claps and the lead
        const n = c.sampleRate * 2;
        this.noise = c.createBuffer(1, n, c.sampleRate);
        const d = this.noise.getChannelData(0);
        let seed = 12345;
        for (let i = 0; i < n; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = (seed / 0x7fffffff) * 2 - 1; }
        this.verb = c.createConvolver();
        const ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate);
        for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3; }
        this.verb.buffer = ir;
        const wet = c.createGain(); wet.gain.value = 0.22;
        this.verb.connect(wet).connect(this.musicTone);
        // the loops that follow the ride
        this.wind = this.loop('bandpass', 500, 0.7);
        this.edge = this.loop('highpass', 3000, 0.5);
        this.grind = this.loop('bandpass', 2600, 8);
    }

    private loop(type: BiquadFilterType, f: number, q: number) {
        const c = this.ctx, src = c.createBufferSource();
        src.buffer = this.noise; src.loop = true;
        const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
        const g = c.createGain(); g.gain.value = 0;
        src.connect(fl).connect(g).connect(this.sfx);
        src.start();
        return { g, f: fl };
    }

    setVolume(v: number) {
        this.volume = Math.max(0, Math.min(1, v));
        this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
        save(VOL_KEY, String(this.volume));
    }

    /** Starts the music (again) from the top of a bar. */
    start() {
        if (this.ctx.state !== 'running') void this.ctx.resume();
        if (this.timer) return;
        this.next = this.ctx.currentTime + 0.08; this.step = 0;
        this.timer = window.setInterval(() => this.schedule(), 25);
    }
    /** Muffles the music (a menu, a fall) or opens it. */
    muffle(on: boolean) { this.musicTone.frequency.setTargetAtTime(on ? 900 : 18000, this.ctx.currentTime, on ? 0.05 : 0.4); }

    private schedule() {
        while (this.next < this.ctx.currentTime + 0.12) {
            for (const n of notesAt(this.bar, this.step, this.level)) this.play(n, this.next);
            this.next += STEP;
            if (++this.step === 16) { this.step = 0; this.bar++; }
        }
    }

    private play(n: Note, t: number) {
        const c = this.ctx, len = n.len * STEP;
        const env = (g: GainNode, a: number, peak: number, d: number) => {
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(peak, t + a);
            g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        };
        switch (n.v) {
            case 'kick': {
                const o = c.createOscillator(), g = c.createGain();
                o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
                env(g, 0.002, 0.95 * n.vel, 0.32);
                o.connect(g).connect(this.music); o.start(t); o.stop(t + 0.35);
                // the rest of the track ducks under it
                this.music.gain.setValueAtTime(0.32, t); this.music.gain.linearRampToValueAtTime(0.55, t + 0.18);
                break;
            }
            case 'clap': case 'hat': case 'open': {
                const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
                s.buffer = this.noise; s.playbackRate.value = 1;
                f.type = n.v === 'clap' ? 'bandpass' : 'highpass'; f.frequency.value = n.v === 'clap' ? 1400 : 8000; f.Q.value = n.v === 'clap' ? 1.2 : 0.7;
                env(g, 0.001, (n.v === 'clap' ? 0.7 : 0.25) * n.vel, n.v === 'open' ? 0.22 : n.v === 'clap' ? 0.18 : 0.05);
                s.connect(f).connect(g).connect(this.music);
                if (n.v === 'clap') g.connect(this.verb);
                s.start(t, Math.random()); s.stop(t + 0.3);
                break;
            }
            case 'bass': {
                const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
                o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = hz(n.m); o2.frequency.value = hz(n.m - 12);
                f.type = 'lowpass'; f.Q.value = 6;
                f.frequency.setValueAtTime(this.level > 1 ? 1800 : 1100, t); f.frequency.exponentialRampToValueAtTime(160, t + len);
                env(g, 0.005, 0.32 * n.vel, len * 0.95);
                o.connect(f); o2.connect(f); f.connect(g).connect(this.music);
                o.start(t); o2.start(t); o.stop(t + len); o2.stop(t + len);
                break;
            }
            case 'arp': {
                const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
                o.type = 'square'; o.frequency.value = hz(n.m);
                f.type = 'lowpass'; f.frequency.value = this.level > 1 ? 5200 : 2600; f.Q.value = 3;
                env(g, 0.003, 0.08 * n.vel, len * 0.9);
                o.connect(f).connect(g).connect(this.music); g.connect(this.verb);
                o.start(t); o.stop(t + len);
                break;
            }
            case 'pad': {
                const g = c.createGain(), f = c.createBiquadFilter();
                f.type = 'lowpass'; f.frequency.value = 1500;
                g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.045 * n.vel, t + 0.3); g.gain.setTargetAtTime(0.0001, t + len - 0.2, 0.15);
                for (const det of [-9, 0, 9]) {
                    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n.m); o.detune.value = det;
                    o.connect(f); o.start(t); o.stop(t + len + 0.6);
                }
                f.connect(g).connect(this.music); g.connect(this.verb);
                break;
            }
            case 'lead': {
                const g = c.createGain(), f = c.createBiquadFilter();
                f.type = 'lowpass'; f.frequency.value = 3800; f.Q.value = 2;
                env(g, 0.01, 0.09 * n.vel, len);
                for (const det of [-7, 7]) {
                    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n.m); o.detune.value = det;
                    o.connect(f); o.start(t); o.stop(t + len + 0.05);
                }
                f.connect(g).connect(this.music); g.connect(this.verb);
                break;
            }
        }
    }

    /** The loops, every frame: speed (m/s), how hard the edge bites (0..1), on a rail, in the air. */
    ride(speed: number, edge: number, grinding: boolean, air: boolean) {
        const t = this.ctx.currentTime, k = Math.min(1, speed / 35);
        this.wind.g.gain.setTargetAtTime(0.02 + 0.22 * k * (air ? 1.3 : 1), t, 0.1);
        this.wind.f.frequency.setTargetAtTime(300 + 1500 * k, t, 0.1);
        this.edge.g.gain.setTargetAtTime(air || grinding ? 0 : 0.18 * edge * Math.min(1, speed / 10), t, 0.05);
        this.grind.g.gain.setTargetAtTime(grinding ? 0.28 : 0, t, 0.03);
    }
    /** All the loops quiet (paused, the menu). */
    hush() { const t = this.ctx.currentTime; for (const l of [this.wind, this.edge, this.grind]) l.g.gain.setTargetAtTime(0, t, 0.05); }

    private burst(f: number, type: BiquadFilterType, peak: number, dur: number, q = 1) {
        const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
        s.buffer = this.noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
        g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(fl).connect(g).connect(this.sfx); s.start(t, Math.random()); s.stop(t + dur);
    }
    private tone(m: number, at: number, dur: number, peak: number, type: OscillatorType = 'triangle') {
        const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
        o.type = type; o.frequency.value = hz(m);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(this.sfx); o.start(t); o.stop(t + dur + 0.02);
    }
    land(hard: number) { this.burst(220, 'lowpass', Math.min(0.9, 0.25 + hard * 0.05), 0.25); }
    takeoff() { this.burst(1800, 'bandpass', 0.18, 0.18); }
    ring() { this.tone(84, 0, 0.25, 0.25, 'sine'); this.tone(91, 0.07, 0.35, 0.22, 'sine'); this.burst(4000, 'highpass', 0.12, 0.3); }
    trick(points: number) {
        // a rising run of notes on the pentatonic: more of them for a bigger trick
        const scale = [0, 3, 5, 7, 10], n = Math.min(8, 2 + Math.floor(points / 400));
        for (let i = 0; i < n; i++) this.tone(81 + scale[i % 5]! + 12 * Math.floor(i / 5), i * 0.045, 0.18, 0.12);
    }
    bank(total: number) { for (let i = 0; i < 3; i++) this.tone([81, 85, 88][i]! + (total > 5000 ? 12 : 0), i * 0.07, 0.4, 0.14, 'square'); }
    crash() { this.burst(400, 'lowpass', 0.8, 0.6); this.burst(2500, 'bandpass', 0.3, 0.4); }
    turbo() {
        const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = 4;
        f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6000, t + 0.9);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
        s.connect(f).connect(g).connect(this.sfx); s.start(t); s.stop(t + 1.2);
    }
    beep(go: boolean) { this.tone(go ? 88 : 76, 0, go ? 0.6 : 0.2, 0.3, 'square'); }
    cheer() {
        const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 0.6;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
        s.connect(f).connect(g).connect(this.sfx); s.start(t); s.stop(t + 3.3);
        for (const [i, m] of [69, 73, 76, 81].entries()) this.tone(m, 0.1 + i * 0.12, 0.9, 0.12, 'sawtooth');
    }

    close() {
        clearInterval(this.timer); this.timer = 0;
        void this.ctx.close();
    }
}
