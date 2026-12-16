// The buses' sounds, all made here (Web Audio, no recordings): outside, each bus near you is heard
// by itself (its engine through the gears, rising as it pulls away; the brakes squealing as it
// stops, the air let out, the body kneeling to the kerb and rising again; the doors' hiss, chime
// and knock; the indicator ticking as it pulls out); inside the one you ride you hear the engine
// at the back, the road and the rattles, the stop button's ding, the door beeps and the voice
// saying the next stop (the browser's own Swedish voice: speechSynthesis), while the town outside
// is muffled (Ambience.tsx). When which sound comes is soundRules.ts's (pure, tested).
//
// Everything goes through the soundscape's bus (ambience/bus.ts): the menu's "Omgivning" volume,
// the ducking under voices and the radio hold for it. Outside it goes to `outdoors`, inside to
// `master`. Run ten times a second by ambience/townSounds.ts.
import { wrapAngle } from '@elmhood/protocol';
import { ambienceBus } from '../ambience/bus.ts';
import type { AmbienceEngine, Grain } from '../ambience/engine.ts';
import { carry, panOf } from '../ambience/mix.ts';
import { light } from '../sky/materials.ts';
import { me } from '../state.ts';
import { eye, rideView } from '../rideview/state.ts';
import { liveBuses, type BusView } from './Buses.tsx';
import { ride } from './riding.ts';
import { announcement, blinkSide, blinking, busEvents, revs, type BusEvent, type BusState } from './soundRules.ts';

/** A bus is heard within this (m). */
const EAR = 60;
/** Its indicator, within this (m). */
const BLINK_EAR = 22;
/** The indicator's rate (ticks per second: a tick and a tock each period). */
const BLINK_HZ = 1.4;

type Track = { st: BusState; seen: number; sinceLeft: number; blink: number; stopping: boolean; say: number; next: string; rattle: number };

/** A tone, or several one after the other: (Hz, start s, length s, gain), with its own envelope. */
type Note = { f: number; t: number; d: number; g: number; type?: OscillatorType; to?: number; wobble?: number };

export class BusSounds {
    private tracks = new Map<string, Track>();
    private tick_ = 0;
    private cab: Cab | null = null;
    private x = 0; private z = 0; private fx = 0; private fz = -1;
    /** what was played lately, for the probe: an event's name, 'ding', 'say:<text>' */
    readonly heard: string[] = [];
    private hear(what: string) { this.heard.push(what); if (this.heard.length > 40) this.heard.shift(); }
    /** For the probe and the browser check: the cab's sound runs, what was played lately, whether sound runs at all. */
    probe() { return { cab: !!this.cab, heard: [...this.heard], running: ambienceBus().ac.state === 'running' }; }

