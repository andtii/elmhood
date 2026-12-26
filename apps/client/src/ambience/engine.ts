import { immersion } from '../swim/dive.ts';
// The sound itself: the looped layers (mix.ts says how loud each is) and the one-shots, made with
// Web Audio from noise and oscillators, no sound files. A layer's nodes exist only while it can be
// heard, and everything that moves by itself (gusts, lapping water) is driven by slow noise on the
// audio thread, so nothing runs per frame.
import { ambienceBus, type Bus } from './bus.ts';
import { brightness, LAYERS, silence, type Layer, type Levels } from './mix.ts';
import { songLength, type Song } from './songs.ts';

/** Each layer's gain at level 1: the whole soundscape stays well under voices and the radio. */
const GAIN: Record<Layer, number> = { air: 0.05, town: 0.16, leaves: 0.14, wind: 0.22, water: 0.2, rails: 0.02, crickets: 0.09, room: 0.1, rain: 0.2, roof: 0.14 };
const QUIET = 0.004;      // below this a layer is off
const LINGER = 6;         // s it stays after it faded out
const GLIDE = 0.8;        // s: how fast levels follow (time constant)
const MAX_SHOTS = 10;

type Running = { gain: GainNode; pan: StereoPannerNode; stop: () => void; level: number; offAt: number };
type Mover = { gain: GainNode; pan: StereoPannerNode; filter: BiquadFilterNode; sources: AudioScheduledSourceNode[]; stamp: number };
/** Something that moves and sounds all the while: a car, a bus, a train. */
export type MoverKind = 'car' | 'bus' | 'train' | 'squeal' | 'v8' | 'whine' | 'putter' | 'mower' | 'wash' | 'burner';
/** A puff of noise: at `t` s, `d` long, through a filter at `f` Hz. */
export type Grain = { t: number; d: number; f: number; q: number; g: number; low?: boolean };
type Noise = { pink: AudioBuffer; brown: AudioBuffer; slow: AudioBuffer; cricket: AudioBuffer; drops: AudioBuffer };

/** Blend a buffer's end into its start, so the loop has no click. */
function seamless(d: Float32Array, fade: number): Float32Array {
    const n = d.length - fade, out = d.slice(0, n);
    for (let i = 0; i < fade; i++) { const u = i / fade; out[i] = d[i]! * Math.sqrt(u) + d[n + i]! * Math.sqrt(1 - u); }
    return out;
}

/** The noises, made a part at a time (`next()` makes one, about a ninth of the whole): all at once
 *  they held a phone's frame up for 56 ms. Done when it returns them. */
