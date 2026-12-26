// Counting plays (packages/protocol/src/plays.ts): a song counts once it has been heard PLAY.listenS
// seconds, or the whole of it when it is shorter, in the music player or on the radio. Only the
// song's id and where it was heard go to our server: no player, no session, nothing about who.
import { PLAY, PLAYS_PATH, type PlayFrom } from '@elmhood/protocol';

/** How long one sitting of a song has been heard; says the song once, when it has been heard enough. */
export class Listen {
    private song = '';
    private heard = 0;
    private told = false;

    /** A new play of `song` begins (the same song again counts again). */
    start(song: string) { this.song = song; this.heard = 0; this.told = false; }

    /** `dt` more seconds of `song` heard (seeking and stalls are the caller's to leave out); the song
     *  once it has been heard enough, else null. `dur`: the song's length (s), 0 when not known. */
    hear(song: string, dt: number, dur = 0): string | null {
        if (song !== this.song) this.start(song);
        if (this.told || !(dt > 0)) return null;
        this.heard += Math.min(dt, 5);
        const enough = dur > 0 ? Math.min(PLAY.listenS, dur * 0.9) : PLAY.listenS;
        if (this.heard < enough) return null;
        this.told = true;
        return song;
    }
}

/** Tells our server that a song has been played; nothing is sent back and nothing waits for it. */
export function sendPlay(song: string, from: PlayFrom): void {
    if (typeof fetch !== 'function') return;
    void fetch(PLAYS_PATH, { method: 'POST', body: JSON.stringify({ song, from }), keepalive: true, credentials: 'omit' }).catch(() => undefined);
}
