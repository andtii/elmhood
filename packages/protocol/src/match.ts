// A realtime match on the game engine (docs/design/game-engine.md), whichever game it is: one
// family of messages. The server runs the match; a page sends what it holds and draws the frames.
// Who plays is the game's lobby (games.ts). Plain TypeScript that the Velt server compiles too.

/** pad: what we hold now (`n`: its number, counted from 1 since we came; `d`: gamekit's padText);
 *  rest: our page is hidden, so the computer plays for us and no frames come; back: it is shown again. */
export type MatchAction = 'pad' | 'rest' | 'back';

/** Client -> server. */
export type MatchMsg = { type: 'match'; act: MatchAction; n?: number; d?: string };

/** Server -> client. seats: who sits where (client ids, 0 nobody) and whether they are here, when
 *  that changes, with the game's kind and numbers (GameDef.make's `opts`); it comes before the
 *  first frame. frame: `d` is gamekit's Table.frame. end: the score, side by side. */
export type MatchOutMsg = { type: 'match'; act: 'seats' | 'frame' | 'end'; game: number; d: string; kind?: string; opts?: number[]; who?: number[]; here?: boolean[] };

/** Pads a second from one player: a burst of this many, then this many a second. */
export const PAD_RATE = 90;
/** Matches at once when the server isn't told otherwise (`--matches`). */
export const MATCHES_MOST = 2;

/** A match as it is saved over a restart of the server (games.ts, GamesSave): its board, the seats'
 *  players (as GamesSave's; '' nobody), and its state (gamekit's Play.pack). */
export type SavedMatch = { board: string; kind: string; host: string; hostName: string; seats: string[]; state: number[] };