export function* noiseParts(ac: Pick<AudioContext, 'createBuffer'>): Generator<void, Noise> {
    const buffer = (channels: Float32Array[], rate: number) => {
        const b = ac.createBuffer(channels.length, channels[0]!.length, rate);
        channels.forEach((c, i) => b.getChannelData(i).set(c));
        return b;
    };
    const R = 24000, n = R * 5, fade = R / 4;
    const pink = () => {
        const d = new Float32Array(n + fade);
        let a = 0, b = 0, c = 0;
        for (let i = 0; i < d.length; i++) {
            const w = Math.random() * 2 - 1;
            a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913;
            d[i] = (a + b + c + w * 0.1848) * 0.2;
        }
        return seamless(d, fade);
    };
    const brown = () => {
        const d = new Float32Array(n + fade);
        let last = 0;
        for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
        return seamless(d, fade);
    };
    const pinks: Float32Array[] = [], browns: Float32Array[] = [];
    for (let c = 0; c < 2; c++) { pinks.push(pink()); yield; }
    for (let c = 0; c < 2; c++) { browns.push(brown()); yield; }
    // slow noise 0..1: 16 random heights, a smooth curve through them; played at a tenth of its speed
    const S = 8000, m = S * 4, pts = Array.from({ length: 16 }, () => Math.random()), slow = new Float32Array(m);
    for (let i = 0; i < m; i++) {
        const x = (i / m) * 16, k = Math.floor(x), u = x - k, e = u * u * (3 - 2 * u);
        slow[i] = pts[k]! * (1 - e) + pts[(k + 1) % 16]! * e;
    }
    // a bush cricket: short ringing chirps at about 5 kHz, a few near and far (a part each)
    const C = 24000, cl = C * 3, cricket = [new Float32Array(cl), new Float32Array(cl)];
    for (const [f, rate, g, left] of [[4900, 3, 0.6, 0.8], [5300, 4, 0.3, 0.2], [4500, 2 + 1 / 3, 0.4, 0.45]] as const) {
        for (let i = 0; i < cl; i++) {
            const t = ((i / C) * rate) % 1, on = t < 0.3 ? Math.sin((t / 0.3) * Math.PI) ** 2 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 55 * (i / C))) : 0;
            const v = on * g * Math.sin(2 * Math.PI * f * (i / C));
            cricket[0]![i] = cricket[0]![i]! + v * left; cricket[1]![i] = cricket[1]![i]! + v * (1 - left);
        }
        yield;
    }
    // raindrops: short ticks at random, some harder than others, in both ears
    const drops: Float32Array[] = [];
    for (let c = 0; c < 2; c++) {
        const d = new Float32Array(R * 4);
        for (let k = 0; k < 900; k++) {
            const i0 = Math.floor(Math.random() * (d.length - 300)), g = Math.random() ** 3, len = 30 + Math.random() * 200;
            for (let i = 0; i < len; i++) d[i0 + i] = d[i0 + i]! + g * (Math.random() * 2 - 1) * Math.exp(-5 * i / len);
        }
        drops.push(d);
        yield;
    }
    return { drops: buffer(drops, R), pink: buffer(pinks, R), brown: buffer(browns, R), slow: buffer([slow], S), cricket: buffer(cricket, C) };
}

export class AmbienceEngine {
    private bus: Bus;
    private ac: AudioContext;
    private noise: Noise | null = null;
    private running = new Map<Layer, Running>();
    private movers = new Map<string, Mover>();
    private stamp = 0;
    private clips = new Map<string, Promise<AudioBuffer | null>>();
    private shotsOn = 0;
    private lastMaster = 0;
    private lastMuffle = -1;
    readonly levels = silence();
    /** one-shots played so far */
    shots = 0;

    private parts: Generator<void, Noise>;

    constructor(bus = ambienceBus()) { this.bus = bus; this.ac = bus.ac; this.parts = noiseParts(this.ac); }

    /** Make the next part of the noises (call once a frame); nothing is heard until they are all made. */
    prepare(): boolean {
        if (this.noise) return true;
        const r = this.parts.next();
        if (r.done) this.noise = r.value;
        return !!this.noise;
    }

    get alive() { return this.ac.state === 'running'; }
    /** The master gain as it is now, and what it is on its way to. */
    get volume() { return this.bus.master.gain.value; }
    get target() { return this.lastMaster; }
    get layers() { return [...this.running.keys()]; }

    /** Glide to the master gain `g` (0: silent). */
    setMaster(g: number, glide = 0.25) {
        if (Math.abs(g - this.lastMaster) < 0.002 && (g > 0 || this.lastMaster === 0)) return;
        this.lastMaster = g;
        this.bus.master.gain.setTargetAtTime(g, this.ac.currentTime, glide);
    }

    /** What is outside sounds dull indoors, and in snow. */
    private muffle(f: number) {
        if (Math.abs(f - this.lastMuffle) < 50) return;
        this.lastMuffle = f;
        this.bus.outdoors.frequency.setTargetAtTime(f, this.ac.currentTime, 0.2);
    }