    /** `dt` s since the last tick, `now` ms; the listener looks along (fx, fz). */
    tick(engine: AmbienceEngine, dt: number, now: number, fx: number, fz: number) {
        this.tick_++;
        const ear = rideView.on ? eye : me.position;   // (seen from outside, heard from there too)
        this.x = ear.x; this.z = ear.z; this.fx = fx; this.fz = fz;
        const night = 1 - 0.35 * Math.min(1, light.night * 1.5);
        let riding: BusView | null = null;
        for (const [key, v] of liveBuses) {
            const f = v.frame, inside = ride.key === key && !rideView.on;
            const d = Math.hypot(f.x - this.x, f.z - this.z);
            if (d > EAR && !inside) continue;
            if (inside) riding = v;
            const st: BusState = { v: f.v, standing: f.standing, open: v.open, yaw: f.yaw, t: now / 1000 };
            let tr = this.tracks.get(key);
            if (!tr) this.tracks.set(key, tr = { st, seen: 0, sinceLeft: 99, blink: 0, stopping: v.stopping, say: -1, next: v.next, rattle: 0 });
            const dtt = Math.max(1e-3, st.t - tr.st.t);
            const dy = wrapAngle(st.yaw - tr.st.yaw);
            const yawRate = dy / dtt, accel = (st.v - tr.st.v) / dtt;
            tr.sinceLeft += dt;
            const pan = inside ? 0 : this.pan(f.x, f.z), near = inside ? 1 : carry(d, EAR) * night;
            for (const e of busEvents(tr.st, st)) this.event(engine, e, near, pan, inside, tr, v);
            // the engine
            const r = revs(st.v, accel);
            if (inside) (this.cab ??= new Cab()).set(r.rpm, r.load, st.v, st.standing);
            else engine.move(`bus${key}`, 'bus', near * (0.28 + 0.32 * r.load) * (0.7 + 0.3 * (r.rpm - 650) / 1250), pan, 220 + r.rpm * 0.35 + st.v * 25);
            // the indicator
            if (blinking(tr.sinceLeft, st.v, yawRate) && (inside || d < BLINK_EAR)) {
                const was = Math.floor(tr.blink * BLINK_HZ * 2);
                tr.blink += dt;
                const k = Math.floor(tr.blink * BLINK_HZ * 2);
                if (k !== was) {
                    const side = blinkSide(tr.sinceLeft, yawRate);
                    engine.puff([{ t: 0, d: 0.025, f: k % 2 ? 1700 : 2600, q: 4, g: 1.6 }], (inside ? 0.12 : 0.05 * carry(d, BLINK_EAR)), inside ? side * 0.6 : pan, inside);
                }
            } else tr.blink = 0;
            if (inside) {
                // somebody pressed stop: the ding (the display says STANNAR)
                if (v.stopping && !tr.stopping && engine.alive) {
                    this.hear('ding');
                    this.notes([{ f: 1568, t: 0, d: 0.9, g: 0.35 }, { f: 2349, t: 0, d: 0.6, g: 0.15 }], 0.25, 0, true);
                }
                // the next stop, said a few seconds after leaving
                if (tr.say >= 0) {
                    tr.say -= dt;
                    if (tr.say < 0) this.announce(announcement(v.next), engine);
                }
                // rattles and knocks, more the faster it goes
                tr.rattle -= dt * (0.3 + st.v * 0.25);
                if (tr.rattle < 0 && st.v > 1) {
                    tr.rattle = 0.4 + Math.random() * 1.6;
                    const grains: Grain[] = Math.random() < 0.5
                        ? [{ t: 0, d: 0.04, f: 1100 + Math.random() * 1500, q: 6, g: 1 }, { t: 0.05 + Math.random() * 0.05, d: 0.03, f: 900 + Math.random() * 800, q: 6, g: 0.7 }]
                        : [{ t: 0, d: 0.12, f: 140, q: 0.8, g: 1.2, low: true }];
                    engine.puff(grains, 0.05 + 0.04 * Math.min(1, st.v / 12), Math.random() * 1.2 - 0.6, true);
                }
            }
            tr.stopping = v.stopping;
            tr.next = v.next;
            tr.st = st;
            tr.seen = this.tick_;
        }
        for (const [k, tr] of this.tracks) if (tr.seen !== this.tick_) this.tracks.delete(k);
        if (!riding && this.cab) { this.cab.stop(); this.cab = null; }
    }

    private pan(x: number, z: number) { return panOf(x - this.x, z - this.z, this.fx, this.fz); }

