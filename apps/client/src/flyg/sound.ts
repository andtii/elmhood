// The flying game's sound, all of it made here in Web Audio, no recordings: a slow, wide music that wakes as one
// takes off, and the flight's own sounds: the wind, the engines, a spore caught, the jump, the parachute, the landing.
import { ambienceBus } from '../ambience/bus.ts';

const BEAT = 60 / 96, STEP = BEAT / 4;
/** The harmony, a chord a bar: its bass, and the four notes above it (MIDI). */
const CHORDS: [number, number[]][] = [[38, [57, 61, 64, 66]], [35, [57, 61, 62, 66]], [31, [57, 59, 62, 66]], [33, [57, 59, 64, 68]], [38, [57, 61, 66, 69]], [30, [57, 61, 64, 69]], [31, [59, 62, 66, 69]], [33, [59, 61, 64, 69]]];
/** The tune, over the eight bars: [step, note, how many steps]. */
const TUNE: [number, number, number][] = [[0, 73, 6], [6, 76, 6], [12, 78, 12], [32, 81, 6], [38, 78, 6], [44, 76, 10], [64, 73, 6], [70, 74, 6], [76, 78, 12], [92, 76, 4], [96, 78, 8], [104, 81, 8], [112, 83, 14]];
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

export class Sound {
    readonly ctx = ambienceBus().ac; /** 0 on the pad, 1 the ship, 2 the jets, 3 the parachute */ level = 0;
    private out: GainNode; private comp: AudioNode; private loops: AudioScheduledSourceNode[] = []; private music: GainNode; private tone: BiquadFilterNode; private echo: DelayNode; private noise: AudioBuffer; private wind; private roar; private hum: OscillatorNode; private humGain: GainNode; private timer = 0; private next = 0; private n = 0; private quick = 0; private quickAt = 0;
    constructor() {
        const c = this.ctx;
        this.out = c.createGain(); this.out.gain.value = 0.8; const comp = this.comp = c.createDynamicsCompressor(); comp.threshold.value = -15; comp.ratio.value = 4; this.out.connect(comp).connect(ambienceBus().direct);
        this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 15000; this.tone.connect(this.out); this.music = c.createGain(); this.music.gain.value = 0.5; this.music.connect(this.tone);
        this.echo = c.createDelay(2); this.echo.delayTime.value = STEP * 3; const fb = c.createGain(), dull = c.createBiquadFilter(), eo = c.createGain(); fb.gain.value = 0.46; dull.type = 'lowpass'; dull.frequency.value = 2600; eo.gain.value = 0.5; this.echo.connect(dull).connect(fb).connect(this.echo); dull.connect(eo).connect(this.music);
        this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.wind = this.loop('bandpass', 500, 0.6); this.roar = this.loop('lowpass', 240, 0.8); this.hum = c.createOscillator(); this.hum.type = 'sawtooth'; this.hum.frequency.value = 55; const hf = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 320; this.humGain = c.createGain(); this.humGain.gain.value = 0; this.hum.connect(hf).connect(this.humGain).connect(this.out); this.hum.start();
    }
    private loop(type: BiquadFilterType, f: number, q: number) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(); this.loops.push(s); return { b, g }; }
    /** Starts at once; called in the press itself, so the browser lets it. */
    start() { void this.ctx.resume(); if (this.timer) return; this.next = this.ctx.currentTime + 0.05; this.timer = window.setInterval(() => { if (this.next < this.ctx.currentTime - 0.3) this.next = this.ctx.currentTime + 0.05; while (this.next < this.ctx.currentTime + 0.16) { this.play(this.n++, this.next); this.next += STEP; } }, 40); }
    muffle(on: boolean) { this.tone.frequency.setTargetAtTime(on ? 700 : 15000, this.ctx.currentTime, 0.15); if (on) this.air(0, 0, 0); }
    /** The air about one: `v` m/s, `ship` and `jet` 0..1 how hard they push. */
    air(v: number, ship: number, jet: number) { const t = this.ctx.currentTime, s = (p: AudioParam, x: number) => p.setTargetAtTime(x, t, 0.12); s(this.wind.g.gain, Math.min(0.16, v / 1500)); s(this.wind.b.frequency, 350 + Math.min(1700, v * 3.2)); s(this.roar.g.gain, ship * 0.26 + jet * 0.20); s(this.roar.b.frequency, 170 + ship * 260 + jet * 900); s(this.humGain.gain, ship * 0.045 + jet * 0.014); s(this.hum.frequency, 46 + ship * 40 + jet * 70); }
    private tn(type: OscillatorType, f: number, t: number, a: number, peak: number, d: number, to: AudioNode, cut = 0, bend = 0) {
        const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (bend) o.frequency.exponentialRampToValueAtTime(bend, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        if (cut) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = cut; o.connect(b).connect(g); } else o.connect(g); g.connect(to); o.start(t); o.stop(t + d + 0.05); return g;
    }
    private hiss(t: number, type: BiquadFilterType, f: number, q: number, peak: number, d: number, to: AudioNode, bend = 0, a = 0.003) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); if (bend) b.frequency.exponentialRampToValueAtTime(bend, t + d); b.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + d + 0.05); }
    private play(n: number, t: number) {
        const s = n % 16, bar = Math.floor(n / 16) % 8, [low, up] = CHORDS[bar]!, L = this.level, M = this.music, full = L === 1 || L === 2;
        if (s === 0) for (const [i, m] of up.entries()) { this.tn('sawtooth', hz(m) * (1 + (i % 2 ? 0.003 : -0.003)), t, 0.9, 0.05, 3.1, M, full ? 1500 : 850); this.tn('triangle', hz(m - 12), t, 0.7, 0.05, 3.0, M); }
        if (s === 0 || (full && s === 10)) this.tn('sine', hz(low), t, 0.03, 0.32, s ? 0.9 : 2.0, M);
        if (full && s % 2 === 0) this.tn('sawtooth', hz(low + (s % 8 === 6 ? 12 : 0)), t, 0.005, 0.10, 0.22, M, L === 2 ? 700 : 420);
        if (L !== 3 ? s % (full ? 1 : 2) === 0 : s % 4 === 0) { const k = (s * 3 + (s >> 2) + bar) % 4, g = this.tn('triangle', hz(up[k]! + 12 + (L === 2 && s % 4 === 3 ? 12 : 0)), t, 0.004, s % 4 ? 0.045 : 0.075, 0.28, M); g.connect(this.echo); }
        if (full) { if (s % 8 === 0 || (L === 2 && s === 14)) this.tn('sine', 130, t, 0.002, 0.55, 0.26, M, 0, 42); if (s % 8 === 4) this.hiss(t, 'bandpass', 1700, 0.8, 0.22, 0.17, M); if (s % 2 === 0 || L === 2) this.hiss(t, 'highpass', 8500, 0.5, s % 4 === 2 ? 0.075 : 0.035, 0.05, M); }
        const at = n % 128; if (Math.floor(n / 128) % 2 || L === 3) for (const [w, m, l] of TUNE) if (w === at) { const g = this.tn('triangle', hz(m), t, 0.03, 0.16, l * STEP * 1.3, M); g.connect(this.echo); this.tn('sine', hz(m + 12), t, 0.02, 0.03, l * STEP, M); }
    }
    /** Through a ring: a rush upwards and a bright fifth. */
    ring() { const t = this.ctx.currentTime; this.hiss(t, 'bandpass', 500, 1.2, 0.45, 0.9, this.out, 4200, 0.05); this.tn('sawtooth', 110, t, 0.03, 0.12, 0.8, this.out, 1400, 330); for (const [i, m] of [74, 81, 86].entries()) { const g = this.tn('triangle', hz(m), t + i * 0.05, 0.004, 0.16, 0.7, this.out); g.connect(this.echo); } }
    roll() { const t = this.ctx.currentTime; this.hiss(t, 'bandpass', 380, 1.6, 0.4, 0.45, this.out, 1500, 0.12); this.hiss(t + 0.4, 'bandpass', 1500, 1.6, 0.3, 0.45, this.out, 350, 0.05); }
    /** A spore caught: the next note up a scale when they come quickly after one another. */
    spore() { const t = this.ctx.currentTime; this.quick = t - this.quickAt < 1.5 ? Math.min(11, this.quick + 1) : 0; this.quickAt = t; const m = 74 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26][this.quick]!; for (const [i, h] of [0, 7, 12].entries()) { const g = this.tn('sine', hz(m + h), t + i * 0.035, 0.004, 0.17 - i * 0.04, 0.6, this.out); g.connect(this.echo); } }
    portal() { const t = this.ctx.currentTime; this.hiss(t, 'bandpass', 300, 2.5, 0.5, 1.9, this.out, 5200, 0.5); this.tn('sine', 90, t, 0.4, 0.3, 1.9, this.out, 0, 880); this.tn('triangle', 180, t + 0.5, 0.5, 0.12, 1.8, this.out, 0, 1320); }
    jump() { const t = this.ctx.currentTime; this.hiss(t, 'bandpass', 2400, 0.8, 0.5, 0.9, this.out, 300); this.hiss(t + 0.45, 'lowpass', 300, 1, 0.6, 1.0, this.out, 1800, 0.15); }
    chute() { const t = this.ctx.currentTime; this.hiss(t, 'highpass', 1500, 0.6, 0.35, 0.35, this.out); this.tn('sine', 120, t + 0.28, 0.004, 0.6, 0.35, this.out, 0, 45); this.hiss(t + 0.28, 'lowpass', 900, 0.8, 0.6, 0.5, this.out, 200); }
    land(wet: boolean) { const t = this.ctx.currentTime; if (wet) { this.hiss(t, 'bandpass', 900, 0.7, 0.7, 1.0, this.out, 260); this.hiss(t + 0.15, 'highpass', 3000, 0.7, 0.2, 0.8, this.out); } else { this.tn('sine', 95, t, 0.003, 0.7, 0.28, this.out, 0, 38); this.hiss(t, 'lowpass', 700, 0.8, 0.4, 0.25, this.out); } }
    thump() { this.tn('sine', 70, this.ctx.currentTime, 0.004, 0.6, 0.5, this.out, 0, 32); this.hiss(this.ctx.currentTime, 'lowpass', 500, 0.7, 0.4, 0.9, this.out); }
    click() { this.tn('sine', 660, this.ctx.currentTime, 0.003, 0.12, 0.12, this.out); }
    fanfare() { const t = this.ctx.currentTime; for (const [i, m] of [69, 73, 76, 81, 85].entries()) { const g = this.tn('triangle', hz(m), t + i * 0.11, 0.01, 0.2, 0.9, this.out); g.connect(this.echo); } }
    close() { clearInterval(this.timer); this.timer = 0; this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12); setTimeout(() => { for (const s of [...this.loops, this.hum]) s.stop(); this.comp.disconnect(); }, 500); }
}