    /** Glide to these levels; `waterPan` places the lake, `hush` is the stillness of snow (0..1).
     *  All to zero when `off`. */
    set(l: Levels, waterPan: number, hush: number, off: boolean) {
        if (!this.alive) return;
        const t = this.ac.currentTime;
        this.muffle(immersion.depth > 0 ? 420 : brightness(l.room, hush));
        for (const k of LAYERS) {
            const v = off ? 0 : l[k];
            this.levels[k] = v;
            let r = this.running.get(k);
            if (!r) {
                if (v < QUIET || !this.noise) continue;
                r = this.start(k);
                this.running.set(k, r);
            }
            if (Math.abs(v - r.level) > QUIET || (v < QUIET && r.level > 0)) {
                r.level = v < QUIET ? 0 : v;
                r.gain.gain.setTargetAtTime(r.level * GAIN[k], t, GLIDE);
                r.offAt = r.level ? Infinity : t + LINGER;
            }
            if (k === 'water' && Math.abs(waterPan - r.pan.pan.value) > 0.05) r.pan.pan.setTargetAtTime(waterPan, t, 0.2);
            if (t > r.offAt) { r.stop(); this.running.delete(k); }
        }
    }

    private start(k: Layer): Running {
        const ac = this.ac, N = this.noise!;
        const gain = ac.createGain(), pan = ac.createStereoPanner();
        gain.gain.value = 0;
        gain.connect(pan).connect(k === 'room' || k === 'roof' ? this.bus.master : this.bus.outdoors);
        const sources: AudioScheduledSourceNode[] = [];
        const loop = (b: AudioBuffer, rate = 1) => {
            const s = ac.createBufferSource();
            s.buffer = b; s.loop = true; s.playbackRate.value = rate;
            s.start(0, Math.random() * b.duration);
            sources.push(s);
            return s;
        };
        const filter = (type: BiquadFilterType, f: number, q = 0.7) => {
            const b = ac.createBiquadFilter();
            b.type = type; b.frequency.value = f; b.Q.value = q;
            return b;
        };
        /** A gain that wanders between `lo` and `hi` by slow noise, `rate` times its usual speed. */
        const wander = (lo: number, hi: number, rate: number) => {
            const g = ac.createGain(), depth = ac.createGain();
            g.gain.value = lo; depth.gain.value = hi - lo;
            loop(N.slow, rate).connect(depth).connect(g.gain);
            return g;
        };
        switch (k) {
            case 'air':
                loop(N.pink).connect(filter('lowpass', 700)).connect(wander(0.6, 1, 0.1)).connect(gain);
                break;
            case 'town': // far traffic: a low hum that comes and goes, a little tyre hiss over it
                loop(N.brown).connect(filter('lowpass', 180)).connect(wander(0.7, 1, 0.08)).connect(gain);
                loop(N.pink).connect(filter('bandpass', 750, 0.6)).connect(wander(0.02, 0.2, 0.1)).connect(gain);
                break;
            case 'leaves':
                loop(N.pink).connect(filter('highpass', 900)).connect(filter('lowpass', 5200)).connect(wander(0.25, 1, 0.2)).connect(gain);
                break;
            case 'wind': { // gusts: the filter opens as it rises
                const f = filter('bandpass', 260, 0.9), open = ac.createGain();
                open.gain.value = 420;
                loop(N.slow, 0.17).connect(open).connect(f.frequency);
                loop(N.pink).connect(f).connect(wander(0.3, 1, 0.17)).connect(gain);
                break;
            }
            case 'water': // small waves against the shore, two at different paces
                loop(N.pink).connect(filter('bandpass', 520, 0.8)).connect(wander(0.02, 1, 0.75)).connect(gain);
                loop(N.pink, 1.1).connect(filter('bandpass', 1500, 0.7)).connect(wander(-0.15, 0.4, 1.1)).connect(gain);
                break;
            case 'rails': // the overhead line's hum
                for (const [f, g] of [[100, 1], [200, 0.5], [300, 0.2]] as const) {
                    const o = ac.createOscillator(), og = ac.createGain();
                    o.frequency.value = f; og.gain.value = g;
                    o.connect(og).connect(gain);
                    o.start();
                    sources.push(o);
                }
                break;
            case 'crickets':
                loop(N.cricket).connect(wander(0.5, 1, 0.2)).connect(gain);
                break;
            case 'rain': // a steady hiss, and drops on the ground in front of you
                loop(N.pink).connect(filter('highpass', 1200)).connect(wander(0.45, 0.7, 0.15)).connect(gain);
                loop(N.drops).connect(filter('lowpass', 5000)).connect(gain);
                break;
            case 'roof': // the same from under it: a dull drumming
                loop(N.pink).connect(filter('lowpass', 600)).connect(wander(0.5, 0.8, 0.15)).connect(gain);
                loop(N.drops, 0.6).connect(filter('lowpass', 1400)).connect(gain);
                break;
            case 'room': // ventilation
                loop(N.brown).connect(filter('lowpass', 320)).connect(gain);
                break;
        }
        return {
            gain, pan, level: 0, offAt: Infinity,
            stop: () => { for (const s of sources) { try { s.stop(); } catch { /* not started */ } s.disconnect(); } gain.disconnect(); pan.disconnect(); },
        };
    }

