// Each game's own lobby (GameLobby.tsx draws it): a full-screen view with the game's art and colours,
// what you play on (a course and its wind, the rules), the sessions of that game going on now, and the
// ways in. A game declares a `GameLobbyDef` and registers it; everything else (the sessions, joining,
// the waiting room with its seats and invites, keys, gamepad) is shared, so the next game gets a
// lobby of its own by writing its art and its info. Pure but for the signal: tested in lobbyScreen.test.ts.
import { signal } from 'sigx';
import type { Board, CharacterLook, GameInfo, GameKind } from '@elmhood/protocol';
import type { LobbySpec } from './lobbyRules.ts';

/** A game's colours: the screen's background, its panels, the accent (main button) and the text on it. */
export type LobbyTheme = { bg: string; panel: string; accent: string; accentInk: string; accentEdge: string; ink: string };

export type GameLobbyDef = {
    kind: GameKind;
    title: string;
    /** a line under the title */
    tagline: string;
    theme: LobbyTheme;
    /** the picture across the top: the game's own art, with these figures in it. The title and the
     *  tagline lie over its top left, so it draws no words of its own across the top (the tagline
     *  says them), and figures that stand at its left get the class `gl-folk-l`, those at its right `gl-folk-r`:
     *  on a phone held sideways the header is low, and both stand at the right, left of ✕ (gamelobby.css). */
    Art: (p: { looks: CharacterLook[] }) => unknown;
    /** what you play on: a course map and the wind, the rules */
    Info: (p: { board: Board | null }) => unknown;
    /** the waiting room's words and seats */
    spec: (board: Board | null) => LobbySpec;
    /** the buttons: a game of your own at once ('' for none: a game that needs others), a lobby of
     *  your own, quick match */
    words: { solo: string; host: string; quick: string; session: string; none: string };
    /** how many may play one session */
    most: number;
    /** more of the waiting room, under its seats (a team game's sides) */
    Room?: (p: { g: GameInfo }) => unknown;
};

const defs = new Map<GameKind, GameLobbyDef>();
export function registerLobby(d: GameLobbyDef) { defs.set(d.kind, d); }
export const lobbyDef = (k: GameKind) => defs.get(k) ?? null;
export const lobbyDefs = () => [...defs.values()];

export const lobbyScreen = signal({
    open: false,
    kind: 'discgolf' as GameKind,
    /** the board it was opened for ('' : the nearest of its kind) */
    board: '',
    /** the friends list in the waiting room is open */
    inviting: false,
    /** invited this time (pids): "Inbjuden" on them */
    invited: [] as string[],
});

/** The sessions of a game to list: of `kind` (at `board` when given), not over; those with a free
 *  seat first, then waiting ones, then the fuller, then the older. Never more than `most`. */
export function sessionsOf(games: GameInfo[], kind: GameKind, board: string, most = 8): GameInfo[] {
    return games.filter((g) => g.kind === kind && g.phase !== 'over' && (!board || g.board === board))
        .sort((a, b) => (b.seats > 0 ? 1 : 0) - (a.seats > 0 ? 1 : 0) || (a.phase === 'lobby' ? 0 : 1) - (b.phase === 'lobby' ? 0 : 1) || b.players.length - a.players.length || a.id - b.id)
        .slice(0, most);
}

/** A session's state in a few words: "Väntar på spelare", "Börjar", "Hål 4 av 9", "Räknar", "Letar". */
export function sessionState(g: GameInfo, holes: number): string {
    if (g.phase === 'lobby') return 'Väntar på spelare';
    if (g.phase === 'counting') return g.kind === 'kurragomma' ? 'Räknar' : 'Börjar';
    if (g.kind === 'discgolf' || g.kind === 'minigolf') return holes > 0 ? `Hål ${g.hole + 1} av ${holes}` : `Hål ${g.hole + 1}`;
    return g.phase === 'seeking' ? 'Letar' : 'Pågår';
}

/** The compass point the wind comes from (degrees, meteorological), in Swedish: "N", "SV" ... */
export function windFrom(deg: number): string {
    const names = ['N', 'NO', 'O', 'SO', 'S', 'SV', 'V', 'NV'];
    return names[Math.round((((deg % 360) + 360) % 360) / 45) % 8]!;
}

/** "Lugnt", "Svag vind", "Måttlig vind", "Frisk vind", "Hård vind" by m/s (SMHI's words). */
export function windWord(ms: number): string {
    return ms < 0.3 ? 'Lugnt' : ms < 3.4 ? 'Svag vind' : ms < 8 ? 'Måttlig vind' : ms < 14 ? 'Frisk vind' : 'Hård vind';
}

/** A course's holes as drawn on its little map: each hole's line (tee, bends, basket) in a box of
 *  `w` × `h` px with `pad` around, north up (−z up, +x right), the same scale both ways. */
export function courseMap(holes: { tee: { x: number; z: number }; basket: { x: number; z: number }; via?: { x: number; z: number }[] }[], w: number, h: number, pad: number): { n: number; pts: [number, number][] }[] {
    const all = holes.flatMap((x) => [x.tee, ...(x.via ?? []), x.basket]);
    if (!all.length) return [];
    const x0 = Math.min(...all.map((p) => p.x)), x1 = Math.max(...all.map((p) => p.x));
    const z0 = Math.min(...all.map((p) => p.z)), z1 = Math.max(...all.map((p) => p.z));
    const s = Math.min((w - 2 * pad) / Math.max(1, x1 - x0), (h - 2 * pad) / Math.max(1, z1 - z0));
    const ox = (w - (x1 - x0) * s) / 2, oz = (h - (z1 - z0) * s) / 2;
    return holes.map((x, i) => ({
        n: i + 1,
        pts: [x.tee, ...(x.via ?? []), x.basket].map((p) => [+(ox + (p.x - x0) * s).toFixed(1), +(oz + (p.z - z0) * s).toFixed(1)] as [number, number]),
    }));
}
