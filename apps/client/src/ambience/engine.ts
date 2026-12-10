// The sound itself: the looped layers (mix.ts says how loud each is) and the one-shots, made with
// Web Audio from noise and oscillators, no sound files. A layer's nodes exist only while it can be
// heard, and everything that moves by itself (gusts, lapping water) is driven by slow noise on the
// audio thread, so nothing runs per frame.
import { ambienceBus, type Bus } from './bus.ts';
import { LAYERS, silence, type Layer, type Levels } from './mix.ts';
import { songLength, type Song } from './songs.ts';

/** Each layer's gain at level 1: the whole soundscape stays well under voices and the radio. */
const GAIN: Record<Layer, number> = { air: 0.05, town: 0.16, leaves: 0.14, wind: 0.22, water: 0.2, rails: 0.02, crickets: 0.09, room: 0.1 };
const QUIET = 0.004;      // below this a layer is off
const LINGER = 6;         // s it stays after it faded out
const GLIDE = 0.8;        // s: how fast levels follow (time constant)
const MAX_SHOTS = 10;

type Running = { gain: GainNode; pan: StereoPannerNode; stop: () => void; level: number; offAt: number };
type Noise = { pink: AudioBuffer; brown: AudioBuffer; slow: AudioBuffer; cricket: AudioBuffer };

/** Blend a buffer's end into its start, so the loop has no click. */
function seamless(d: Float32Array, fade: number): Float32Array {
    const n = d.length - fade, out = d.slice(0, n);
    for (let i = 0; i < fade; i++) { const u = i / fade; out[i] = d[i]! * Math.sqrt(u) + d[n + i]! * Math.sqrt(1 - u); }
    return out;
}

function makeNoise(ac: AudioContext): Noise {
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
    // slow noise 0..1: 16 random heights, a smooth curve through them; played at a tenth of its speed
    const S = 8000, m = S * 4, pts = Array.from({ length: 16 }, () => Math.random()), slow = new Float32Array(m);
    for (let i = 0; i < m; i++) {
        const x = (i / m) * 16, k = Math.floor(x), u = x - k, e = u * u * (3 - 2 * u);
        slow[i] = pts[k]! * (1 - e) + pts[(k + 1) % 16]! * e;
    }
    // a bush cricket: short ringing chirps at about 5 kHz, a few near and far
    const C = 24000, cl = C * 3, cricket = [new Float32Array(cl), new Float32Array(cl)];
    for (const [f, rate, g, left] of [[4900, 3, 0.6, 0.8], [5300, 4, 0.3, 0.2], [4500, 2 + 1 / 3, 0.4, 0.45]] as const) {
        for (let i = 0; i < cl; i++) {
            const t = ((i / C) * rate) % 1, on = t < 0.3 ? Math.sin((t / 0.3) * Math.PI) ** 2 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 55 * (i / C))) : 0;
            const v = on * g * Math.sin(2 * Math.PI * f * (i / C));
            cricket[0]![i] = cricket[0]![i]! + v * left; cricket[1]![i] = cricket[1]![i]! + v * (1 - left);
        }
    }
    return { pink: buffer([pink(), pink()], R), brown: buffer([brown(), brown()], R), slow: buffer([slow], S), cricket: buffer(cricket, C) };
}

export class AmbienceEngine {
    private bus: Bus;
    private ac: AudioContext;
    private noise: Noise | null = null;
    private running = new Map<Layer, Running>();
    private shotsOn = 0;
    private lastMaster = 0;
    private lastMuffle = -1;
    readonly levels = silence();
    /** one-shots played so far */
    shots = 0;

    constructor(bus = ambienceBus()) { this.bus = bus; this.ac = bus.ac; }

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

    /** Indoors, what is outside sounds dull. */
    private muffle(hall: number) {
        if (hall === this.lastMuffle) return;
        this.lastMuffle = hall;
        this.bus.outdoors.frequency.setTargetAtTime(hall ? 700 : 20000, this.ac.currentTime, hall ? 0.15 : 0.3);
    }

    /** Glide to these levels; `waterPan` places the lake. All to zero when `off`. */
    set(l: Levels, waterPan: number, off: boolean) {
        if (!this.alive) return;
        const t = this.ac.currentTime;
        this.muffle(l.room);
        for (const k of LAYERS) {
            const v = off ? 0 : l[k];
            this.levels[k] = v;
            let r = this.running.get(k);
            if (!r) {
                if (v < QUIET) continue;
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
        const ac = this.ac, N = this.noise ??= makeNoise(ac);
        const gain = ac.createGain(), pan = ac.createStereoPanner();
        gain.gain.value = 0;
        gain.connect(pan).connect(k === 'room' ? this.bus.master : this.bus.outdoors);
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

    dispose() {
        this.setMaster(0, 0.05);
        for (const r of this.running.values()) r.stop();
        this.running.clear();
    }
}
