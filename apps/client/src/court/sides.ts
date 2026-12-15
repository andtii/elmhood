// Who is who on a court (AGENTS.md section 45), pure: which keys the match takes from the town,
// which person plays each side, and which side this page plays after a reload (badminton; the
// team games have their seats from the server).

/** The keys a match uses (session.ts `readPad`): while it is on they are the match's alone, so
 *  E doesn't open the emote wheel, K the wardrobe or J another game's lobby. */
export const COURT_KEYS: ReadonlySet<string> = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Space', 'KeyJ', 'KeyE', 'KeyK', 'ShiftLeft', 'ShiftRight',
]);

/** The keys that walk: one of them pressed under a match's end screen closes it. */
export const MOVE_KEYS: ReadonlySet<string> = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/** How long a match's end screen shows by itself (ms). */
export const END_SHOWN_MS = 8000;

/** The end screen over a match that is over, which keeps the player standing still while it shows:
 *  Esc or a move closes it, or it goes by itself after END_SHOWN_MS. A stick or key still held from
 *  the match counts only once it has been let go, so the score is seen. */
export class EndScreen {
    private at = 0;
    private letGo = false;
    private esc = false;
    open(now: number) { this.at = now; this.letGo = false; this.esc = false; }
    escape() { this.esc = true; }
    /** Whether it goes now; `moving`: the stick or the keys move. */
    goes(now: number, moving: boolean): boolean {
        if (!moving) this.letGo = true;
        return this.esc || (moving && this.letGo) || now - this.at >= END_SHOWN_MS;
    }
}

/** Whether the match takes this key: one of its own (`own`, a court's by default), while it is
 *  played, not typed in a text field. */
export function takesKey(code: string, target: { tagName?: string; isContentEditable?: boolean } | null, playing: boolean, own: ReadonlySet<string> = COURT_KEYS): boolean {
    if (!playing || !own.has(code)) return false;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return false;
    return true;
}

/** The person on each side: me on my seat, the other player (if any) on the other. Not by place in
 *  `players`: after the host leaves, the one who stays is first there but still plays their side. */
export function sidePeople(players: readonly number[], me: number, seat: number): [number | undefined, number | undefined] {
    const out: [number | undefined, number | undefined] = [undefined, undefined];
    out[seat] = me;
    out[1 - seat] = players.find((p) => p !== me);
    return out;
}

/** The side this page plays in `game`: the one it kept before a reload (it may be 1 although we
 *  are first in `players` now, the host having left), else our place in `players`. */
export function seatFor(game: number, players: readonly number[], me: number, kept: { game: number; seat?: number } | null): number {
    if (kept && kept.game === game && (kept.seat === 0 || kept.seat === 1)) return kept.seat;
    return Math.max(0, Math.min(1, players.indexOf(me)));
}
