// Games at a board (docs/design/games.md, AGENTS.md section 36): a tile declares its boards in
// town/tiles/<id>/games.json; the client finds them by path, and the server reads them at start
// from --town. Players near a board open a game there or join the one waiting; the server decides
// who is in which game (server/src/boardgames.velt). Kurragömma, which starts anywhere, is the
// other kind (server/src/hideseek.velt).
//
// Written as plain TypeScript that the Velt server compiles too (like chat.ts).
import type { SavedMatch } from './match.ts';
import { courtProblem, type Court } from './court.ts';
import { holesProblem, type CourseHole, type GolfWind } from './discgolf.ts';
import { MINI_PLAYERS } from './minigolf.ts';
import { POOL_PLAYERS } from './pool.ts';
import { SHUF_PLAYERS } from './shuffle.ts';
import { BK_PLAYERS } from './basket.ts';
import { BOWL_PLAYERS } from './bowling.ts';
import { BOULE_PLAYERS } from './boule.ts';

/** Which game. */
export type GameKind = 'kurragomma' | 'discgolf' | 'minigolf' | 'innebandy' | 'fotboll' | 'hockey' | 'badminton' | 'pool' | 'shuffleboard' | 'pingis' | 'basket' | 'bowling' | 'boule' | 'basketmatch';

/** A board: where a game starts. `id` is unique in the town; x, z world metres. Kurragömma's is
 *  only its sign: the place in town whose prompt opens its lobby (its games start where the host
 *  stands, server/src/hideseek.velt); disc golf's is where its games are made. A disc golf
 *  course's board lists its holes (discgolf.ts) and may say how sheltered it is from the wind
 *  (`wind`, the share of the town's wind on the course; WIND_SHELTER when it doesn't). A bangolf
 *  board (minigolf.ts) stands by its course's door: the holes are the course's own (its tile's
 *  minigolf.ts), the same 18 everywhere (or the summer course's nine: the round's mode). */
export type Board = { id: string; kind: GameKind; name: string; x: number; z: number; holes?: CourseHole[]; wind?: number; court?: Court; table?: BoardTable };

/** A table a game is played at (pool, shuffleboard, pingis; a bowling lane, `length` from the foul
 *  line's end of the approach to the pit, its head at the foul line; a boule court, its boards' outer size): its middle (x, z world metres), the floor under it (y, a
 *  room's floor rather than the ground), its long axis along (sin yaw, cos yaw) from the end one
 *  plays from (the head), and its outer size (m); the cloth's colour ('#rrggbb', green when not
 *  given). A table in a hall (its tile's halls.ts) names it, `hall` its id: then it stands on that
 *  hall's floor, wherever that is, and y is only what counts until the hall's tile is loaded. The
 *  game draws the table, its lamps and what is on it; the room leaves the place clear. Basket's
 *  `table` is the half court in a hall: the head is the middle line, the hoop at the far end. */
export type BoardTable = { x: number; y: number; z: number; yaw: number; length: number; width: number; cloth?: string; hall?: string; rack?: BallRack };

/** Where a bowling lane's balls are picked (its ball return, or the hall's rack): a point on the
 *  floor (x, z world metres) and the way its front faces (yaw, as a table's). */
export type BallRack = { x: number; z: number; yaw: number };

/** What a tile's games.json holds. */
export type BoardsFile = { boards: Board[] };

/** How near (m) a board the client offers to open or join its game... */
export const BOARD_NEAR = 8;
/** ...and the server lets you: people move while a message travels. */
export const BOARD_RANGE = 14;
/** A player waiting for the start who walks this far (m) from the board leaves the lobby. */
export const BOARD_LEAVE = 40;
/** ...and one at a table (pool, shuffleboard) who stays that far away this long (ms) leaves the game. */
export const BOARD_GONE_MS = 30000;
/** A lobby nobody starts goes away after this many ms. */
export const BOARD_LOBBY_MS = 600000;
/** The host's start counts down this many ms (phase `counting`, `left` the time to go) before play. */
export const BOARD_COUNT_MS = 3000;
/** A finished game stays listed (its result shown) this many ms. */
export const BOARD_OVER_MS = 60000;

/** The games hub (docs/design/games.md, "The games hub"): one open, play or join that makes or
 *  enters a game per player every this many ms; at most this many waiting lobbies at one board and
 *  this many games in the town. */
export const GAME_ACT_MS = 3000, BOARD_LOBBIES = 6, GAMES_MOST = 60;
/** "Spela nu" is taken near the board or the first hole's tee (m; the client jumps there first); a
 *  round being played is joined within this far of its board, a tee of its course or one of its players. */
