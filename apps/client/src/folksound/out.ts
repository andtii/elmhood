// The folk sounds' way out: clips (a voice, a bark, a bell) and loops that follow somebody (a
// suitcase, a jogger's breath, a café, a crowd), all on the soundscape's bus (ambience/bus.ts), so
// the menu's "Omgivning" sets their volume and they duck under voices and the radio. Each clip is
// fetched and decoded the first time it is heard and kept a while.
import { ambienceBus, type Bus } from '../ambience/bus.ts';

/** Decoded clips kept. */
const KEEP = 160;
/** Clips playing at once, at most. */
const MAX_ON = 8;

type Loop = { gain: GainNode; pan: StereoPannerNode; filter: BiquadFilterNode; src: AudioBufferSourceNode | null; url: string; stamp: number };

export class FolkOut {
    readonly bus: Bus;
    readonly ac: AudioContext;
    private buffers = new Map<string, Promise<AudioBuffer | null>>();
    private loops = new Map<string, Loop>();
    private stamp = 0;
    private on = 0;
    /** clips played so far, and the last few (for the probe) */
    played = 0;
    last: string[] = [];

    constructor() { this.bus = ambienceBus(); this.ac = this.bus.ac; }

    get alive() { return this.ac.state === 'running'; }
    get busy() { return this.on; }

    buffer(url: string): Promise<AudioBuffer | null> {
        let b = this.buffers.get(url);
        if (b) { this.buffers.delete(url); this.buffers.set(url, b); return b; } // most recently used last
        b = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
            .then((d) => this.ac.decodeAudioData(d)).catch(() => { this.buffers.delete(url); return null; });
        this.buffers.set(url, b);
        if (this.buffers.size > KEEP) this.buffers.delete(this.buffers.keys().next().value!);
        return b;
    }

    /** Plays a clip `gain` loud at `pan`, `d` m away (far off it is duller), after `delay` s, at `rate`.
     *  Resolves with its length in seconds (0: not played). */
    async play(url: string, gain: number, pan: number, d: number, delay = 0, rate = 1): Promise<number> {
        if (!this.alive || gain < 0.004 || this.on >= MAX_ON) return 0;
        this.on++;
        const b = await this.buffer(url);
        if (!b || !this.alive) { this.on--; return 0; }
        const ac = this.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner();
        s.buffer = b; s.playbackRate.value = rate;
        f.type = 'lowpass'; f.frequency.value = Math.max(1800, 14000 * Math.exp(-d / 45));
        g.gain.value = gain; p.pan.value = Math.max(-1, Math.min(1, pan));
        s.connect(f).connect(g).connect(p).connect(this.bus.outdoors);
        s.onended = () => { this.on--; p.disconnect(); };
        s.start(ac.currentTime + 0.02 + delay);
        this.played++;
        this.last.push(url.slice(url.lastIndexOf('/', url.lastIndexOf('/') - 1) + 1));
        if (this.last.length > 12) this.last.shift();
        return b.duration / rate;
    }

    /** Keeps the loop `key` going with `url`, this loud at this pan, `bright` its highest pitch (Hz).
     *  Call every update; `sweep` fades out the ones not called since the last sweep. */
    loop(key: string, url: string, gain: number, pan: number, bright = 16000) {
        if (!this.alive) return;
        const ac = this.ac, t = ac.currentTime;
        let l = this.loops.get(key);
        if (l && l.url !== url) { this.fade(key, l); l = undefined; }
        if (!l) {
            if (gain < 0.004) return;
            const filter = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner();
            filter.type = 'lowpass'; filter.frequency.value = bright;
            g.gain.value = 0; p.pan.value = pan;
            filter.connect(g).connect(p).connect(this.bus.outdoors);
            const made: Loop = { gain: g, pan: p, filter, src: null, url, stamp: this.stamp };
            this.loops.set(key, l = made);
            void this.buffer(url).then((b) => {
                if (!b || this.loops.get(key) !== made) return;
                const s = ac.createBufferSource();
                s.buffer = b; s.loop = true;
                // the encoder's padding at either end would click at the seam
                s.loopStart = Math.min(0.05, b.duration / 4); s.loopEnd = Math.max(s.loopStart + 0.1, b.duration - 0.05);
                s.connect(filter);
                s.start(0, s.loopStart + Math.random() * (s.loopEnd - s.loopStart));
                made.src = s;
            });
        }
        l.stamp = this.stamp;
        l.gain.gain.setTargetAtTime(gain, t, 0.3);
        l.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, 0.15);
        l.filter.frequency.setTargetAtTime(bright, t, 0.3);
    }

    private fade(key: string, l: Loop) {
        const t = this.ac.currentTime;
        l.gain.gain.setTargetAtTime(0, t, 0.4);
        try { l.src?.stop(t + 2); } catch { /* not started */ }
        setTimeout(() => l.pan.disconnect(), 2500);
        if (this.loops.get(key) === l) this.loops.delete(key);
    }

    /** Fades out the loops `loop` was not called for since the last sweep. */
    sweep() {
        for (const [k, l] of this.loops) if (l.stamp !== this.stamp) this.fade(k, l);
        this.stamp++;
    }

    get looping() { return [...this.loops.keys()]; }

    dispose() { this.sweep(); this.sweep(); this.buffers.clear(); }
}
