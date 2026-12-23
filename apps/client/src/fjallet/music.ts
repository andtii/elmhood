// Paradisfjället's sound: the music (score.ts) played by synthesizers and drums made in Web Audio, and
// the run's sounds: the wind by speed, the edge's hiss, landings, the rail's scrape, rings, tricks, a
// fall, the turbo, the countdown and the crowd at the finish. All of it made here, no recordings.
import { ambienceBus } from '../ambience/bus.ts';
import { load, save } from '../storage.ts';
import { STEP, hz, notesAt, type Note } from './score.ts';

const VOL_KEY = 'elmhood:fjallet-volume';

/** A soft clipper's curve: `k` how hard. */
function curve(k: number): Float32Array<ArrayBuffer> {
    const n = 1024, out = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; out[i] = Math.tanh(k * x) / Math.tanh(k); }
    return out;
}

export class Sound {
    readonly ctx: AudioContext;
    private master: GainNode;
    private music: GainNode;
    private musicTone: BiquadFilterNode;
    /** what ducks under the kick (all but the drums) */
    private bus: GainNode;
    private drums: GainNode;
    private drive: WaveShaperNode;
    private bassDrive: WaveShaperNode;
    private echo: DelayNode;
    private sfx: GainNode;
    private noise: AudioBuffer;
    private verb: ConvolverNode;
    private readonly out: AudioNode;
    private readonly loops: AudioBufferSourceNode[] = [];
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
        this.ctx = ambienceBus().ac;
        const c = this.ctx;
        this.volume = Number(load(VOL_KEY) ?? 0.8);
        if (!Number.isFinite(this.volume)) this.volume = 0.8;
        this.volume = Math.max(0.1, this.volume);   // silent is the bar's sound switch, not this
        this.master = c.createGain(); this.master.gain.value = this.volume;
        const comp = this.out = c.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
        this.master.connect(comp).connect(ambienceBus().direct);
        this.music = c.createGain(); this.music.gain.value = 0.62;
        this.musicTone = c.createBiquadFilter(); this.musicTone.type = 'lowpass'; this.musicTone.frequency.value = 18000;
        this.music.connect(this.musicTone).connect(this.master);
        this.bus = c.createGain(); this.bus.connect(this.music);
        this.drums = c.createGain(); this.drums.gain.value = 0.9; this.drums.connect(this.music);
        this.drive = c.createWaveShaper(); this.drive.curve = curve(2.5);
        this.bassDrive = c.createWaveShaper(); this.bassDrive.curve = curve(6); this.bassDrive.oversample = '2x';
        // an echo on the stabs and the lead, a dotted eighth
        this.echo = c.createDelay(1); this.echo.delayTime.value = STEP * 3;
        const fb = c.createGain(); fb.gain.value = 0.32;
        const eTone = c.createBiquadFilter(); eTone.type = 'lowpass'; eTone.frequency.value = 3000;
        const eOut = c.createGain(); eOut.gain.value = 0.35;
        this.echo.connect(eTone).connect(fb).connect(this.echo); eTone.connect(eOut).connect(this.bus);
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
        src.start(); this.loops.push(src);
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
    muffle(on: boolean) { this.muffled = on; this.musicTone.frequency.setTargetAtTime(on ? 900 : 18000, this.ctx.currentTime, on ? 0.05 : 0.4); }
    private muffled = false;

    private schedule() {
        while (this.next < this.ctx.currentTime + 0.12) {
            for (const n of notesAt(this.bar, this.step, this.level)) this.play(n, this.next);
            this.next += STEP;
            if (++this.step === 16) { this.step = 0; this.bar++; }
        }
    }

