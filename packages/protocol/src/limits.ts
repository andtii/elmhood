// Numbers the server enforces and the client works by, in one place. (Those of one feature live
// with it: bodies.ts, chat.ts, bikes.ts.)
//
// Written as plain TypeScript that the Velt server compiles too.

/** Longest name, in characters. */
export const NAME_MAX = 20;
/** Longest look code the server accepts. */
export const MAX_LOOK = 16;
/** Largest voice signal (`data` of a 'signal' message) the server relays, in characters. */
export const MAX_SIGNAL = 16384;
/** A player may jump (a 'teleport' message) once in this many ms. */
export const JUMP_EVERY = 1000;

/** How a player moves: walking and running (m/s), the take-off of a jump (m/s) and what pulls them down
 *  again (m/s²: a little more than g, game feel), and on a bicycle at an easy pace (m/s). */
export const WALK_SPEED = 3;
export const RUN_SPEED = 7;
export const JUMP_SPEED = 5.3;
export const PLAYER_GRAVITY = 9.81 * 1.6;
export const BIKE_CRUISE = 9.5;

/** Kurragömma: how many may play in one game. */
export const HIDE_MAX = 12;
/** Kurragömma: how near (m) a waiting host the client offers to join... */
export const HIDE_JOIN_NEAR = 8;
/** ...and the server lets you: people move while a message travels. */
export const HIDE_JOIN_RANGE = 20;
/** How near (m) the seeker's client says it has found somebody... */
export const HIDE_FIND_NEAR = 2.5;
/** ...and the server believes it. */
export const HIDE_FIND_RANGE = 4;

/** Blocking (docs/design/accounts-and-profiles.md 7.2): at most this many players blocked or muted by
 *  one player, and `block` / `unblock` messages a connection may send a minute (each carries a list). */
export const BLOCKS_MOST = 500;
export const BLOCKS_A_MINUTE = 30;

/** Nobody who is in town is silent for this long (ms; a page tells something every few seconds, a hidden one too: stateSend.ts): their line is dead, and
 *  they are out of town as when it closes, their seat in a game held (games.ts, SEAT_HOLD_MS). */
export const LINE_DEAD_MS = 30000;

/** Whoever's connection breaks (another network, the page loaded anew) keeps their place in a group call and at an arcade machine this
 *  long (ms): there the others stand and wait. (A seat in a game longer: games.ts.) */
export const BRIEF_HOLD_MS = 30000;
