// Keeps an open mic heard. The system may take a page's mic while its switch is on: it ends the track
// (headphones that go, another program), or mutes it (a call, another app that records, a page in the
// background), and then only silence is sent. Nobody hears us, and nothing else tells. So a track that has
// ended, or has stayed muted a while, is opened anew, once the page is in view (a hidden one gets no mic);
// if that doesn't last either, the mic is given up, so that the switch never says on for nothing.
// Pure of the page (mic.ts says what to do), tested.

/** A muted track gets this long to come back by itself (ms): the system mutes for a moment too. */
export const MUTED_FOR = 2000;
/** Lost again within this of being opened anew (ms): given up. */
export const LOST_AGAIN = 10_000;

type Watched = Pick<MediaStreamTrack, 'muted' | 'readyState' | 'onended' | 'onmute' | 'onunmute'>;

export class MicWatch {
    private track: Watched | null = null;
    private timer: ReturnType<typeof setTimeout> | undefined;
    private openedAnew = -Infinity;
    /** lost while the page was hidden: seen to when it is shown */
    private waiting = false;

    constructor(private hidden: () => boolean, private reopen: () => void, private giveUp: () => void) {}

    watch(t: Watched) {
        this.leave();
        this.track = t;
        t.onended = () => this.lost();
        t.onmute = () => this.muted();
        t.onunmute = () => { clearTimeout(this.timer); this.waiting = false; };
        if (t.muted) this.muted();
    }

    /** The mic is closed: nothing to watch. */
    leave() {
        clearTimeout(this.timer);
        this.waiting = false;
        if (this.track) this.track.onended = this.track.onmute = this.track.onunmute = null;
        this.track = null;
    }

    /** The player turned the mic on: what was lost before no longer counts. */
    fresh() { this.openedAnew = -Infinity; }

    /** The page is in view again. */
    shown() {
        if (!this.waiting || this.hidden()) return;
        this.waiting = false;
        if (this.track?.readyState === 'live') this.muted(); else this.lost();
    }

    private muted() {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => { if (this.track?.muted) this.lost(); }, MUTED_FOR);
    }

    private lost() {
        clearTimeout(this.timer);
        if (this.hidden()) { this.waiting = true; return; }
        const now = Date.now();
        if (now - this.openedAnew < LOST_AGAIN) { this.giveUp(); return; }
        this.openedAnew = now;
        this.reopen();
    }
}
