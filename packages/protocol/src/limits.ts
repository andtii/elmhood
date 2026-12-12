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
