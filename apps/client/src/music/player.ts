// Playing the music player's songs: one <audio> element, the song streamed from /radio/songs/ (the
// same files the radio plays: R2 on elmhood.com, with range requests). It goes on while the page is
// hidden, like any music player, and the phone's lock screen and a keyboard's media keys drive it
// (the Media Session). The player and the radio never play at once: pressing play turns the radio
// off, and tuning in to a station pauses the player.
//
// While a song plays, the songs after it are fetched and kept on the device (songCache.ts), so the
// next one starts at once and a song played before plays without the network.
import { coverSrc, songSrc } from '@elmhood/protocol';
import { musicTaken } from '../radio/ownMusic.ts';
import { radio, tune } from '../radio/store.ts';
import { coverStyle, shade, type Track } from './library.ts';
import { current, loadLibrary, music, note, save, trackById } from './store.ts';
import { next, prev, setShuffle, nextRepeat, playList, upcoming, type Queue } from './queue.ts';
import { lean, wanted } from './cachePlan.ts';
import { songCache } from './songCache.ts';
import { Listen, sendPlay } from '../plays/listen.ts';

/** Save how far in a song we are this often while it plays (ms). */
const SAVE_EVERY = 5000;
/** A song streamed from the network plays this long before anything is fetched beside it (ms): it is buffering. */
const SETTLE = 3000;
/** A song streamed from the network is kept too once it has played this long (s): it will be played again. */
const KEEP_AFTER = 30;

export class MusicPlayer {
    private el: HTMLAudioElement | null = null;
    /** the song whose file the element has */
    private loaded = '';
    /** songs in a row that wouldn't play: stop rather than skip through the whole list */
    private failures = 0;
    private saved = 0;
    private timer = 0;
    /** the element has played (from a tap): it may be given a new song later, without one */
    private unlocked = false;
    /** when the song playing now began to play (ms), 0 while it doesn't */
    private since = 0;
    /** what was last asked of the song cache */
    private planned = '';
    private ticks = 0;
    /** paused by a game with music of its own: it goes on when that closes */
    private waiting = false;
    /** how long the song playing now has been heard, for counting it as played (plays/listen.ts) */
    private listen = new Listen();
    private heardAt = 0;
    /** some browsers (iOS) won't let a page set the volume: then the panel has no slider */
    volumeWorks = true;

    start() {
        // tuning in to a station pauses the player
        this.timer = window.setInterval(() => {
            if (radio.station && music.playing) this.pause();
            // so does a game with music of its own, until it is closed
            if (musicTaken()) { if (music.playing) { this.pause(); this.waiting = true; } }
            else if (this.waiting) { this.waiting = false; if (!radio.station && !music.playing) this.toggle(); }
            if (++this.ticks % 4 === 0) this.plan();
        }, 250);
    }

    /** Tell the song cache what to fetch ahead and what to hold ready (once a second, while playing). */
    private plan() {
        const q = music.queue, t = current();
        if (!t || !music.playing || !this.since) return;
        const fromNet = !this.el?.src.startsWith('blob:');
        if (fromNet && Date.now() - this.since < SETTLE) return;
        const fileOf = (id: string) => trackById(id)?.file ?? null;
        const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
        const files = wanted(q, fileOf, (f) => songCache.has(f), { lean: lean(conn), current: fromNet && music.pos >= KEEP_AFTER });
        const { queued, list } = upcoming(q, 2);
        const keep = new Set([t.file, ...[...queued, ...list].map(fileOf).filter((f): f is string => !!f)]);
        const key = `${files.join(',')}|${[...keep].join(',')}`;
        if (key === this.planned) return;
        this.planned = key;
        songCache.want(files, keep);
    }

    dispose() {
        clearInterval(this.timer);
        songCache.want([], new Set());
        this.el?.pause();
        this.el?.removeAttribute('src');
        this.el = null;
    }