export const JOIN_NEAR = 40;

/** A player who drops out of a game (a reload, a lost connection) keeps their seat this many ms:
 *  coming back as the same player (the same pid; in dev mode the same name) puts them back in it,
 *  the same hole, strokes and lie. Meanwhile a round goes on without them (their turn is skipped). */
export const SEAT_HOLD_MS = 120000;
/** ...but the seeker of a kurragömma being played this many: nobody is found meanwhile, and the round's clock runs on. Then the hiders have won. */
export const SEEKER_HOLD_MS = 15000;

/** A player of a saved round (`GamesSave`): who by their seat (the pid; in dev mode `~` and the
 *  name), never a connection id, which a restarted server hands out anew. `late`: joined while the
 *  round was played, on the card from the next hole. */
export type SavedGolfer = { seat: string; name: string; strokes: number[]; x: number; y: number; z: number; done: boolean; late: boolean };

/** A disc golf round being played, as the game server saves it: the hole, whose turn (a seat),
 *  the hole's wind if known, the course's shelter and every player. A disc in the air when it was
 *  saved is not: its stroke isn't counted and its thrower throws again from the lie. */
export type SavedRound = { board: string; host: string; hostName: string; hole: number; turn: string; wind: GolfWind | null; shelter: number; players: SavedGolfer[] };

/** A round of bangolf, or a game at a pool or shuffleboard table, being played: its players by seat
 *  (as SavedGolfer's), and where it is, as its class wrote it (server/src/round.velt `save`): JSON of
 *  its own that nobody else reads. One that can't be read is dropped, not the save. */
export type SavedGame = { kind: GameKind; board: string; host: string; hostName: string; seats: string[]; state: string };

/** The rounds and matches the game server hands the Worker (the `games` order) to keep while it
 *  restarts (a deploy, a new key) and to hand back to the new server (the `restore` order). `at`:
 *  when (ms). `matches` and `games` are missing in a save from a server that had none of them. */
export type GamesSave = { v: number; at: number; rounds: SavedRound[]; matches?: SavedMatch[]; games?: SavedGame[]; results?: GameResult[] };

/** A score the game server itself worked out, for the top lists (scores.ts `SERVER_LISTS`): which
 *  list, whose it is (as their join token says), and when (s). It rides in the `games` order's answer
 *  for RESULT_TOLD_MS, so it is told several times over: the lists keep a player's best, so that does
 *  no harm, and an answer that got lost costs nothing. A server that takes a save back ignores them. */
export type GameResult = { game: string; pid: string; name: string; guest: boolean; score: number; at: number };
export const RESULT_TOLD_MS = 120000;
/** At most this many are held to be told. */
export const RESULTS_MOST = 200;
/** The lists of what the server decides alone: it rolls the ball and shoots the basketball itself. */
export const LIST_BOWLING = 'bowling', LIST_BOWLING_BUMPERS = 'bowling-barnracken', LIST_BASKET = 'basket';

/** A save older than this (ms) is not handed back: its seats would have run out anyway. */
export const SAVE_FRESH_MS = 600000;

/** People in one match of a team game: every outfield player of both sides (the keepers are the
 *  computer's). packages/sports has the same numbers as its rules' `team` × 2 (tested there). */
export function matchSeats(kind: GameKind): number {
  return kind == 'innebandy' || kind == 'basketmatch' ? 6 : kind == 'fotboll' || kind == 'hockey' ? 8 : kind == 'pingis' ? PINGIS_MOST : kind == 'badminton' ? 2 : 0;
}

/** Pingis (AGENTS.md section 56): its games, chosen in the lobby (`mode`), and the places at the
 *  table in each (packages/sports/src/pingis.ts has the same numbers, tested there): singel 2,
 *  dubbel 4, rundpingis 6. Seat s plays at end s % 2. */
export const PINGIS_SINGEL = 0, PINGIS_DUBBEL = 1, PINGIS_RUND = 2, PINGIS_MOST = 6;
export function pingisPlaces(mode: number): number {
  return mode == PINGIS_DUBBEL ? 4 : mode == PINGIS_RUND ? 6 : 2;
}
/** The kind of match the server runs for a pingis game (sports' PINGIS_GAMES). */
export function pingisMatch(mode: number): string {
  return mode == PINGIS_DUBBEL ? 'pingis2' : mode == PINGIS_RUND ? 'rundpingis' : 'pingis';
}
/** The game of a pingis match kind; -1 when it isn't one. */
export function pingisMode(kind: string): number {
  return kind == 'pingis' ? PINGIS_SINGEL : kind == 'pingis2' ? PINGIS_DUBBEL : kind == 'rundpingis' ? PINGIS_RUND : -1;
}
/** The game that fits `people`: singel for two, dubbel for four, rundpingis for more. */
export function pingisFits(mode: number, people: number): number {
  if (people <= pingisPlaces(mode)) {
    return mode;
  }
  return people <= 4 ? PINGIS_DUBBEL : PINGIS_RUND;
}

