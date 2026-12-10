// Playing the tuned station (docs/design/radio.md, "Playback in the client"). The schedule says
// which file plays from which server time; this puts each on the radio's own AudioContext at that
// moment, so everyone tuned in is in step to a few milliseconds.
//
//   - Voice clips, idents and ads (short mp3s, < 1 MB) are fetched whole, decoded and started on the
//     AudioContext's clock: exact, and they need no range requests.
//   - Songs (minutes long) stream through an <audio> element into the same graph, started at their
//     offset and nudged back when they drift more than 0.3 s from the schedule.
//
// Tuning in mid-item starts it part way through, like a real radio. A hidden page stops the sound
// (the game doesn't run); coming back picks up where the station is now.
import type { RadioPlay, RadioStation } from '@elmhood/protocol';
import { serverNow } from '../trains/timetable.ts';
import { keepAudioRunning } from '../voice/unlock.ts';
import { playsAround, radio, stationById, loadManifest } from './store.ts';

/** Start fetching a clip this long before it plays (ms), and schedule it this long before (ms). */
const FETCH_AHEAD = 25_000, START_AHEAD = 2_000;
/** Songs: seek when off the schedule by more than this (s), checked this often (ms). */
const DRIFT = 0.3, DRIFT_EVERY = 30_000;
const TICK = 250;

type Live = { play: RadioPlay; stop: () => void; stopped?: boolean; started?: boolean; el?: HTMLAudioElement; checked?: number };

export class RadioPlayer {
    private ac: AudioContext | null = null;
    private out: GainNode | null = null;
    private unlock: (() => void) | null = null;
    private buffers = new Map<string, Promise<AudioBuffer | null>>();
    private live = new Map<string, Live>();
    private station: RadioStation | null = null;
    private timer = 0;

    start() {
        this.timer = window.setInterval(() => this.tick(), TICK);
        document.addEventListener('visibilitychange', this.onVisibility);
    }

    dispose() {
        clearInterval(this.timer);
        document.removeEventListener('visibilitychange', this.onVisibility);
        this.stopAll();
        this.unlock?.();
        void this.ac?.close();
        this.ac = null;
    }

    /** What plays now: for the probe and the HUD. */
    current(): RadioPlay | null {
        const now = serverNow();
        for (const l of this.live.values()) if (l.play.at <= now && now < l.play.at + l.play.dur * 1000) return l.play;
        return null;
    }

    /** Whether the current item has been handed to the speakers (decoded and started, or playing). */
    started(): boolean {
        const p = this.current(), l = p && this.live.get(keyOf(p));
        return !!l && (l.el ? !l.el.paused : !!l.started);
    }

    /** Where the current item is, in seconds into its file, as the speakers have it. */
    position(): number | null {
        const p = this.current();
        if (!p) return null;
        const l = this.live.get(keyOf(p));
        if (l?.el) return l.el.currentTime;
        return (serverNow() - p.at) / 1000;
    }

    private onVisibility = () => { if (document.hidden) this.stopAll(); };

    private context(): AudioContext {
        if (!this.ac) {
            this.ac = new AudioContext();
            this.out = this.ac.createGain();
            this.out.connect(this.ac.destination);
            this.unlock = keepAudioRunning(this.ac);
        }
        return this.ac;
    }

    private stopAll() {
        for (const l of this.live.values()) l.stop();
        this.live.clear();
    }

    private tick() {
        const id = document.hidden ? '' : radio.station;
        const st = id ? stationById(id) : null;
        if (id && !radio.manifest) { void loadManifest(); return; }
        if (st !== this.station) { this.stopAll(); this.station = st; }
        if (!st) { radio.blocked = false; return; }

        const ac = this.context();
        radio.blocked = ac.state !== 'running';
        this.out!.gain.setTargetAtTime(radio.volume * radio.volume, ac.currentTime, 0.05);
        const now = serverNow();
        const list = playsAround(st, now);
        const keep = new Set<string>();
        for (const p of list) {
            const end = p.at + p.dur * 1000;
            if (end <= now || p.at > now + FETCH_AHEAD) continue;
            const k = keyOf(p);
            keep.add(k);
            if (p.kind === 'song') { this.song(p, k, now); continue; }
            const buf = this.buffer(p.src);
            if (p.at <= now + START_AHEAD && !this.live.has(k)) {
                // claim the slot now; start it once decoded (part way in if it came late)
                const entry: Live = { play: p, stop: () => { entry.stopped = true; } };
                this.live.set(k, entry);
                void buf.then((b) => {
                    if (!b || entry.stopped || this.live.get(k) !== entry || !this.ac) return;
                    const t = serverNow(), offset = Math.max(0, (t - p.at) / 1000);
                    if (offset > b.duration - 0.2) return;
                    const src = this.ac.createBufferSource();
                    src.buffer = b;
                    src.connect(this.out!);
                    src.start(this.ac.currentTime + Math.max(0, (p.at - t) / 1000), offset);
                    entry.started = true;
                    entry.stop = () => { entry.stopped = true; try { src.stop(); } catch { /* not started */ } src.disconnect(); };
                });
            }
        }
        for (const [k, l] of this.live) if (!keep.has(k)) { l.stop(); this.live.delete(k); }
        // forget decoded clips that are long gone
        if (this.buffers.size > 40) for (const src of [...this.buffers.keys()].slice(0, this.buffers.size - 40)) this.buffers.delete(src);
    }

    private buffer(src: string): Promise<AudioBuffer | null> {
        let b = this.buffers.get(src);
        if (!b) {
            const ac = this.context();
            b = fetch(src).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
                .then((data) => ac.decodeAudioData(data)).catch(() => null);
            this.buffers.set(src, b);
        }
        return b;
    }

    private song(p: RadioPlay, k: string, now: number) {
        let l = this.live.get(k);
        if (!l) {
            const el = new Audio();
            el.preload = 'auto';
            el.src = p.src;
            const node = this.context().createMediaElementSource(el);
            node.connect(this.out!);
            l = { play: p, el, stop: () => { el.pause(); el.removeAttribute('src'); el.load(); node.disconnect(); } };
            this.live.set(k, l);
        }
        const el = l.el!;
        if (p.at > now) return;                              // loading ahead
        const want = (now - p.at) / 1000;
        if (el.paused) {
            // seek first, then play: playing before the metadata is in would start the song from
            // its beginning (heard, and reported as started) until the next tick seeks it
            if (el.readyState < 1) return;
            el.currentTime = want;
            l.checked = now;
            void el.play().catch(() => {});
        } else if (now - (l.checked ?? 0) > DRIFT_EVERY) {
            l.checked = now;
            if (Math.abs(el.currentTime - want) > DRIFT) el.currentTime = want;
        }
    }
}

const keyOf = (p: RadioPlay) => `${p.at}|${p.src}`;
