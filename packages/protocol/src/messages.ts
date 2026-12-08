// Wire protocol: one JSON object per WebSocket text message.
// Entity-based so players, player-driven vehicles and server NPCs (traffic) share one path.
//
// Mirrored in server/src/protocol.velt: keep both in step.

import type { ClaimMsg, BodiesMsg, ReleaseMsg, BodiesOutMsg, OwnMsg, DenyMsg } from './bodies.ts';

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
};

/** `look`: the player's figure (Kuller CharacterLook, short code: apps/client/src/kuller/lookCode.ts), "" if unknown. */
export type Entity = EntityState & { id: number; name: string; look?: string };

/** Longest look code the server accepts. */
export const MAX_LOOK = 16;

export type ClientMessage =
  | { type: 'hello'; name: string; version: number; look?: string }
  | { type: 'look'; look: string }                   // the player changed their figure
  | { type: 'state'; state: EntityState }
  | { type: 'teleport'; state: EntityState }        // a jump (address search): skips the speed check, rate-limited
  | ClaimMsg | BodiesMsg | ReleaseMsg               // loose physics bodies (bodies.ts)
  | { type: 'bye' };

export type ServerMessage =
  | { type: 'welcome'; id: number; tickHz: number }
  | { type: 'snapshot'; t: number; entities: Entity[] }   // everything within your interest area
  | BodiesOutMsg | OwnMsg | DenyMsg                 // loose physics bodies (bodies.ts)
  | { type: 'error'; message: string };
