// The radio's two song players (decks): an <audio> element each, kept as long as the radio, so one can
// load the next song while the other plays. They are kept because of Safari: it lets an element play
// only when its play() is called within a few seconds of a tap, or when it has played from a tap
// before. A new element made for each song is refused (NotAllowedError) as soon as nobody has touched
// the screen for five seconds, while the talk, which plays through the AudioContext, goes on: the
// song is presented and never comes (#837). So both decks play a moment of silence in the first tap,
// and after that they may be given any song at any time.
import { GESTURE_EVENTS } from '../voice/unlock.ts';

/** A few samples of silence, as a WAV. */
const SILENCE = 'data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YRAAAAAAAAAAAAAAAAAAAAAAAAAA';

/** How many times a song whose file wouldn't come is asked for again, and how long after (ms). */
export const RETRIES = 4, RETRY_AFTER = 4000;

export class Deck {
    readonly el = new Audio();
    /** what it is loaded with, '' when free */
    src = '';
    /** it has played from a tap, so it may play whenever we ask */
    unlocked = false;
    /** the browser refused the last play(): it wants a tap */
    refused = false;
    private node: MediaElementAudioSourceNode | null = null;
    private failed = 0;
    private retry = 0;

    /** Heard through `out`, or without one straight from the element (a game's own music, portalgame/music.ts). */
    constructor(ac?: AudioContext, out?: AudioNode) {
        this.el.preload = 'auto';
        if (ac && out) { this.node = ac.createMediaElementSource(this.el); this.node.connect(out); }
        this.el.addEventListener('error', () => {
            // a lost connection, a server that hiccuped: the song is minutes long, so ask again
            if (!this.src || this.el.getAttribute('src') !== this.src || this.failed >= RETRIES) return;
            this.failed++;
            clearTimeout(this.retry);
            this.retry = window.setTimeout(() => { if (this.src) { this.el.src = this.src; this.el.load(); } }, RETRY_AFTER);
        });
    }

    load(src: string) {
        clearTimeout(this.retry); // the song before's: it would begin this one again
        this.src = src;
        this.failed = 0;
        this.el.playbackRate = 1;
        this.el.src = src;
    }

    /** Play from where it stands. */
    play() {
        this.el.play().then(() => { this.refused = false; }, (e: Error) => {
            if (e.name === 'NotAllowedError') { this.refused = true; this.unlocked = false; }
        });
    }

    /** In a tap: play what it has when the browser refused it, else a moment of silence. */
    unlock() {
        if (this.unlocked) return;
        if (this.src) { if (this.refused) this.el.play().then(() => { this.unlocked = true; this.refused = false; }, () => {}); return; }
        this.el.src = SILENCE;
        this.el.play().then(() => { this.unlocked = true; this.refused = false; }, () => { /* the next tap */ });
    }

    /** Stop and be free for another song. */
    free() {
        clearTimeout(this.retry);
        this.src = '';
        this.refused = false;
        this.el.pause();
        this.el.removeAttribute('src');
        this.el.load();
    }

    dispose() { this.free(); this.node?.disconnect(); }
}

/** Unlock the decks in the player's taps and keys until all may play. Returns a function that stops. */
export function unlockDecks(decks: readonly Deck[], target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> = window): () => void {
    const on = () => { for (const d of decks) d.unlock(); };
    for (const t of GESTURE_EVENTS) target.addEventListener(t, on, { capture: true, passive: true });
    on();                                       // tuning in is a tap of its own
    return () => { for (const t of GESTURE_EVENTS) target.removeEventListener(t, on, { capture: true }); };
}
