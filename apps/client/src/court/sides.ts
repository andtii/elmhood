// Who is who on a court (AGENTS.md section 45), pure: which keys the match takes from the town,
// which person plays each side, and which side this page plays after a reload (badminton; the
// team games have their seats from the server).
import { typingIn } from '../hud/typing.ts';

/** The keys a match uses (session.ts `readPad`): while it is on they are the match's alone, so
 *  E doesn't open the emote wheel, K the wardrobe or J another game's lobby. */
export const COURT_KEYS: ReadonlySet<string> = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Space', 'KeyJ', 'KeyE', 'KeyK', 'ShiftLeft', 'ShiftRight',
]);

/** The sides of a team game as the lobby says them, in their kits' colours (Court.tsx `KITS`). */
export const SIDE_NAMES = ['Röda', 'Gula'];
/** The basketball match's own sides: one light and one dark, and neither the ball's orange (it was lost
 *  against an orange shirt). `ink`: letters on the shirt's colour. */
export const HOOP_NAMES = ['Turkosa', 'Lila'], HOOP_KITS = [
    { shirt: '#1cc9b7', shorts: '#0c3b4a', ink: '#06282c' },
    { shirt: '#6a2fc9', shorts: '#f3e9ff', ink: '#ffffff' },
];

/** The side `id` plays for in team game `g`, as the lobby chose it (by place in `players` when the
 *  game has no sides). */
export function sideOf(g: { players: readonly number[]; sides?: readonly number[] }, id: number): number {
    const i = g.players.indexOf(id);
    return g.sides?.[i] ?? Math.max(0, i) % 2;
}

/** Who plays for each side of `g`, in the order they came. */
export function teams(g: { players: readonly number[]; sides?: readonly number[] }): [number[], number[]] {
    const out: [number[], number[]] = [[], []];
    for (const p of g.players) out[sideOf(g, p) === 1 ? 1 : 0].push(p);
    return out;
}

/** What the score board calls side `t` (`seat`: ours): ours "Du" when we play alone against people,
 *  else "Ditt lag"; theirs "Motståndarna" when a person plays for it (`two`), else "Datorn". */
export function sideWord(t: number, seat: number, two: boolean, mates = false): string {
    if (t === seat) return two && !mates ? 'Du' : 'Ditt lag';
    return two ? 'Motståndarna' : 'Datorn';
}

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
    if (typingIn(target)) return false;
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
