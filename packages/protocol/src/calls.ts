// Group calls between friends (docs/design/friends.md, stage 2): what the server and the client
// both know. A call is voice between its members only, wherever they are, over the same
// peer-to-peer mesh as the voice of those standing near (apps/client/src/voice/), with the TURN
// relay when no direct path is found. The server (server/src/calls.velt) keeps who is in which
// call and lets their signaling through across town; nothing of what is said passes it.

/**
 * At most this many in a call, those being rung counted. Every member sends its voice to every
 * other (no server mixing): with 6 a phone keeps 5 connections and sends 5 Opus streams (~32
 * kbit/s each, ~160 kbit/s up), which a mid-range phone on mobile data carries; at 8 older phones
 * start to crackle and the relay's traffic doubles. The voice of those standing near stops at 8.
 */
export const CALL_MOST = 6;
/** A ring nobody answers stops after this long (ms). */
export const RING_MS = 30_000;
/** Whoever's connection breaks in the middle of a call (another network, the page loaded anew) keeps their place in it this long (ms). */
export const CALL_HOLD_MS = 30_000;
/** How loud a call member is, whatever the distance (0..1; voice/gain.ts gives those near 1 within 2 m). */
export const CALL_GAIN = 0.9;

/** ring: ring a friend (`to`, a public id) into our call, or a new one; answer / decline: a ring
 *  (`call`); leave: our call. */
export type CallAction = 'ring' | 'answer' | 'decline' | 'leave';

/** Our call as it is now: its members (connection ids, us among them), their names, and the public ids being rung;
 *  call -1: none (it ended, or we left). `away`: the members whose connection broke, their place kept (CALL_HOLD_MS). */
export type CallState = { type: 'call'; call: number; members: number[]; names: string[]; ringing: string[]; away?: number[] };
/** We are rung into call `call` by `sender` (a public id), with `size` in it. */
export type RingMsg = { type: 'ring'; call: number; sender: string; senderName: string; size: number };
