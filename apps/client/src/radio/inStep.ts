// A song on one of the kept <audio> elements (deck.ts), kept in step with the shared clock: everybody who hears it
// is at the same place in it. For the radio (player.ts) and the concert in the park (konsert/).
import type { RadioPlay } from '@elmhood/protocol';
import { songCache } from '../music/songCache.ts';
import { serverNow } from '../net/clock.ts';
import { catchUp } from './cache.ts';
import type { Deck } from './deck.ts';

/** Songs: check the schedule this often (ms). */
const DRIFT_EVERY = 2_000;
/** Tuning in mid-song over the network: fetch from this far ahead of where it is (s). */
const LEAD = 1.2;
/** …and start all the same when it hasn't come after this long (ms): some browsers don't fetch before play(). */
const LEAD_MAX = 5_000;
/** At most one jump back to the schedule this often (ms). */
const JUMP_EVERY = 30_000;
/** How often `keepInStep` is called (ms), about. */
export const STEP = 250;

export type SongOn = { play: RadioPlay; el: HTMLAudioElement; deck: Deck; stop: () => void; stopped?: boolean; checked?: number; timer?: number; lead?: number; since?: number; jumped?: number };

/** Gives a free deck the song: from the device when the song cache has it (exact seeks, no waiting), else streamed. */
export function onDeck(p: RadioPlay, deck: Deck): SongOn {
    const on: SongOn = { play: p, el: deck.el, deck, stop: () => {
        on.stopped = true;
        clearTimeout(on.timer);
        deck.free();
    } };
    const file = p.song?.file, ready = file ? songCache.ready(file) : null;
    deck.load(ready ?? p.src);
    if (!ready && file && songCache.has(file)) void songCache.url(file).then((u) => { if (u && !on.stopped && deck.el.paused) deck.load(u); });
    return on;
}

/** Starts it on its moment, part way in when that has gone, and keeps it there. */
export function keepInStep(l: SongOn, now: number): void {
    const { el, deck, play: p } = l;
    if (el.paused) {
        // seek first, then play: playing before the metadata is in would start the song from
        // its beginning (heard, and reported as started) until the next tick seeks it
        if (el.readyState < 1 || l.timer) return;
        if (el.ended) return;                              // a little shorter than the manifest says
        const go = () => {
            l.timer = 0;
            if (l.stopped) return;
            const want = Math.max(0, (serverNow() - p.at) / 1000);
            if (Math.abs(el.currentTime - want) > 0.05) el.currentTime = want;
            // the first check soon after it starts, the rest every DRIFT_EVERY
            l.checked = serverNow() - DRIFT_EVERY + 600;
            deck.play();
        };
        // ready before its time: start on the moment, not at the next tick
        if (p.at > now) { if (p.at - now < STEP * 2) l.timer = window.setTimeout(go, p.at - now); return; }
        // mid-song (tuning in): playing at once would wait for the data there and start behind the
        // schedule. Fetch from a little ahead instead and start once the schedule reaches it.
        const want = (now - p.at) / 1000;
        l.since ??= now;
        if (!hasData(el, want, 1) && now - l.since < LEAD_MAX) {
            if (l.lead === undefined || Math.abs(el.currentTime - want) > 4) { l.lead = want + LEAD; el.currentTime = l.lead; }
            return;
        }
        go();
    } else if (now - (l.checked ?? 0) > DRIFT_EVERY) {
        l.checked = now;
        const want = (now - p.at) / 1000;
        const rate = catchUp(el.currentTime - want, el.playbackRate !== 1);
        if (rate !== null) { if (el.playbackRate !== rate) el.playbackRate = rate; return; }
        el.playbackRate = 1;
        // far off (the line was too slow for a while): one jump, to audio that is here already. A jump
        // to audio that isn't would stop the song again, and again at the next check (#838)
        if (now - (l.jumped ?? 0) > JUMP_EVERY && hasData(el, want, 5)) { l.jumped = now; el.currentTime = want; }
    }
}

/** Whether the element has the audio from `t` for `len` seconds. */
export function hasData(el: HTMLMediaElement, t: number, len: number): boolean {
    const b = el.buffered;
    for (let i = 0; i < b.length; i++) if (b.start(i) <= t + 0.05 && b.end(i) >= Math.min(t + len, el.duration - 0.1)) return true;
    return false;
}