/** Most players in one game of a kind at a board. */
export function boardMax(kind: GameKind): number {
  return kind == 'discgolf' ? 4 : kind == 'minigolf' ? MINI_PLAYERS : isMatch(kind) ? matchSeats(kind) : kind == 'pool' ? POOL_PLAYERS : kind == 'shuffleboard' ? SHUF_PLAYERS : kind == 'basket' ? BK_PLAYERS : kind == 'bowling' ? BOWL_PLAYERS : kind == 'boule' ? BOULE_PLAYERS : 12;
}

/** A board read from a tile's games.json, or why it is refused. */
export function boardProblem(b: Board): string {
  if (b.id.length == 0 || b.id.length > 40) {
    return 'id: 1..40 characters';
  }
  if (b.kind != 'discgolf' && b.kind != 'kurragomma' && b.kind != 'minigolf' && b.kind != 'innebandy' && b.kind != 'fotboll' && b.kind != 'hockey' && b.kind != 'badminton' && b.kind != 'basketmatch' && b.kind != 'pool' && b.kind != 'shuffleboard' && b.kind != 'pingis' && b.kind != 'basket' && b.kind != 'bowling' && b.kind != 'boule') {
    return `kind: ${b.kind} is not a game`;
  }
  if (b.name.length == 0 || b.name.length > 40) {
    return 'name: 1..40 characters';
  }
  if (!(b.x == b.x && b.x > -1e6 && b.x < 1e6 && b.z == b.z && b.z > -1e6 && b.z < 1e6)) {
    return 'x, z: numbers';
  }
  if (isCourt(b.kind)) {
    const c = b.court;
    return c == null ? 'court: missing' : courtProblem(c);
  }
  if (b.kind == 'pool' || b.kind == 'shuffleboard' || b.kind == 'pingis' || b.kind == 'basket' || b.kind == 'bowling' || b.kind == 'boule') {
    const t = b.table;
    if (t == null) {
      return 'table: a table game needs its table';
    }
    const fin = (v: number) => v == v && v > -1e6 && v < 1e6;
    if (!fin(t.x) || !fin(t.y) || !fin(t.z) || !fin(t.yaw)) {
      return 'table: x, y, z, yaw numbers';
    }
    if (b.kind == 'basket') {
      // the half court: from the middle line to the baseline, and across
      if (!(t.length >= 9 && t.length <= 16) || !(t.width >= 9 && t.width <= 16)) {
        return 'table: a half court, length 9..16 m, width 9..16 m';
      }
    } else if (!(t.length > 1 && t.length < 30) || !(t.width > 0.3 && t.width < 5)) {
      return 'table: x, y, z, yaw numbers, length 1..30 m, width 0.3..5 m';
    }
    const r = t.rack;
    if (r != null && (!fin(r.x) || !fin(r.z) || !fin(r.yaw))) {
      return 'rack: x, z, yaw numbers';
    }
  }
  return b.kind == 'discgolf' ? holesProblem(b.holes ?? []) : '';
}

/** Whether games of `kind` are played on a court (court.ts): the team games, badminton and the basketball match. */
export function isCourt(kind: GameKind): boolean {
  return kind == 'innebandy' || kind == 'fotboll' || kind == 'hockey' || kind == 'badminton' || kind == 'basketmatch';
}

/** Whether the server runs games of `kind` as a match (match.ts). */
export function isMatch(kind: GameKind): boolean {
  return kind == 'innebandy' || kind == 'fotboll' || kind == 'hockey' || kind == 'pingis' || kind == 'badminton' || kind == 'basketmatch';
}

/** Whether only one game at a time is played at a board's place (a table): others wait in the lobby. */
export function oneAtATime(kind: GameKind): boolean {
  return kind == 'pool' || kind == 'shuffleboard' || kind == 'pingis' || kind == 'basket' || kind == 'bowling' || kind == 'boule';
}

/** Whether games of `kind` are made at their board on the server (BoardGames); kurragömma's board
 *  only marks its place in town. */
export function madeAtBoard(kind: GameKind): boolean {
  return kind == 'discgolf' || kind == 'minigolf' || isCourt(kind) || kind == 'pool' || kind == 'shuffleboard' || kind == 'pingis' || kind == 'basket' || kind == 'bowling' || kind == 'boule';
}