    private event(engine: AmbienceEngine, e: BusEvent, near: number, pan: number, inside: boolean, tr: Track, v: BusView) {
        const g = inside ? 0.32 : 0.3 * near;
        if (g < 0.003 || !engine.alive) return;
        this.hear(inside ? `${e} (inside)` : e);
        switch (e) {
            case 'squeal':
                this.notes([{ f: 2650, to: 2450, t: 0, d: 1.0, g: 0.18, wobble: 35 }, { f: 3920, to: 3700, t: 0.05, d: 0.7, g: 0.06, wobble: 50 }], g * (inside ? 0.5 : 1), pan, inside);
                break;
            case 'air':
                engine.puff([{ t: 0.1, d: 0.55, f: 4800, q: 0.5, g: 1 }, { t: 0.12, d: 0.4, f: 2200, q: 0.7, g: 0.5 }], g * 0.9, pan, inside);
                break;
            case 'kneel':
                engine.puff(hiss(0.6, 1.6, 3200, 1500), g * 0.55, pan, inside);
                break;
            case 'open':
                engine.puff([{ t: 0, d: 0.5, f: 5200, q: 0.6, g: 0.8 }, { t: 0.25, d: 0.7, f: 900, q: 0.8, g: 0.5 }, { t: 0.95, d: 0.08, f: 220, q: 0.7, g: 1.4, low: true }], g, pan, inside);
                break;
            case 'chime':
                this.notes([{ f: 784, t: 0, d: 0.45, g: 0.3, type: 'triangle' }, { f: 622, t: 0.32, d: 0.6, g: 0.3, type: 'triangle' }], g * (inside ? 0.7 : 0.5), pan, inside);
                break;
            case 'close':
                if (inside) this.notes([0, 0.3, 0.6].map((t) => ({ f: 2000, t: 0.5 + t, d: 0.13, g: 0.12, type: 'square' as OscillatorType })), g * 0.6, pan, true);
                engine.puff([{ t: 0.4, d: 0.6, f: 4600, q: 0.6, g: 0.7 }, { t: 1.55, d: 0.09, f: 200, q: 0.7, g: 1.5, low: true }], g, pan, inside);
                break;
            case 'rise':
                engine.puff(hiss(1.0, 1.3, 1400, 2900), g * 0.45, pan, inside);
                break;
            case 'leave':
                tr.sinceLeft = 0;
                if (inside) tr.say = 3;
                void v;
                break;
        }
    }

    /** Tones, through the soundscape's bus. */
    private notes(list: Note[], gain: number, pan: number, inside: boolean) {
        const b = ambienceBus(), ac = b.ac;
        if (ac.state !== 'running' || gain < 0.003) return;
        const t0 = ac.currentTime + 0.02, out = ac.createGain(), p = ac.createStereoPanner();
        out.gain.value = gain; p.pan.value = pan;
        out.connect(p).connect(inside ? b.master : b.outdoors);
        let end = 0;
        for (const n of list) {
            const o = ac.createOscillator(), e = ac.createGain(), t = t0 + n.t;
            o.type = n.type ?? 'sine';
            o.frequency.setValueAtTime(n.f, t);
            if (n.to) o.frequency.linearRampToValueAtTime(n.to, t + n.d);
            if (n.wobble) {
                const lfo = ac.createOscillator(), lg = ac.createGain();
                lfo.frequency.value = 7; lg.gain.value = n.wobble;
                lfo.connect(lg).connect(o.frequency);
                lfo.start(t); lfo.stop(t + n.d + 0.1);
            }
            e.gain.setValueAtTime(0, t);
            e.gain.linearRampToValueAtTime(n.g, t + Math.min(0.02, n.d * 0.2));
            e.gain.setTargetAtTime(0, t + Math.min(0.02, n.d * 0.2), n.d / 3);
            o.connect(e).connect(out);
            o.start(t); o.stop(t + n.d * 1.6);
            end = Math.max(end, n.t + n.d * 1.6);
        }
        setTimeout(() => p.disconnect(), (end + 0.5) * 1000);
    }

    /** The announcement: three notes, then the voice (the browser's Swedish one, if it has one). */
    private announce(text: string, engine: AmbienceEngine) {
        if (!text || !engine.alive) return;
        this.hear(`say:${text}`);
        this.notes([{ f: 784, t: 0, d: 0.35, g: 0.25 }, { f: 659, t: 0.28, d: 0.35, g: 0.25 }, { f: 523, t: 0.56, d: 0.6, g: 0.25 }], 0.3, 0, true);
        const vol = Math.min(1, engine.volume * 1.4);
        if (vol < 0.02 || typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
        setTimeout(() => {
            try {
                const u = new SpeechSynthesisUtterance(text);
                u.lang = 'sv-SE'; u.rate = 0.95; u.volume = vol;
                const sv = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith('sv'));
                if (sv) u.voice = sv;
                speechSynthesis.speak(u);
            } catch { /* no voice: the notes said it */ }
        }, 1200);
    }