    /** A bird's song, `gain` loud, at `pan`, from `d` metres away (far off, the high notes are lost). */
    song(s: Song, gain: number, pan: number, d: number, delay = 0) {
        if (!this.alive || gain < 0.003 || this.shotsOn >= MAX_SHOTS || !s.notes.length) return;
        const ac = this.ac, t0 = ac.currentTime + 0.02 + delay;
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
        o.connect(env).connect(lp).connect(out).connect(p).connect(this.bus.outdoors);
        this.shotsOn++; this.shots++;
        o.onended = () => { this.shotsOn--; p.disconnect(); };
        o.start(t0);
        o.stop(t0 + songLength(s) + 0.1);
    }

    /** One way out for a one-shot: `gain` loud, at `pan`; freed when `last` ends. */
    private way(gain: number, pan: number, indoors = false): { gain: GainNode; free: (last: AudioScheduledSourceNode) => void } {
        const g = this.ac.createGain(), p = this.ac.createStereoPanner();
        g.gain.value = gain;
        p.pan.value = pan;
        g.connect(p).connect(indoors ? this.bus.master : this.bus.outdoors);
        this.shots++;
        return { gain: g, free: (last) => { last.onended = () => p.disconnect(); } };
    }

    /** Puffs of noise: a footstep, a bus's doors. `indoors`: not muffled by the hall you are in. */
    puff(grains: Grain[], gain: number, pan: number, indoors = false) {
        if (!this.alive || !this.noise || gain < 0.003 || !grains.length) return;
        const ac = this.ac, N = this.noise, t0 = ac.currentTime + 0.02;
        const out = this.way(gain, pan, indoors);
        let last: AudioBufferSourceNode | null = null, end = -1;
        for (const n of grains) {
            const s = ac.createBufferSource(), f = ac.createBiquadFilter(), e = ac.createGain(), t = t0 + n.t;
            s.buffer = N.pink;
            f.type = n.low ? 'lowpass' : 'bandpass'; f.frequency.value = n.f; f.Q.value = n.q;
            e.gain.setValueAtTime(0, t);
            e.gain.linearRampToValueAtTime(n.g, t + Math.min(0.01, n.d * 0.2));
            e.gain.setTargetAtTime(0, t + Math.min(0.01, n.d * 0.2), n.d / 4);
            s.connect(f).connect(e).connect(out.gain);
            s.start(t, Math.random() * 4);
            s.stop(t + n.d);
            if (n.t + n.d > end) { end = n.t + n.d; last = s; }
        }
        out.free(last!);
    }

