// The mountain's own sounds, made here: the wind of one's speed, the edges in the snow (dry and
// scraping when it is hard, soft when it is deep), landings and falls. Not the music (portalgame/music.ts).
import { ambienceBus } from '../ambience/bus.ts';

export class Sound {
    readonly ctx = ambienceBus().ac; private loops: AudioBufferSourceNode[] = [];
    private out = this.ctx.createGain(); private noise: AudioBuffer;
    private dull = this.ctx.createBiquadFilter(); private wind; private edge; private hiss; private low;
    constructor() {
        const c = this.ctx, n = c.sampleRate * 3; this.noise = c.createBuffer(1, n, c.sampleRate);
        const d = this.noise.getChannelData(0); let b = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b = b * 0.82 + w * 0.18; d[i] = b * 1.6 + w * 0.25; }
        this.out.gain.value = 0.55; this.out.connect(ambienceBus().direct); this.dull.type = 'lowpass'; this.dull.frequency.value = 20000; this.dull.connect(this.out);
        this.wind = this.band('bandpass', 420, 0.7); this.edge = this.band('bandpass', 1500, 0.9); this.hiss = this.band('highpass', 3800, 0.5); this.low = this.band('lowpass', 150, 0.8);
    }
    private band(type: BiquadFilterType, f: number, q: number) {
        const s = this.ctx.createBufferSource(), b = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.9 + Math.random() * 0.2;
        b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(this.dull); s.start(0, Math.random() * 2); this.loops.push(s); return { b, g };
    }
    /** v: m/s; edge 0..1: how hard the edges work; firm 0..1 */
    ride(v: number, edge: number, firm: number, air: boolean, rail: 'bar' | 'box' | 'log' | null = null) {
        const t = this.ctx.currentTime, s = Math.min(1, v / 32), set = (p: AudioParam, x: number, k = 0.07) => p.setTargetAtTime(x, t, k);
        set(this.wind.g.gain, 0.03 * Math.min(1, v) + 0.55 * s * s * (air ? 1.25 : 1), 0.2); set(this.wind.b.frequency, 260 + 900 * s, 0.2);
        // on steel it sings, on a box it hums, on a log it rumbles
        if (rail) { set(this.edge.g.gain, 0.42 * Math.min(1, v / 9), 0.02); set(this.edge.b.frequency, { bar: 2500, box: 1250, log: 420 }[rail] + 25 * v, 0.02); set(this.edge.b.Q, { bar: 9, box: 4, log: 1.2 }[rail], 0.02); set(this.hiss.g.gain, rail === 'log' ? 0.02 : 0.06); return; }
        set(this.edge.b.Q, 0.9);
        const e = air ? 0 : Math.min(1, v / 7) * (0.10 + 0.9 * edge); set(this.edge.g.gain, e * (0.16 + 0.34 * firm)); set(this.edge.b.frequency, 520 + 1100 * firm + 900 * s * edge);
        set(this.hiss.g.gain, e * (0.05 + 0.15 * s) * (0.5 + 0.5 * firm));
    }
    /** An avalanche: k 0..1, how near and how large. */
    slide(k: number) { const t = this.ctx.currentTime; this.low.g.gain.setTargetAtTime(2.6 * k * k, t, 0.25); this.low.b.frequency.setTargetAtTime(110 + 330 * k, t, 0.25); }
    /** Hunted (danger.ts), 0..1: the mountain goes dull round one. */
    fear(k: number) { this.dull.frequency.setTargetAtTime(20000 * (0.03 ** k), this.ctx.currentTime, 0.15); }
    /** One's own heart: two low knocks. */
    heart(k: number) {
        const c = this.ctx; for (const [after, loud, hz] of [[0, 1, 62], [0.13 + 0.07 * (1 - k), 0.7, 50]] as const) {
            const t = c.currentTime + after, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(hz * 2.1, t); o.frequency.exponentialRampToValueAtTime(hz, t + 0.06);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime((0.25 + 1.15 * k) * loud, t + 0.014); g.gain.exponentialRampToValueAtTime(0.001, t + 0.21); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.23);
        }
    }
    /** One leap of the bear's: its paws in the snow and a panting breath. `near` 0..1, `side` -1 (left) .. 1. */
    leap(near: number, side: number) {
        const c = this.ctx, p = c.createStereoPanner(); p.pan.value = side * 0.8; p.connect(this.out);
        for (const [after, long, from, to, loud] of [[0, 0.12, 420, 70, 1.1], [0.07, 0.12, 360, 60, 0.9], [0.16, 0.26, 700, 330, 0.55]] as const) {
            const t = c.currentTime + after, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = after > 0.1 ? 'bandpass' : 'lowpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + long);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud * near * near + 0.002, t + long * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + long); s.connect(f); f.connect(g); g.connect(p); s.start(t, Math.random() * 2, long + 0.02);
        }
    }
    quiet() { const t = this.ctx.currentTime; for (const x of [this.wind, this.edge, this.hiss, this.low]) x.g.gain.setTargetAtTime(0, t, 0.08); }
    /** Down on a rail. */
    clank(wood: boolean) { this.thud(wood ? 0.45 : 0.2, wood); if (!wood) for (const hz of [1340, 2170, 3490]) this.bells([hz], 0.045); }
    thud(k: number, soft = false) {
        const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(soft ? 500 : 1100, t); f.frequency.exponentialRampToValueAtTime(90, t + 0.3);
        g.gain.setValueAtTime(0.25 + 0.9 * k, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25 + 0.3 * k); s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random() * 2, 0.7);
    }
    /** A bear: a growl that rises and falls, rough as breath through a wide throat. `near` 0..1. */
    roar(near: number) {
        const c = this.ctx, t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(), rough = c.createGain(), lfo = c.createOscillator(), depth = c.createGain(), air = c.createBufferSource(), ag = c.createGain();
        f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(900, t + 0.35); f.frequency.linearRampToValueAtTime(240, t + 1.25);
        for (const [n, v] of [[1, 0.5], [1.51, 0.3], [2.02, 0.22]] as const) { const o = c.createOscillator(), q = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(62 * n, t); o.frequency.linearRampToValueAtTime(96 * n, t + 0.35); o.frequency.linearRampToValueAtTime(50 * n, t + 1.3); q.gain.value = v; o.connect(q); q.connect(rough); o.start(t); o.stop(t + 1.4); }
        air.buffer = this.noise; ag.gain.value = 0.7; air.connect(ag); ag.connect(rough); air.start(t, Math.random(), 1.4);
        rough.gain.value = 0.6; lfo.type = 'triangle'; lfo.frequency.value = 27; depth.gain.value = 0.4; lfo.connect(depth); depth.connect(rough.gain); lfo.start(t); lfo.stop(t + 1.4);
        g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.35 + 0.75 * near, t + 0.16); g.gain.setValueAtTime(0.35 + 0.75 * near, t + 0.6); g.gain.exponentialRampToValueAtTime(0.001, t + 1.35); rough.connect(f); f.connect(g); g.connect(this.out);
    }
    /** Small bells, one after another (Hz): a gate, a bonus, a finish. */
    bells(notes: number[], loud = 0.2) {
        const c = this.ctx; notes.forEach((hz, i) => { const t = c.currentTime + i * 0.085, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = hz; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.45); });
    }
    /** Rockets bursting, each so many seconds from now: a whistle up, a bang, a crackle after it. */
    rockets(bursts: number[]) {
        const c = this.ctx; for (const after of bursts) {
            const t = c.currentTime + after, w = c.createOscillator(), wg = c.createGain(), up = Math.max(c.currentTime, t - 0.8); w.frequency.setValueAtTime(700, up); w.frequency.exponentialRampToValueAtTime(2300 + 500 * Math.random(), t);
            wg.gain.setValueAtTime(0.0001, up); wg.gain.linearRampToValueAtTime(0.022, t - 0.1); wg.gain.linearRampToValueAtTime(0.0001, t); w.connect(wg); wg.connect(this.out); w.start(up); w.stop(t);
            const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(70, t + 0.7); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1); s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random() * 1.5, 1.2);
            const k = c.createBufferSource(), kf = c.createBiquadFilter(), kg = c.createGain(); k.buffer = this.noise; kf.type = 'highpass'; kf.frequency.value = 3500; kg.gain.setValueAtTime(0, t); for (let i = 0; i < 16; i++) { const q = t + 0.45 + Math.random() * 1.1; kg.gain.setValueAtTime(0.05 + 0.07 * Math.random(), q); kg.gain.setValueAtTime(0, q + 0.012); } k.loop = true; k.connect(kf); kf.connect(kg); kg.connect(this.out); k.start(t); k.stop(t + 1.7);
        }
    }
    set level(v: number) { this.out.gain.value = 0.55 * v; }
    close() { for (const s of this.loops) s.stop(); this.out.disconnect(); }
}
