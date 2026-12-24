// Getting into a game from a full-screen games view (each game's own lobby, GameLobby.tsx; Alla spel,
// Hub.tsx): where a press must happen (a game of your own at once at the game's place, a lobby of your
// own at its board, quick match: bestGroup, joining a group where it is), and the steps of carrying it
// out (the jump, a moment standing, the message). Pure and tested (hub.test.ts); flow.ts carries it out.
import { signal } from 'sigx';
import { bestGroup, BOARD_RANGE, GOLF_REACH, HIDE_JOIN_NEAR, JOIN_NEAR, oneAtATime, type Board, type BoardTable, type CourseHole, type GameAction, type GameInfo, type GameKind } from '@elmhood/protocol';
import { toWorld } from '../pool/frame.ts';
import { load, save } from '../storage.ts';

/** What a press on the hub asks the server for, and where it must happen; `y`, a room's floor to land
 *  on (a pub's table in its cellar), else the ground's. It is asked for each time: pressed from far away,
 *  the floor is known only once the tile it lies in has come. */
export type Goal = { x: number; z: number; yaw: number; near: number; y?: () => number };

/** A table in a room, where it stands now (hall/tables.ts, `tableHere`). */
export type TableNow = () => BoardTable;

/** Facing from (x, z) towards (tx, tz): forward is (−sin yaw, −cos yaw). */
export const yawTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z));

// The mat follows the first stretch of the fairway, including on a dogleg.
export function teeYaw(h: CourseHole) {
    const next = h.via?.[0] ?? h.basket;
    return yawTo(h.tee.x, h.tee.z, next.x, next.z);
}

/** Disc golf's first tee, facing down the fairway (or the board, for a course without holes). */
export function teeGoal(b: Board, table: TableNow | null = null): Goal {
    const h = b.holes?.[0];
    if (!h) return boardGoal(b, table);
    // on the tee itself: within throwing reach, or you'd be left to walk the last few metres
    return { x: h.tee.x, z: h.tee.z, yaw: teeYaw(h), near: GOLF_REACH - 1 };
}

/** The board itself (a lobby there); a game at a table in a room (`table`, where it stands now),
 *  at the table: `tableGoal`. */
export const boardGoal = (b: Board, table: TableNow | null = null): Goal => (table ? tableGoal(table) : { x: b.x, z: b.z, yaw: 0, near: BOARD_RANGE - 4 });

/** How far behind a table's head one stands to play (m): within the tables' reach (pool 1.6, shuffleboard 1.8). */
export const TABLE_STAND = 0.6;

/** A table in a room (pool, shuffleboard): behind its head (where shuffleboard is thrown from), on the
 *  room's floor, facing along it, and near enough to take the cue or a puck. Never the board's point
 *  on the ground: a cellar's floor lies under it, and a jump there lands on the street above. */
export function tableGoal(now: TableNow): Goal {
    const t = now();
    // a bowling lane's: at the ball rack first, facing it (one picks a ball, then walks to the lane)
    if (t.rack) {
        const r = t.rack, fx = r.x + Math.sin(r.yaw) * 0.9, fz = r.z + Math.cos(r.yaw) * 0.9;
        return { x: fx, z: fz, y: () => now().y, yaw: yawTo(fx, fz, r.x, r.z), near: 2 };
    }
    const [x, z] = toWorld(t, 0, -t.length / 2 - TABLE_STAND);
    return { x, z, y: () => now().y, yaw: yawTo(x, z, t.x, t.z), near: 1 };
}

/** Where to join group `g`: its board while it waits; the tee of the hole it plays (you play it, or
 *  watch it and take the next); kurragömma's host, where they stand (`hostAt`), or null unknown. */
export function groupGoal(g: GameInfo, b: Board | undefined, hostAt: { x: number; z: number } | null, table: TableNow | null = null): Goal | null {
    if (g.kind === 'kurragomma') return hostAt ? { x: hostAt.x, z: hostAt.z, yaw: 0, near: HIDE_JOIN_NEAR - 3 } : null;
    if (!b) return null;
    if (g.phase === 'lobby') return boardGoal(b, table);
    const h = b.holes?.[Math.max(0, g.hole)];
    return h ? { x: h.tee.x, z: h.tee.z, yaw: teeYaw(h), near: JOIN_NEAR - 10 } : boardGoal(b, table);
}

/** Already near enough for `goal` (no jump): on its floor too, when it has one (`y`: not on the street over a cellar). */
export const within = (goal: Goal, x: number, z: number, y?: number) =>
    Math.hypot(goal.x - x, goal.z - z) <= goal.near && (goal.y == null || y == null || Math.abs(goal.y() - y) < 1.2);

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

/** Which board a press for `kind` is for: the nearest, but where one game at a time is played (a lane,
 *  a table) the nearest nobody plays at, so nobody is sent to a taken lane beside a free one. `asked`:
 *  the one somebody stands at: that one, or while it is taken a free one beside it in the same room. */
export function freeBoard(kind: GameKind, x: number, z: number, boards: Board[], games: GameInfo[], asked?: Board | null): Board | null {
    const free = (b: Board) => !oneAtATime(b.kind) || !games.some((g) => g.board === b.id && (g.phase === 'counting' || g.phase === 'playing'));
    if (asked) {
        if (free(asked)) return asked;
        const hall = asked.table?.hall;
        return (hall && nearestBoard(kind, asked.x, asked.z, boards.filter((b) => b.table?.hall === hall && free(b)))) || asked;
    }
    return nearestBoard(kind, x, z, boards.filter(free)) ?? nearestBoard(kind, x, z, boards);
}

/** How many play `kind` now (in a game that isn't over). */
export const playersIn = (games: GameInfo[], kind: GameKind) =>
    games.reduce((n, g) => n + (g.kind === kind && g.phase !== 'over' ? g.players.length : 0), 0);

/** What "Gå med" says on a group: with a seat, the way in; without, why not. */
export function joinWord(g: GameInfo): string {
    if (g.seats <= 0) return g.phase === 'lobby' ? 'Full' : 'Pågår';
    if (g.kind !== 'kurragomma' && g.phase !== 'lobby' && g.phase !== 'counting') return 'Hoppa in';
    return 'Gå med';
}

/** Quick match for `kind`, as the hub does it: the group to join, else null (then "Spela nu"). */
export const quickMatch = (games: GameInfo[], kind: GameKind, me: number) => bestGroup(games, kind, me);

/** Where to go after a game: back to the hub, or stay in town (remembered on this device). */
export type After = 'hub' | 'town';
const AFTER_KEY = 'elmhood:after-game';

/** An action on its way: the jump, then the message, then into the game. */
export type Pending = {
    action: GameAction; kind: GameKind; board?: string; game?: number; mode?: number; goal: Goal | null;
    /** performance.now(): when it began, when the jump went out (0: none), when we stood there, when it was sent */
    began: number; jumped: number; there: number; sent: number;
};

export const hub = signal({
    open: false,
    /** its page Topplistor (TopLists.tsx) */
    lists: false,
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
export function nextStep(p: Pending, now: number, x: number, z: number, travelling: boolean, y?: number): 'jump' | 'wait' | 'send' | 'late' {
    if (now - p.began > PENDING_MS) return 'late';
    if (p.sent) return 'wait';
    if (!p.goal || (within(p.goal, x, z, y) && !travelling)) {
        if (!p.jumped) return 'send';                                    // already there
        return p.there && now - p.there >= SETTLE_MS ? 'send' : 'wait';
    }
    return p.jumped ? 'wait' : 'jump';
}