    /** A bell struck once: `f` its strike note (Hz), `d` metres off (heard that much later); `rings`: how long, of a church bell's. */
    bell(f: number, gain: number, pan: number, d: number, rings = 1) {
        if (!this.alive || gain < 0.002) return;
        const ac = this.ac, t = ac.currentTime + 0.02 + d / 340;
        const out = this.way(gain, pan), lp = ac.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 600 + 4500 * Math.exp(-d / 200);
        lp.connect(out.gain);
        // hum, prime, the minor third that makes it a bell, fifth, octave, and what rings off first
        let last: OscillatorNode | null = null;
        for (const [r, g, long] of [[0.5, 0.35, 9], [1, 0.5, 6], [1.19, 0.4, 5], [1.5, 0.22, 3.5], [2, 0.5, 3], [2.66, 0.18, 1.5], [4.1, 0.12, 0.6]] as const) {
            const ring = long * rings, o = ac.createOscillator(), e = ac.createGain();
            o.frequency.value = f * r;
            e.gain.setValueAtTime(0, t);
            e.gain.linearRampToValueAtTime(g * 0.3, t + 0.006);
            e.gain.setTargetAtTime(0, t + 0.006, ring / 4);
            o.connect(e).connect(lp);
            o.start(t);
            o.stop(t + ring);
            last ??= o; // the hum rings longest
        }
        out.free(last!);
    }

