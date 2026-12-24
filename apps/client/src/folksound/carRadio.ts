// A car going by with its radio on: the nearest such car (rules.ts `carRadio`: about one in five)
// plays its station, through a car's small speakers behind glass, from where the car is. The same
// schedule as the radio itself (radio/store.ts), so a car on your station is in step with yours.
import { townStations, type RadioPlay } from '@elmhood/protocol';
import { loadManifest, playsAround, radio } from '../radio/store.ts';
import { serverNow } from '../trains/timetable.ts';
import type { FolkOut } from './out.ts';

export type RadioCar = { id: number; station: number; gain: number; pan: number; d: number };
type Playing = { key: string; stop: () => void };

export class CarRadio {
    private out: FolkOut;
    private chain: { input: AudioNode; gain: GainNode; pan: StereoPannerNode; low: BiquadFilterNode } | null = null;
    private car = -1;
    private playing: Playing | null = null;
    private asked = false;

    constructor(out: FolkOut) { this.out = out; }

    /** How many stations a car can be tuned to (0 until the radio's manifest is in). */
    stations(): number {
        if (!radio.manifest && !this.asked) { this.asked = true; void loadManifest(); }
        return radio.manifest ? townStations(radio.manifest.stations).length : 0;
    }

    update(car: RadioCar | null, now: number) {
        if (!car || car.gain < 0.004) { this.stop(); return; }
        const st = radio.manifest && townStations(radio.manifest.stations)[car.station];
        if (!st) { this.stop(); return; }
        const ac = this.out.ac, t = ac.currentTime;
        if (car.id !== this.car) {
            this.stop();
            this.car = car.id;
            const high = ac.createBiquadFilter(), low = ac.createBiquadFilter(), gain = ac.createGain(), pan = ac.createStereoPanner();
            high.type = 'highpass'; high.frequency.value = 220;
            low.type = 'lowpass'; low.frequency.value = 2600;
            gain.gain.value = 0;
            high.connect(low).connect(gain).connect(pan).connect(this.out.bus.outdoors);
            this.chain = { input: high, gain, pan, low };
        }
        const c = this.chain!;
        c.gain.gain.setTargetAtTime(car.gain, t, 0.25);
        c.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, car.pan)), t, 0.1);
        c.low.frequency.setTargetAtTime(1200 + 1800 * Math.exp(-car.d / 15), t, 0.3);
        const p = playsAround(st, now).find((x) => x.at <= now && now < x.at + x.dur * 1000 - 300);
        const key = p ? `${car.station}|${p.at}|${p.src}` : '';
        if (key === this.playing?.key) return;
        this.playing?.stop();
        this.playing = p ? this.start(p, key) : null;
    }

    private start(p: RadioPlay, key: string): Playing {
        const input = this.chain!.input, ac = this.out.ac;
        if (p.kind === 'song') {
            const el = new Audio();
            el.preload = 'auto';
            el.src = p.src;
            const node = ac.createMediaElementSource(el);
            node.connect(input);
            el.addEventListener('loadedmetadata', () => { el.currentTime = Math.max(0, (serverNow() - p.at) / 1000); void el.play().catch(() => {}); }, { once: true });
            return { key, stop: () => { el.pause(); el.removeAttribute('src'); el.load(); node.disconnect(); } };
        }
        let src: AudioBufferSourceNode | null = null, stopped = false;
        void this.out.buffer(p.src).then((b) => {
            if (!b || stopped) return;
            const offset = (serverNow() - p.at) / 1000;
            if (offset > b.duration - 0.2) return;
            src = ac.createBufferSource();
            src.buffer = b;
            src.connect(input);
            src.start(ac.currentTime + 0.02, offset);
        });
        return { key, stop: () => { stopped = true; try { src?.stop(); } catch { /* not started */ } src?.disconnect(); } };
    }

    stop() {
        this.playing?.stop();
        this.playing = null;
        if (this.chain) {
            const c = this.chain, t = this.out.ac.currentTime;
            c.gain.gain.setTargetAtTime(0, t, 0.2);
            setTimeout(() => c.pan.disconnect(), 1500);
        }
        this.chain = null;
        this.car = -1;
    }

    dispose() { this.stop(); }
}
