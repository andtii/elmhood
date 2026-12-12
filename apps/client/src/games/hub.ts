// The games hub, "Spel" (docs/design/games.md, "The games hub"): every game as a card, its open
// groups, and three ways in that never wait at a board: "Spela nu" (a game of your own at once, at
// the game's place), "Hitta en grupp" (quick match: bestGroup) and "Ny grupp" (a lobby to fill with
// friends). An action that needs you somewhere first jumps you there (the map's jump), then asks the
// server. The rules here are pure and tested (hub.test.ts); Hub.tsx draws them.
import { signal } from 'sigx';
import { boardMax, bestGroup, BOARD_RANGE, GOLF_REACH, HIDE_JOIN_NEAR, HIDE_MAX, JOIN_NEAR, type Board, type GameAction, type GameInfo, type GameKind } from '@elmhood/protocol';
import { load, save } from '../storage.ts';

/** A game on the hub: what its card says. */
export type HubGame = { kind: GameKind; title: string; blurb: string; how: string; most: number };

export const HUB_GAMES: HubGame[] = [
    {
        kind: 'discgolf', title: 'Discgolf', most: boardMax('discgolf'),
        blurb: 'Nio hål genom skogen vid Haganäs. Kasta från utkastet, minst antal kast vinner.',
        how: 'Ensam eller upp till fyra. Andra kan hoppa in från nästa hål.',
    },
    {
        kind: 'kurragomma', title: 'Kurragömma', most: HIDE_MAX,
        blurb: 'En räknar, de andra gömmer sig i stan. Hittar hen alla innan tiden är ute?',
        how: `Minst två, högst ${HIDE_MAX}. Startar där värden står.`,
    },
];

/** What a press on the hub asks the server for, and where it must happen. */
export type Goal = { x: number; z: number; yaw: number; near: number };

/** Facing from (x, z) towards (tx, tz): forward is (−sin yaw, −cos yaw). */
export const yawTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z));

/** Disc golf's first tee, facing its basket (or the board, for a course without holes). */
export function teeGoal(b: Board): Goal {
    const h = b.holes?.[0];
    if (!h) return boardGoal(b);
    // on the tee itself: within throwing reach, or you'd be left to walk the last few metres
    return { x: h.tee.x, z: h.tee.z, yaw: yawTo(h.tee.x, h.tee.z, h.basket.x, h.basket.z), near: GOLF_REACH - 1 };
}

/** The board itself (a lobby there). */
export const boardGoal = (b: Board): Goal => ({ x: b.x, z: b.z, yaw: 0, near: BOARD_RANGE - 4 });

/** Where to join group `g`: its board while it waits; the tee of the hole it plays (you play it, or
 *  watch it and take the next); kurragömma's host, where they stand (`hostAt`), or null unknown. */
export function groupGoal(g: GameInfo, b: Board | undefined, hostAt: { x: number; z: number } | null): Goal | null {
    if (g.kind === 'kurragomma') return hostAt ? { x: hostAt.x, z: hostAt.z, yaw: 0, near: HIDE_JOIN_NEAR - 3 } : null;
    if (!b) return null;
    if (g.phase === 'lobby') return boardGoal(b);
    const h = b.holes?.[Math.max(0, g.hole)];
    return h ? { x: h.tee.x, z: h.tee.z, yaw: yawTo(h.tee.x, h.tee.z, h.basket.x, h.basket.z), near: JOIN_NEAR - 10 } : boardGoal(b);
}

/** Already near enough for `goal` (no jump). */
export const within = (goal: Goal, x: number, z: number) => Math.hypot(goal.x - x, goal.z - z) <= goal.near;

/** The board of `kind` nearest to (x, z). */
export function nearestBoard(kind: GameKind, x: number, z: number, boards: Board[]): Board | null {
    let best: Board | null = null, bd = Infinity;
    for (const b of boards) {
        if (b.kind !== kind) continue;
        const d = Math.hypot(b.x - x, b.z - z);
        if (d < bd) { bd = d; best = b; }
    }
    return best;
}

/** The groups of `kind` to show: not over, those you can join first, then the fuller ones. */
export function groupsOf(games: GameInfo[], kind: GameKind): GameInfo[] {
    return games.filter((g) => g.kind === kind && g.phase !== 'over')
        .sort((a, b) => (b.seats > 0 ? 1 : 0) - (a.seats > 0 ? 1 : 0) || (a.phase === 'lobby' ? 0 : 1) - (b.phase === 'lobby' ? 0 : 1) || b.players.length - a.players.length || a.id - b.id);
}

/** How many play `kind` now (in a game that isn't over). */
export const playersIn = (games: GameInfo[], kind: GameKind) =>
    games.reduce((n, g) => n + (g.kind === kind && g.phase !== 'over' ? g.players.length : 0), 0);

/** A group's line: "Väntar · 2 av 4", "Hål 3 · 3 av 4", "Räknar", "Letar". */
export function groupLine(g: GameInfo, most: number): string {
    const count = `${g.players.length} av ${most}`;
    if (g.phase === 'lobby') return `Väntar · ${count}`;
    if (g.phase === 'counting') return `Börjar · ${count}`;
    if (g.kind === 'discgolf') return `Hål ${g.hole + 1} · ${count}`;
    return g.phase === 'seeking' ? `Letar · ${count}` : count;
}

/** What "Gå med" says on a group: with a seat, the way in; without, why not. */
export function joinWord(g: GameInfo): string {
    if (g.seats <= 0) return g.phase === 'lobby' ? 'Full' : 'Pågår';
    if (g.kind === 'discgolf' && g.phase !== 'lobby' && g.phase !== 'counting') return 'Hoppa in';
    return 'Gå med';
}

/** Quick match for `kind`, as the hub does it: the group to join, else null (then "Spela nu"). */
export const quickMatch = (games: GameInfo[], kind: GameKind, me: number) => bestGroup(games, kind, me);

/** Where to go after a game: back to the hub, or stay in town (remembered on this device). */
export type After = 'hub' | 'town';
const AFTER_KEY = 'elmhood:after-game';

/** An action on its way: the jump, then the message, then into the game. */
export type Pending = {
    action: GameAction; kind: GameKind; board?: string; game?: number; goal: Goal | null;
    /** performance.now(): when it began, when the jump went out (0: none), when we stood there, when it was sent */
    began: number; jumped: number; there: number; sent: number;
};

export const hub = signal({
    open: false,
    /** the card in front (from a board: that board's game) */
    focus: 'discgolf' as GameKind,
    /** the press being carried out, or null */
    pending: null as Pending | null,
    /** a short message (no group open, the server said no, the jump failed) */
    note: '',
    after: (load(AFTER_KEY) === 'hub' ? 'hub' : 'town') as After,
});

export function setAfter(a: After) {
    hub.after = a;
    save(AFTER_KEY, a);
}

/** How long to stand where the jump landed before asking (the server must have our new place), and
 *  how long a press may take in all. */
export const SETTLE_MS = 700, PENDING_MS = 20000;

/** The next step of a press: 'jump' (go there), 'wait', 'send' (ask the server), 'late' (gave up). */
export function nextStep(p: Pending, now: number, x: number, z: number, travelling: boolean): 'jump' | 'wait' | 'send' | 'late' {
    if (now - p.began > PENDING_MS) return 'late';
    if (p.sent) return 'wait';
    if (!p.goal || (within(p.goal, x, z) && !travelling)) {
        if (!p.jumped) return 'send';                                    // already there
        return p.there && now - p.there >= SETTLE_MS ? 'send' : 'wait';
    }
    return p.jumped ? 'wait' : 'jump';
}