    private audio(): HTMLAudioElement {
        if (this.el) return this.el;
        const el = new Audio();
        el.preload = 'metadata';
        el.volume = 0.5;
        this.volumeWorks = Math.abs(el.volume - 0.5) < 0.01;
        el.volume = music.volume * music.volume;
        el.addEventListener('timeupdate', () => {
            music.pos = el.currentTime;
            // heard while it plays forwards; a seek or a stall is no hearing
            const d = el.currentTime - this.heardAt;
            this.heardAt = el.currentTime;
            if (!el.paused && this.loaded && d > 0 && d < 2) {
                const played = this.listen.hear(this.loaded, d, Number.isFinite(el.duration) ? el.duration : music.dur);
                if (played) sendPlay(played, 'player');
            }
            if (Date.now() - this.saved > SAVE_EVERY) { this.saved = Date.now(); save(); }
            this.position();
        });
        el.addEventListener('durationchange', () => { if (Number.isFinite(el.duration)) music.dur = el.duration; });
        el.addEventListener('waiting', () => { music.loading = true; });
        el.addEventListener('playing', () => {
            music.loading = false; music.playing = true; this.failures = 0; this.unlocked = true;
            this.since ||= Date.now();
            this.session();
        });
        el.addEventListener('pause', () => { if (!el.ended) { music.playing = false; save(); this.session(); } });
        el.addEventListener('ended', () => { this.listen.start(''); this.advance(true); });
        el.addEventListener('error', () => {
            if (!el.getAttribute('src')) return;
            music.loading = false;
            note('Låten går inte att spela just nu');
            const t = this.loaded;
            // try the next one, but not round and round a list nobody can play
            if (++this.failures < Math.min(4, music.queue.order.length + music.queue.upNext.length)) setTimeout(() => { if (this.loaded === t) this.advance(false); }, 1200);
            else { this.failures = 0; music.playing = false; this.session(); }
        });
        this.el = el;
        return el;
    }

    /**
     * Make the element hold the queue's current song (from `at` seconds), and play it if `play`.
     * A song held ready by the cache plays from it at once; one kept on the device is read first
     * (a moment), but not before the element has played from a tap (iOS wants the tap's play); any
     * other is streamed.
     */
    private load(t: Track, play: boolean, at = 0) {
        const el = this.audio();
        if (this.loaded !== t.id) {
            const was = this.loaded;
            this.loaded = t.id;
            this.since = 0;
            music.dur = t.dur;
            if (was) music.banner++;
            const now = songCache.ready(t.file);
            if (now || !this.unlocked || !songCache.has(t.file)) el.src = now ?? songSrc(t.file);
            else {
                if (play) { music.playing = true; music.loading = true; }
                void songCache.url(t.file).then((u) => {
                    if (this.loaded !== t.id) return;
                    el.src = u ?? songSrc(t.file);
                    this.cue(play, at);
                });
                this.session();
                return;
            }
        }
        this.cue(play, at);
    }

    /** Seek the element to `at` (-1: where it is) and play it if `play`. */
    private cue(play: boolean, at: number) {
        const el = this.audio();
        if (at >= 0) {
            music.pos = at;
            try { el.currentTime = at; } catch { /* before its metadata: set again below */ }
            if (at > 0 && el.readyState < 1) el.addEventListener('loadedmetadata', () => { el.currentTime = at; }, { once: true });
        }
        this.session();
        if (play) this.resume();
    }

    private resume() {
        if (radio.station) tune('');
        const el = this.audio();
        music.playing = true;
        music.loading = el.readyState < 3;
        el.volume = music.volume * music.volume;
        void el.play().catch((e: Error) => {
            // NotAllowedError: the browser wants a tap first (it will get one: the button)
            if (e.name !== 'AbortError') { music.playing = false; music.loading = false; }
        });
    }

    // ---------- what the panel and the media keys do ----------

    /** Play a list (its id and songs) from a song. */
    playList(list: string, ids: string[], start: string | null) {
        const q = playList(music.queue, list, ids, start);
        if (!q.current) return;
        this.go(q, true, 0);
    }

    /** Play or pause; with nothing chosen yet, every song from the first. */
    toggle() {
        if (music.playing) { this.pause(); return; }
        const t = current();
        if (t) { this.load(t, true, this.loaded === t.id ? -1 : music.pos); return; }
        void loadLibrary().then(() => { if (music.tracks.length) this.playList('all', music.tracks.map((x) => x.id), null); });
    }

    pause() { this.el?.pause(); music.playing = false; }

    next() { this.advance(false); }

    prev() {
        const q = prev(music.queue, this.el?.currentTime ?? music.pos);
        if (!q) { this.seek(0); return; }
        this.go(q, music.playing, 0);
    }

    seek(s: number) {
        const t = current();
        if (!t) return;
        const at = Math.max(0, Math.min(s, (music.dur || t.dur) - 0.5));
        if (this.loaded !== t.id) { this.load(t, false, at); return; }
        music.pos = at;
        if (this.el) this.el.currentTime = at;
        this.position();
    }

    setVolume(v: number) {
        music.volume = Math.min(1, Math.max(0, v));
        if (this.el) this.el.volume = music.volume * music.volume;
        save();
    }

