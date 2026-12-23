// Leaving a game while it goes on (games/Leave.tsx): whether to ask first, what the question says,
// and what "Ny frame" does at a table afterwards. Pure, tested (leave.test.ts).
import { BOARD_LEAVE, type GameInfo, type GameKind } from '@elmhood/protocol';

/** Ask first only when somebody else plays (a tap by mistake would end it for them too): alone or
 *  against the computer one leaves at once. A lobby and a finished game never ask. */
export const asksFirst = (g: GameInfo | null, me: number): boolean =>
    !!g && g.phase !== 'lobby' && g.phase !== 'over' && g.players.some((p) => p !== me);

const NOUN: Partial<Record<GameKind, string>> = { kurragomma: 'leken', discgolf: 'rundan', minigolf: 'rundan', pool: 'partiet', shuffleboard: 'partiet', bowling: 'serien', boule: 'partiet', basket: 'spelet' };
const noun = (kind: GameKind) => NOUN[kind] ?? 'matchen';
export const askText = (kind: GameKind): string => `Lämna ${noun(kind)}?`;
/** "Matchen är slut", for what comes after it. */
export const overText = (kind: GameKind): string => `${noun(kind)[0]!.toUpperCase()}${noun(kind).slice(1)} är slut`;

/** A new game at the table just left: sit down with whoever began one there meanwhile (the other
 *  player pressed first), else one of my own. `seats` is the room the server says it has. */
export function againAt(games: GameInfo[], board: string, me: number): { action: 'join'; game: number } | { action: 'play' } {
    const g = games.find((q) => q.board === board && q.phase !== 'over' && q.seats > 0 && !q.players.includes(me));
    return g ? { action: 'join', game: g.id } : { action: 'play' };
}

/** Walked away from the table I play at: the server ends it soon (BOARD_GONE_MS), so say so. */
export const walkedOff = (board: { x: number; z: number } | null, x: number, z: number): boolean =>
    !!board && Math.hypot(board.x - x, board.z - z) > BOARD_LEAVE;
