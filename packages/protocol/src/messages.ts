// Wire protocol: one JSON object per WebSocket text message.
// Entity-based so players, player-driven vehicles and server NPCs (traffic) share one path.
//
// Mirrored in server/src/protocol.velt: keep both in step.

import type { ClaimMsg, BodiesMsg, ReleaseMsg, BodiesOutMsg, OwnMsg, DenyMsg } from './bodies.ts';
import type { CarsMsg } from './cars.ts';

export const PROTOCOL_VERSION = 1;
export const TICK_HZ = 15;

export type EntityKind = 'player' | 'vehicle' | 'npc';

/** What a client reports about the entity it controls. */
export type EntityState = {
  kind: EntityKind;
  x: number; y: number; z: number;     // world metres
  yaw: number;                          // radians, 0 = facing -z (north)
  vx: number; vy: number; vz: number;   // m/s, for extrapolation (matters for cars)
  anim: string;                         // 'idle' | 'walk' | 'run' | 'drive' ...
  /** Voice chat: the player is speaking right now (their own mic level meter hears them). Sent
   *  only while true; listeners show the speech bubble from it even when no audio reaches them. */
  talk?: boolean;
};

/** `look`: the player's figure (Kuller CharacterLook, short code: apps/client/src/kuller/lookCode.ts), "" if unknown. */
export type Entity = EntityState & { id: number; name: string; look?: string };

/** Longest look code the server accepts. */
export const MAX_LOOK = 16;

/** A game of kurragömma (server/src/hideseek.velt). `left`: ms until the phase ends (0 in the lobby). */
export type GameInfo = {
  id: number; host: number; hostName: string;
  phase: 'lobby' | 'counting' | 'seeking' | 'over';
  players: number[]; seeker: number; found: number[];
  left: number; winner: '' | 'seeker' | 'hiders';
};
export type GameAction = 'create' | 'join' | 'start' | 'found' | 'leave';

export type ClientMessage =
  | { type: 'hello'; name: string; version: number; look?: string }
  | { type: 'look'; look: string }                   // the player changed their figure
  | { type: 'state'; state: EntityState }
  | { type: 'teleport'; state: EntityState }        // a jump (address search): skips the speed check, rate-limited
  | { type: 'game'; action: GameAction; game?: number; target?: number } // kurragömma
  | ClaimMsg | BodiesMsg | ReleaseMsg               // loose physics bodies (bodies.ts)
  | { type: 'signal'; to: number; data: string }    // voice chat: WebRTC signaling for player `to` (voice.ts)
  | { type: 'map'; open: boolean }                  // the town map is open: send the roster (1 Hz) until closed
  | { type: 'bye' };

/** One player on the town map: where they are, rounded to a metre. `look` as in Entity. */
export type RosterPlayer = { id: number; name: string; look: string; x: number; z: number };
/** Every player in the town, about once a second, only to clients with the map open. `hidden`:
 *  you are in a running round of kurragömma, so the list holds only you. Players in a running
 *  round are left out of everyone else's list. */
export type RosterMsg = { type: 'roster'; players: RosterPlayer[]; hidden: boolean };

export type ServerMessage =
  | { type: 'welcome'; id: number; tickHz: number; roads?: number }  // roads: the lane graph's hash (packages/traffic), 0 = no traffic
  | { type: 'snapshot'; t: number; entities: Entity[]; games?: GameInfo[] }   // everything within your interest area, and the games
  | BodiesOutMsg | OwnMsg | DenyMsg                 // loose physics bodies (bodies.ts)
  | CarsMsg                                         // car traffic near you (cars.ts)
  | { type: 'signal'; from: number; data: string }        // relayed from player `from`, verbatim
  | RosterMsg                                       // the town map: every player (only while your map is open)
  | { type: 'error'; message: string };