    /** Plays recorded clips one after the other, two notes first, as a loudspeaker outdoors would. Done when it has been said. */
    async say(urls: string[], gain: number, pan: number) {
        if (!this.alive) return;
        const ac = this.ac;
        const bufs = await Promise.all(urls.map((u) => {
            let b = this.clips.get(u);
            if (!b) this.clips.set(u, b = fetch(u).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((d) => ac.decodeAudioData(d)).catch(() => { this.clips.delete(u); return null; }));
            return b;
        }));
        if (!this.alive || bufs.some((b) => !b)) return;
        const out = this.way(gain, pan), hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), echo = ac.createDelay(0.5), eg = ac.createGain();
        hp.type = 'highpass'; hp.frequency.value = 350;
        lp.type = 'lowpass'; lp.frequency.value = 4200;
        hp.connect(lp).connect(out.gain);
        // the next loudspeaker down the platform
        echo.delayTime.value = 0.11; eg.gain.value = 0.25;
        lp.connect(echo).connect(eg).connect(out.gain);
        let t = ac.currentTime + 0.1, last: AudioScheduledSourceNode | null = null;
        for (const f of [659, 523]) {
            const o = ac.createOscillator(), e = ac.createGain();
            o.type = 'triangle'; o.frequency.value = f;
            e.gain.setValueAtTime(0, t);
            e.gain.linearRampToValueAtTime(0.35, t + 0.02);
            e.gain.setTargetAtTime(0, t + 0.1, 0.25);
            o.connect(e).connect(hp);
            o.start(t); o.stop(t + 1.4);
            t += 0.6;
        }
        t += 0.7;
        for (const b of bufs) {
            const s = ac.createBufferSource();
            s.buffer = b;
            s.connect(hp);
            s.start(t);
            t += b!.duration + 0.06;
            last = s;
        }
        if (last) out.free(last);
        await new Promise((r) => setTimeout(r, (t - ac.currentTime) * 1000));
    }

    /** Where a moving thing's sound is now: call every update, then `sweep` drops the ones not heard of. */
    move(key: string, kind: MoverKind, gain: number, pan: number, bright: number) {
        if (!this.alive || gain < 0.003) return;
        const ac = this.ac, t = ac.currentTime;
        let m = this.movers.get(key);
        if (!m) {
            const N = this.noise;
            if (!N) return;
            const filter = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner(), sources: AudioScheduledSourceNode[] = [];
            g.gain.value = 0; p.pan.value = pan;
            filter.type = kind === 'squeal' ? 'bandpass' : 'lowpass';
            filter.frequency.value = bright; filter.Q.value = kind === 'squeal' ? 25 : 0.5;
            if (kind === 'burner') {
                // a flame flutters: its roar shakes by slow noise, played fast
                const shake = ac.createGain(), depth = ac.createGain(), slow = ac.createBufferSource();
                shake.gain.value = 0.6; depth.gain.value = 0.7;
                slow.buffer = N.slow; slow.loop = true; slow.playbackRate.value = 3.5;
                slow.connect(depth).connect(shake.gain);
                slow.start(0, Math.random() * 4);
                sources.push(slow);
                filter.connect(shake).connect(g);
            } else filter.connect(g);
            g.connect(p).connect(this.bus.outdoors);
            const noise = (b: AudioBuffer, level: number) => {
                const s = ac.createBufferSource(), l = ac.createGain();
                s.buffer = b; s.loop = true; l.gain.value = level;
                s.connect(l).connect(filter);
                s.start(0, Math.random() * 4);
                sources.push(s);
            };
            const engine = (f: number, level: number) => {
                const o = ac.createOscillator(), l = ac.createGain();
                o.type = 'sawtooth'; o.frequency.value = f; l.gain.value = level;
                o.connect(l).connect(filter);
                o.start();
                sources.push(o);
            };
            if (kind === 'car') { noise(N.pink, 0.6); noise(N.brown, 0.5); }
            else if (kind === 'bus') { noise(N.brown, 0.7); engine(38, 0.14); engine(57.5, 0.08); }
            // the rare cars (traffic/rare.ts)
            else if (kind === 'v8') { noise(N.brown, 0.5); engine(21.5, 0.3); engine(43, 0.34); engine(64.7, 0.16); }
            else if (kind === 'wash') { noise(N.pink, 0.85); noise(N.brown, 0.17); }
            else if (kind === 'burner') { noise(N.brown, 1); noise(N.pink, 0.7); }
            else if (kind === 'putter') { noise(N.brown, 0.35); engine(31, 0.3); engine(62.4, 0.24); }
            // one cylinder at a good pace, and the blade under its hood
            else if (kind === 'mower') { noise(N.brown, 0.4); noise(N.pink, 0.3); engine(47, 0.26); engine(94.6, 0.2); engine(141, 0.08); }
            else if (kind === 'whine') { noise(N.pink, 0.3); engine(180, 0.1); engine(271, 0.06); }
            else if (kind === 'train') { noise(N.brown, 0.8); noise(N.pink, 0.45); }
            else noise(N.pink, 2);
            this.movers.set(key, m = { gain: g, pan: p, filter, sources, stamp: 0 });
        }
        m.stamp = this.stamp;
        m.gain.gain.setTargetAtTime(gain, t, 0.12);
        m.pan.pan.setTargetAtTime(pan, t, 0.1);
        m.filter.frequency.setTargetAtTime(bright, t, 0.15);
        // their engines turn faster with the speed, as `bright` does
        if (kind === 'v8' || kind === 'putter' || kind === 'whine') for (const s of m.sources) if (s instanceof OscillatorNode) s.detune.setTargetAtTime(kind === 'whine' ? bright : bright * 2, t, 0.2);
    }

    /** Fade out the moving things `move` was not called for since the last sweep. */
    sweep() {
        const t = this.ac.currentTime;
        for (const [k, m] of this.movers) {
            if (m.stamp === this.stamp) continue;
            m.gain.gain.setTargetAtTime(0, t, 0.15);
            for (const s of m.sources) s.stop(t + 1);
            m.sources[0]!.onended = () => m.pan.disconnect();
            this.movers.delete(k);
        }
        this.stamp++;
    }

    /** How many moving things sound now. */
    get moving() { return this.movers.size; }

    dispose() {
        this.sweep(); this.sweep();
        this.setMaster(0, 0.05);
        for (const r of this.running.values()) r.stop();
        this.running.clear();
    }
}