    private play(n: Note, t: number) {
        const c = this.ctx, len = n.len * STEP, hot = this.level > 1;
        const env = (g: GainNode, a: number, peak: number, d: number) => {
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
            g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        };
        const noise = (f: number, type: BiquadFilterType, q: number, peak: number, d: number, to: AudioNode = this.music, rate = 1) => {
            const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
            s.buffer = this.noise; s.playbackRate.value = rate;
            fl.type = type; fl.frequency.value = f; fl.Q.value = q;
            env(g, 0.001, peak, d);
            s.connect(fl).connect(g).connect(to);
            s.start(t, Math.random()); s.stop(t + d + 0.05);
            return { g, fl };
        };
        /** Saws `det` cents apart through one filter: a supersaw. */
        const saws = (m: number, dets: number[], f: BiquadFilterNode, end: number) => {
            for (const det of dets) {
                const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det;
                o.connect(f); o.start(t); o.stop(end);
            }
        };
        switch (n.v) {
            case 'kick': {
                // a click, a punchy body falling from 170 to 45 Hz, a little drive
                const o = c.createOscillator(), g = c.createGain();
                o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.09);
                env(g, 0.001, 1.1 * n.vel, 0.38);
                o.connect(g).connect(this.drive).connect(this.drums); o.start(t); o.stop(t + 0.4);
                noise(3500, 'highpass', 0.7, 0.25 * n.vel, 0.012, this.drums);
                // the rest of the music ducks under it, hard: the pump
                if (n.vel > 0.6) { this.bus.gain.setValueAtTime(0.25, t); this.bus.gain.linearRampToValueAtTime(1, t + 0.16); }
                break;
            }
            case 'snare': {
                const o = c.createOscillator(), g = c.createGain();
                o.type = 'triangle'; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(160, t + 0.06);
                env(g, 0.001, 0.5 * n.vel, 0.12);
                o.connect(g).connect(this.drums); o.start(t); o.stop(t + 0.15);
                const sn = noise(2200, 'bandpass', 0.8, 0.75 * n.vel, n.vel > 0.6 ? 0.22 : 0.08, this.drums);
                if (n.vel > 0.6) sn.g.connect(this.verb);
                break;
            }
            case 'hat': noise(9000, 'highpass', 0.8, 0.22 * n.vel, 0.035, this.drums); break;
            case 'open': noise(8000, 'highpass', 0.6, 0.25 * n.vel, 0.25, this.drums); break;
            case 'crash': { const x = noise(6000, 'highpass', 0.4, 0.4 * n.vel, 2.2, this.drums, 0.8); x.g.connect(this.verb); break; }
            case 'rise': {
                // white noise swept up over the bar into the next phrase
                const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
                s.buffer = this.noise; s.loop = true; fl.type = 'bandpass'; fl.Q.value = 3;
                fl.frequency.setValueAtTime(300, t); fl.frequency.exponentialRampToValueAtTime(9000, t + len);
                g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28 * n.vel, t + len * 0.95); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.05);
                s.connect(fl).connect(g).connect(this.bus); g.connect(this.verb); s.start(t); s.stop(t + len + 0.1);
                break;
            }
            case 'bass': {
                // a reese: two saws a little apart and a sub, driven, the filter opening on each hit
                const f = c.createBiquadFilter(), g = c.createGain(), sub = c.createOscillator(), sg = c.createGain();
                f.type = 'lowpass'; f.Q.value = 7;
                const top = this.level === 0 ? 500 : hot ? 2600 : 1700;
                f.frequency.setValueAtTime(top, t); f.frequency.exponentialRampToValueAtTime(140, t + Math.max(0.09, len * 0.9));
                env(g, 0.003, 0.3 * n.vel, len * 0.95 + 0.03);
                saws(n.m, [-14, 14], f, t + len + 0.06);
                f.connect(this.bassDrive).connect(g).connect(this.bus);
                sub.type = 'sine'; sub.frequency.value = hz(n.m - 12);
                env(sg, 0.003, 0.4 * n.vel, len * 0.95 + 0.03);
                sub.connect(sg).connect(this.bus); sub.start(t); sub.stop(t + len + 0.06);
                break;
            }
            case 'stab': {
                const f = c.createBiquadFilter(), g = c.createGain();
                f.type = 'lowpass'; f.Q.value = 4;
                f.frequency.setValueAtTime(hot ? 7000 : 4500, t); f.frequency.exponentialRampToValueAtTime(600, t + 0.16);
                env(g, 0.002, 0.05 * n.vel, 0.2);
                saws(n.m, [-22, -8, 0, 8, 22], f, t + 0.24);
                f.connect(g).connect(this.bus); g.connect(this.verb); g.connect(this.echo);
                break;
            }
            case 'pad': {
                const g = c.createGain(), f = c.createBiquadFilter();
                f.type = 'lowpass'; f.frequency.value = this.level === 0 ? 900 : 1800;
                g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.04 * n.vel, t + 0.4); g.gain.setTargetAtTime(0.0001, t + len - 0.2, 0.15);
                saws(n.m, [-12, 0, 12], f, t + len + 0.6);
                f.connect(g).connect(this.bus); g.connect(this.verb);
                break;
            }
            case 'lead': {
                const g = c.createGain(), f = c.createBiquadFilter();
                f.type = 'lowpass'; f.frequency.value = 6500; f.Q.value = 3;
                env(g, 0.006, 0.075 * n.vel, len + 0.05);
                saws(n.m, [-16, -5, 5, 16], f, t + len + 0.1);
                // and a square an octave down, for body
                const o = c.createOscillator(); o.type = 'square'; o.frequency.value = hz(n.m - 12); o.connect(f); o.start(t); o.stop(t + len + 0.1);
                f.connect(g).connect(this.bus); g.connect(this.verb); g.connect(this.echo);
                break;
            }
        }
    }

    /** The loops, every frame: speed (m/s), how hard the edge bites (0..1), on a rail, in the air. */
    ride(speed: number, edge: number, grinding: boolean, air: boolean, airT = 0) {
        const t = this.ctx.currentTime, k = Math.min(1, speed / 45);
        // in the air the music closes down (the longer the jump, the further), and opens on landing
        if (!this.muffled) this.musicTone.frequency.setTargetAtTime(air && airT > 0.25 ? Math.max(700, 6000 - airT * 3500) : 18000, t, air ? 0.25 : 0.04);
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
        for (const s of this.loops) s.stop();
        this.out.disconnect();
    }
}
