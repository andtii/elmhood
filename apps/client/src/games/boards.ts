// The boards where games start (docs/design/games.md): every tile's games.json, found by path like
// its tile.tsx, so adding a board never touches a shared list. The server reads the same files.
import { boardMax, boardProblem, BOARD_NEAR, MINI_PARS, type Board, type BoardsFile, type GameInfo } from '@elmhood/protocol';

const files = import.meta.glob<BoardsFile>('../../../../town/tiles/*/games.json', { eager: true, import: 'default' });

/** Every board in the town (those the server would refuse left out). */
export const BOARDS: Board[] = Object.values(files).flatMap((f) => f.boards ?? []).filter((b) => boardProblem(b) === '');

/** The nearest board within `near` metres of (x, z), or null. */
export function boardNear(x: number, z: number, near = BOARD_NEAR, boards: Board[] = BOARDS): Board | null {
    let best: Board | null = null, bd = near;
    for (const b of boards) {
        const d = Math.hypot(b.x - x, b.z - z);
        if (d <= bd) { bd = d; best = b; }
    }
    return best;
}

/** The game waiting for players at a board, if there is one with room. */
export function waitingAt(board: Board, games: GameInfo[]): GameInfo | null {
    return games.find((g) => g.board === board.id && g.phase === 'lobby' && g.players.length < boardMax(board.kind)) ?? null;
}

/** Whether `g` is being played at a table (pool, shuffleboard, pingis, basket's hoop): its score has the top of the screen. */
export const atTable = (g: GameInfo | null, boards: Board[] = BOARDS): boolean =>
    !!g && (g.phase === 'playing' || g.phase === 'counting') && boards.some((b) => b.id === g.board && !!b.table);

/** A game's sign on its prompt and marker. */
export const boardIcon = (b: Board) => (b.kind === 'kurragomma' ? '🙈' : b.kind === 'minigolf' ? '⛳' : b.kind === 'innebandy' ? '🏑' : b.kind === 'fotboll' ? '⚽' : b.kind === 'hockey' ? '🏒' : b.kind === 'badminton' ? '🏸' : b.kind === 'pool' ? '🎱' : b.kind === 'shuffleboard' ? '🥌' : b.kind === 'bowling' ? '🎳' : b.kind === 'pingis' ? '🏓' : b.kind === 'basket' ? '🏀' : b.kind === 'boule' ? '🟤' : '🥏');

/** How many holes the game at board `id` has (0: none): a disc golf course's own, bangolf's 18. */
export function holesAt(id: string, boards: Board[] = BOARDS): number {
    const b = boards.find((x) => x.id === id);
    return !b ? 0 : b.kind === 'minigolf' ? MINI_PARS.length : b.holes?.length ?? 0;
}

/** What the game is called on a prompt or a marker. */
export const gameName = (b: Board) => b.name;