    dispose() { this.cab?.stop(); this.cab = null; this.tracks.clear(); }
}

/** A hiss that slides from f0 to f1 Hz over `d` s, starting at `t`. */
function hiss(t: number, d: number, f0: number, f1: number): Grain[] {
    const n = 6;
    return Array.from({ length: n }, (_, i) => ({ t: t + (d * i) / n, d: (d / n) * 1.8, f: f0 + ((f1 - f0) * i) / (n - 1), q: 0.9, g: 0.9 - 0.1 * Math.abs(i - n / 2) }));
}

/** Inside the bus one rides: the engine at the back, the road under the floor, the hum of it all. */
class Cab {
    private ac = ambienceBus().ac;
    private out = this.ac.createGain();
    private lp = this.ac.createBiquadFilter();
    private eng = this.ac.createGain();
    private road = this.ac.createGain();
    private rumble = this.ac.createGain();
    private oscs: OscillatorNode[] = [];
    private srcs: AudioBufferSourceNode[] = [];

    constructor() {
        const ac = this.ac, t = ac.currentTime;
        this.out.gain.value = 0;
        this.out.gain.setTargetAtTime(1, t, 0.4);
        this.out.connect(ambienceBus().master);
        this.lp.type = 'lowpass'; this.lp.frequency.value = 300; this.lp.Q.value = 0.9;
        this.lp.connect(this.eng).connect(this.out);
        this.eng.gain.value = 0.1;
        for (const [k, level] of [[1, 0.16], [2.02, 0.08], [0.5, 0.12]] as const) {
            const o = ac.createOscillator(), g = ac.createGain();
            o.type = 'sawtooth'; o.frequency.value = 32 * k; g.gain.value = level;
            o.connect(g).connect(this.lp);
            o.start();
            this.oscs.push(o);
        }
        // the road: rushing noise under the floor and a low rumble
        const noise = (brown: boolean) => {
            const n = ac.sampleRate * 3, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
            let last = 0;
            for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = brown ? (last + 0.02 * w) / 1.02 : w; d[i] = brown ? last * 3.5 : w * 0.5; }
            const s = ac.createBufferSource();
            s.buffer = b; s.loop = true; s.start(0, Math.random() * 3);
            this.srcs.push(s);
            return s;
        };
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 0.7;
        noise(false).connect(bp).connect(this.road).connect(this.out);
        const low = ac.createBiquadFilter();
        low.type = 'lowpass'; low.frequency.value = 110;
        noise(true).connect(low).connect(this.rumble).connect(this.out);
        this.road.gain.value = 0; this.rumble.gain.value = 0.05;
    }

    /** Revs, load 0..1, speed (m/s), standing at a stop. */
    set(rpm: number, load: number, v: number, standing: boolean) {
        const t = this.ac.currentTime, f = rpm / 20;   // a six-cylinder's firing note
        this.oscs.forEach((o, i) => o.frequency.setTargetAtTime(f * [1, 2.02, 0.5][i]!, t, 0.25));
        this.lp.frequency.setTargetAtTime(160 + 700 * load + rpm * 0.12, t, 0.3);
        this.eng.gain.setTargetAtTime((standing ? 0.07 : 0.09) + 0.13 * load, t, 0.3);
        const s = Math.min(1, v / 20);
        this.road.gain.setTargetAtTime(0.28 * s ** 1.2, t, 0.4);
        this.rumble.gain.setTargetAtTime(0.05 + 0.25 * s, t, 0.4);
    }

    stop() {
        const t = this.ac.currentTime;
        this.out.gain.setTargetAtTime(0, t, 0.2);
        for (const o of this.oscs) o.stop(t + 1);
        for (const s of this.srcs) s.stop(t + 1);
        setTimeout(() => this.out.disconnect(), 1500);
    }
}

/** The sounds of the buses (one for the soundscape). */
export const busSounds = new BusSounds();