    shuffle() { music.queue = setShuffle(music.queue, !music.queue.shuffle); save(); note(music.queue.shuffle ? 'Blandar' : 'I ordning'); }
    repeat() {
        music.queue = { ...music.queue, repeat: nextRepeat(music.queue.repeat) };
        save();
        note(music.queue.repeat === 'off' ? 'Upprepa av' : music.queue.repeat === 'all' ? 'Upprepar listan' : 'Upprepar låten');
    }

    /** Jump to a song further down the list being played (the queue view). */
    jump(at: number) {
        const q = music.queue;
        if (at < 0 || at >= q.order.length) return;
        this.go({ ...q, at, current: q.order[at] }, true, 0);
    }

    /** Play a song queued by hand now (the queue view): it leaves the queue. */
    jumpQueued(i: number) {
        const q = music.queue, id = q.upNext[i];
        if (!id) return;
        this.go({ ...q, upNext: q.upNext.filter((_, j) => j !== i), current: id }, true, 0);
    }

    private advance(auto: boolean) {
        const q = next(music.queue, auto);
        if (!q) {
            // the end of the list: stop on its last song, back at the start
            music.playing = false;
            this.seek(0);
            this.session();
            return;
        }
        this.go(q, auto || music.playing, 0);
    }

    private go(q: Queue, play: boolean, at: number) {
        const t = trackById(q.current);
        music.queue = q;
        if (!t) return;
        this.load(t, play, at);
        save();
    }

    // ---------- the Media Session: the lock screen, notifications, media keys ----------

    private session() {
        const ms = navigator.mediaSession;
        if (!ms) return;
        const t = current();
        ms.playbackState = !t ? 'none' : music.playing ? 'playing' : 'paused';
        if (!t) return;
        if (this.metaFor !== t.id) {
            this.metaFor = t.id;
            try {
                ms.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.album ?? 'Elmhood', artwork: artwork(t) });
            } catch { /* MediaMetadata missing */ }
            if (!this.handlers) {
                this.handlers = true;
                const on = (a: MediaSessionAction, fn: MediaSessionActionHandler) => { try { ms.setActionHandler(a, fn); } catch { /* not this browser */ } };
                on('play', () => this.toggle());
                on('pause', () => this.pause());
                on('nexttrack', () => this.next());
                on('previoustrack', () => this.prev());
                on('seekto', (d) => { if (d.seekTime !== undefined) this.seek(d.seekTime); });
                on('seekbackward', (d) => this.seek(music.pos - (d.seekOffset ?? 10)));
                on('seekforward', (d) => this.seek(music.pos + (d.seekOffset ?? 10)));
            }
        }
        this.position();
    }
    private metaFor = '';
    private handlers = false;

    private position() {
        const ms = navigator.mediaSession, dur = music.dur;
        if (!ms?.setPositionState || !(dur > 0)) return;
        try { ms.setPositionState({ duration: dur, position: Math.min(music.pos, dur), playbackRate: 1 }); } catch { /* not this browser */ }
    }

    /** For the probe: what the element is doing. */
    state() {
        const el = this.el;
        return { song: this.loaded, src: el?.getAttribute('src') ?? null, paused: el?.paused ?? true, time: el?.currentTime ?? 0, ready: el?.readyState ?? 0, cache: songCache.state() };
    }
}

/** The song's picture for the lock screen: its cover, or its generated cover drawn on a canvas. */
function artwork(t: Track): MediaImage[] {
    if (t.cover) return [{ src: coverSrc(t.cover), sizes: '600x600', type: 'image/jpeg' }];
    try {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const g = c.getContext('2d');
        if (!g) return [];
        const grad = g.createLinearGradient(0, 0, 256, 256);
        grad.addColorStop(0, shade(t.color, -0.45));
        grad.addColorStop(1, t.color);
        g.fillStyle = grad;
        g.fillRect(0, 0, 256, 256);
        g.fillStyle = shade(t.color, 0.35);
        g.beginPath();
        g.arc(70 + (coverStyle(t.id, t.color).length % 120), 90, 46, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fff';
        g.font = '600 26px Fredoka, Nunito, sans-serif';
        g.fillText(t.title.length > 16 ? `${t.title.slice(0, 15)}…` : t.title, 18, 210);
        g.font = '18px Nunito, sans-serif';
        g.fillText(t.artist, 18, 236);
        return [{ src: c.toDataURL('image/png'), sizes: '256x256', type: 'image/png' }];
    } catch { return []; }
}
