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
//
// Ahead of time (cache.ts `ahead`): the clips on air and next are fetched into Cache Storage
// (files.ts) by their hashed addresses, so they start on time and are never fetched twice. Only the
// decoded clips of those few items are held in memory. A song tuned into mid-way starts once the
// audio there has arrived, in step; one off the schedule is nudged back by its speed (unheard), not
// by a jump.
import type { RadioManifest, RadioPlay, RadioStation } from '@elmhood/protocol';
import { serverNow } from '../trains/timetable.ts';
import { keepAudioRunning } from '../voice/unlock.ts';
import { playsAround, radio, stationById, loadManifest } from './store.ts';
import { ahead, catchUp, manifestFiles, radioSongs } from './cache.ts';
import { songCache } from '../music/songCache.ts';
import { music } from '../music/store.ts';
import { radioFile, setRadioFiles } from './files.ts';

/** Schedule a clip this long before it plays (ms); a song's element is made this long before (ms). */
const START_AHEAD = 2_000, SONG_AHEAD = 25_000;
/** Songs: check the schedule this often (ms). */
const DRIFT_EVERY = 2_000;
/** Tuning in mid-song over the network: fetch from this far ahead of where it is (s). */
const LEAD = 1.2;
const TICK = 250;

type Live = { play: RadioPlay; stop: () => void; stopped?: boolean; started?: boolean; el?: HTMLAudioElement; checked?: number; timer?: number; lead?: number };

export class RadioPlayer {
    private ac: AudioContext | null = null;
    private out: GainNode | null = null;
    private unlock: (() => void) | null = null;
    private buffers = new Map<string, Promise<AudioBuffer | null>>();
    private live = new Map<string, Live>();
    private station: RadioStation | null = null;
    private manifest: RadioManifest | null = null;
    private files: Set<string> | null = null;
    /** the songs last asked of the song cache */
    private songPlan = '';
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
        // stop fetching songs for the radio, unless the music player has taken over (its own plan stands)
        if (this.songPlan) { this.songPlan = ''; if (!music.playing) songCache.want([], new Set()); }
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
        const around = playsAround(st, now);
        const list = ahead(around, now);
        // the songs: the music player's cache keeps them on the device (one download at a time), so
        // the next one plays from the disk, and a song heard before needs no network at all
        const songs = radioSongs(around, now);
        const plan = songs.join(',');
        if (plan !== this.songPlan) {
            this.songPlan = plan;
            // fetch only the next one: the one on air streams already (or plays from the device)
            const onAir = new Set(around.filter((p) => p.kind === 'song' && p.at <= now && p.song).map((p) => p.song!.file));
            songCache.want(songs.filter((f) => !onAir.has(f) && !songCache.has(f)), new Set(songs));
        }
        if (radio.manifest !== this.manifest) { this.manifest = radio.manifest; this.files = this.manifest && manifestFiles(this.manifest); }
        setRadioFiles(this.files, new Set(list.filter((p) => p.kind !== 'song').map((p) => p.src)));
        const keep = new Set<string>();
        for (const p of list) {
            const k = keyOf(p);
            if (p.kind === 'song') {
                // streamed (its element preloads it a little before; its name is hashed, so the browser keeps it)
                if (p.at <= now + SONG_AHEAD) { keep.add(k); this.song(p, k, now); }
                continue;
            }
            keep.add(k);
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
        // decoded clips are big (a 15 s link is 5 MB of samples): keep only those of the items ahead;
        // the files themselves stay in Cache Storage
        const wanted = new Set(list.map((p) => p.src));
        for (const src of this.buffers.keys()) if (!wanted.has(src)) this.buffers.delete(src);
    }

    private buffer(src: string): Promise<AudioBuffer | null> {
        let b = this.buffers.get(src);
        if (!b) {
            const ac = this.context();
            b = radioFile(src).then((r) => (r ? r.arrayBuffer() : Promise.reject(new Error('no file'))))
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
            const node = this.context().createMediaElementSource(el);
            node.connect(this.out!);
            // from the device when the song cache has it (exact seeks, no waiting), else streamed
            const file = p.song?.file, ready = file ? songCache.ready(file) : null;
            if (ready) el.src = ready;
            else if (file && songCache.has(file)) void songCache.url(file).then((u) => { if (!entry.stopped) el.src = u ?? p.src; });
            else el.src = p.src;
            const entry: Live = { play: p, el, stop: () => {
                entry.stopped = true;
                clearTimeout(entry.timer);
                el.pause(); el.removeAttribute('src'); el.load(); node.disconnect();
            } };
            l = entry;
            this.live.set(k, l);
        }
        const el = l.el!;
        if (!el.getAttribute('src')) return;                  // reading it from the song cache
        if (el.paused) {
            // seek first, then play: playing before the metadata is in would start the song from
            // its beginning (heard, and reported as started) until the next tick seeks it
            if (el.readyState < 1 || l.timer) return;
            const go = () => {
                l.timer = 0;
                if (l.stopped) return;
                const want = Math.max(0, (serverNow() - p.at) / 1000);
                if (Math.abs(el.currentTime - want) > 0.05) el.currentTime = want;
                // the first check soon after it starts, the rest every DRIFT_EVERY
                l.checked = serverNow() - DRIFT_EVERY + 600;
                void el.play().catch(() => {});
            };
            // ready before its time: start on the moment, not at the next tick
            if (p.at > now) { if (p.at - now < TICK * 2) l.timer = window.setTimeout(go, p.at - now); return; }
            // mid-song (tuning in): playing at once would wait for the data there and start behind the
            // schedule. Fetch from a little ahead instead and start once the schedule reaches it.
            const want = (now - p.at) / 1000;
            if (!hasData(el, want, 1)) {
                if (l.lead === undefined || Math.abs(el.currentTime - want) > 4) { l.lead = want + LEAD; el.currentTime = l.lead; }
                return;
            }
            go();
        } else if (now - (l.checked ?? 0) > DRIFT_EVERY) {
            l.checked = now;
            const want = (now - p.at) / 1000;
            const rate = catchUp(el.currentTime - want);
            if (rate === null) { el.playbackRate = 1; el.currentTime = want; } else if (el.playbackRate !== rate) el.playbackRate = rate;
        }
    }
}

const keyOf = (p: RadioPlay) => `${p.at}|${p.src}`;

/** Whether the element has the audio from `t` for `len` seconds. */
function hasData(el: HTMLMediaElement, t: number, len: number): boolean {
    const b = el.buffered;
    for (let i = 0; i < b.length; i++) if (b.start(i) <= t + 0.05 && b.end(i) >= Math.min(t + len, el.duration - 0.1)) return true;
    return false;
}
