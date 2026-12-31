// Wire protocol: one JSON object per WebSocket text message.
// Entity-based so players, player-driven vehicles and server NPCs (traffic) share one path.
//
// The only definition of the messages: the Velt server compiles this file too
// (server/src/protocol.velt), so keep it to types and constants Velt understands. Ids are whole
// numbers; the server refuses others.

import type { Aboard } from './aboard.ts';
import type { CallAction, CallState, RingMsg } from './calls.ts';
import type { ClaimMsg, BodiesMsg, ReleaseMsg, BodiesOutMsg, OwnMsg, DenyMsg } from './bodies.ts';
import type { QueueRoom } from './buses.ts';
import type { FireMsg, FiresMsg } from './fires.ts';
import type { AreaRoads, CarsMsg } from './cars.ts';
import type { BikeMsg, BikesMsg, RideMsg, RideOutMsg } from './bikes.ts';
import type { GameKind } from './games.ts';
import type { GolfMsg, GolfCardMsg } from './discgolf.ts';
import type { MiniMsg, MiniCardMsg } from './minigolf.ts';
import type { MatchMsg, MatchOutMsg } from './match.ts';
import type { PoolMsg, PoolCardMsg } from './pool.ts';
import type { ShufMsg, ShufCardMsg } from './shuffle.ts';
import type { BkMsg, BkCardMsg } from './basket.ts';
import type { BowlMsg, BowlCardMsg } from './bowling.ts';
import type { BouleMsg, BouleCardMsg } from './boule.ts';
import type { ArcadeMsg, ArcadeOutMsg } from './arcade.ts';

export const PROTOCOL_VERSION = 7;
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
  /** In a train: which, and where in it (aboard.ts). Their x, y, z are their place in the world all the same. */
  aboard?: Aboard;
  /** Sitting on a seat in a room: its name ('room/<hall>/<n>', roomSeat.ts); whose it is the server settles. */
  seat?: string;
  /** A costume over the figure: one playerCostume (costume.ts) lets through. */
  costume?: string;
  /** In Liatorp Adventures: the player's level there (adventure.ts). Sent only while in it. */
  adv?: number;
  /** A lit flashlight in the hand. Sent only while it shines. */
  torch?: boolean;
  /** Riding Paradisfjället with the others: where on the mountain, and how (ride.ts). Sent only while one does. */
  ride?: string;
};

/** Where an entity is, up to 15 times a second. Who it is comes once, in a Peer.
 *  `at`: when its page's latest state was read, on the snapshot's clock (`t`): the same one again says nothing new. */
export type Entity = EntityState & { id: number; at?: number };

/**
 * Who an entity is: in the first snapshot that shows it to a client, and again after a change (a
 * new look). `pid`: the player's public id, stable across visits ("" when the server runs without
 * a join key, in dev). `name`: unique among the players online ("Anna 2" on a clash). `look`: the
 * player's figure (Kuller CharacterLook, short code: apps/client/src/kuller/lookCode.ts), "" if unknown.
 * `test`: one of a load test's players (docs/design/load-test.md): nobody to call or chat with. Only sent when true.
 */
export type Peer = { id: number; pid: string; name: string; guest: boolean; look: string; test?: boolean };

/**
 * A game: kurragömma (server/src/hideseek.velt, `board` '') or a game at a board (games.ts,
 * server/src/boardgames.velt). `left`: ms until the phase ends (0 in the lobby). Kurragömma's
 * phases are lobby, counting, seeking, over; a game at a board's lobby, playing, over.
 */
export type GameInfo = {
  id: number; kind: GameKind; board: string; host: number; hostName: string;
  phase: GamePhase;
  players: number[]; seeker: number; found: number[]; // kurragömma; seeker: -1 in the lobby
  left: number; winner: GameWinner;
  ready: number[];    // a game at a board: who in its lobby has said they are ready (the host is always)
  hole: number;       // disc golf or bangolf being played: the hole (0-based); otherwise -1
  seats: number;      // how many more can join it now (0: nobody; a golf round being played: from the next hole)
  away: number[];     // players who dropped out (a reload, a lost connection): their seat is held SEAT_HOLD_MS (games.ts)
  sides?: number[];   // a team game (games.ts `isMatch`): each player's side (0, 1), in the order of `players`
  mode?: number;      // pingis: which game (games.ts PINGIS_SINGEL, PINGIS_DUBBEL, PINGIS_RUND); boule: every one for themself or teams (boule.ts BOULE_EACH, BOULE_TEAMS); bangolf: which course (minigolf.ts MINI_CELLAR, MINI_SUMMER)
};
export type GamePhase = 'lobby' | 'counting' | 'seeking' | 'playing' | 'over';
export type GameWinner = '' | 'seeker' | 'hiders';
/** create, found: kurragömma; open: open or join the game at `board`, play: start one there at once
 *  (the games hub's "Spela nu"), host: a new lobby of your own there ("Ny grupp"), ready: say you are
 *  ready in its lobby (again: not ready); join (by game id), start, leave: either (a disc golf round
 *  being played is joined from its next hole, a team match at once on a free seat); side: in a team
 *  game's lobby, play for side `target` (0, 1); mode: in pingis's lobby, the host picks the game
 *  `target` (games.ts PINGIS_*), in bangolf's the course (minigolf.ts MINI_SUMMER; play and host take it too). */
export type GameAction = 'create' | 'join' | 'start' | 'found' | 'leave' | 'open' | 'ready' | 'play' | 'host' | 'side' | 'mode';

/** A notice from one player to another anywhere in town (friends.ts): list: something between them
 *  changed (a request, a yes, a removal), so ask the Worker again; invite: come to game `game`
 *  (only to a friend the sender's pass names). */
export type NoticeKind = 'list' | 'invite' | 'group';

export type ClientMessage =
  | { type: 'hello'; version: number; token?: string; name?: string; look?: string } // token: POST /api/join (accounts.ts); name: only counts without a join key (dev)
  | { type: 'look'; token?: string; look?: string }  // the player changed their figure: a fresh token from PUT /api/profile (look only counts without a join key, dev)
  | { type: 'state'; state: EntityState; sent?: number; seen?: number; had?: number }   // sent: from a load test's player, when by its own clock (ms); seen, had: the last snapshot's `ask` and how long we have had it (ms)
  | { type: 'teleport'; state: EntityState }        // a jump (address search): skips the speed check, rate-limited
  | { type: 'game'; action: GameAction; game?: number; target?: number; board?: string } // kurragömma, games at a board
  | ClaimMsg | BodiesMsg | ReleaseMsg               // loose physics bodies (bodies.ts)
  | { type: 'signal'; to: number; data: string }    // voice chat: WebRTC signaling for player `to` (voice.ts)
  | { type: 'map'; open: boolean }                  // the town map is open: send the roster (1 Hz) until closed
  | { type: 'chat'; action: ChatAction; chat?: number; text?: string } // chat with those standing near (chat.ts)
  | BikeMsg                                         // getting on and off a bicycle (bikes.ts)
  | RideMsg                                         // riding along in somebody's taxi (bikes.ts)
  | FireMsg                                         // a fireplace is lit (fires.ts)
  | GolfMsg                                         // disc golf: a throw, where it came to rest (discgolf.ts)
  | MiniMsg                                         // bangolf: a putt, where it stopped (minigolf.ts)
  | MatchMsg                                        // a match the server runs: what we hold (match.ts)
  | PoolMsg                                         // pool: a shot, the computer's strength (pool.ts)
  | BkMsg                                           // basket: a shot, the game, the computer, the team (basket.ts)
  | ShufMsg                                         // shuffleboard: a throw, the computer's strength (shuffle.ts)
  | BowlMsg                                         // bowling: a ball, the computer's strength, two against two (bowling.ts)
  | BouleMsg                                        // boule: a throw, the computer's strength (boule.ts)
  | ArcadeMsg                                       // the arcade's machines for more than one: seats and the relay (arcade.ts)
  | { type: 'friends'; pass: string }              // our friends, signed by the Worker (GET /api/friends): who we may invite
  | { type: 'notice'; to: string; kind: NoticeKind; game?: number } // to the player with public id `to`, wherever they are
  | { type: 'call'; action: CallAction; to?: string; call?: number } // group calls between friends (calls.ts)
  | { type: 'block'; pids: string[] }             // players we block (by public id): no voice, calls or invites between us, either way (limits.ts BLOCKS_*)
  | { type: 'unblock'; pids: string[] }           // no longer blocked
  | { type: 'bye' };

/** A chat between players standing together (server/src/chat.velt): who is in it, by client id. */
export type ChatInfo = { id: number; members: number[] };
export type ChatAction = 'start' | 'join' | 'leave' | 'say';

/** One player on the town map: where they are, rounded to a metre. `look` as in Entity, `test` as in Peer. */
export type RosterPlayer = { id: number; pid: string; name: string; look: string; x: number; z: number; guest?: boolean; test?: boolean };
/** Every player in the town, about once a second, only to clients with the map open. `hidden`:
 *  you are in a running round of kurragömma, so the list holds only you. Players in a running
 *  round are left out of everyone else's list. */
export type RosterMsg = { type: 'roster'; players: RosterPlayer[]; hidden: boolean };

export type ServerMessage =
  | { type: 'online'; players: number }             // how many are online, you too, wherever they are (a load test's players aren't counted): after your hello and when it changes
  | { type: 'welcome'; id: number; tickHz: number; roads?: number; areas?: AreaRoads[]; pid: string; name: string }  // roads: the lane graph's hash (packages/traffic), 0 = no traffic; areas: the region's towns' graphs (cars.ts); name: ours, maybe with a number
  | { type: 'snapshot'; t: number; entities: Entity[]; games?: GameInfo[]; peers?: Peer[]; steps?: number[]; echo?: number[]; ask?: number }   // (while a load test runs, loadSteps.ts: steps and echo to its players, ask to the real ones) everything within your interest area, the games, and who is new to you
  | BodiesOutMsg | OwnMsg | DenyMsg                 // loose physics bodies (bodies.ts)
  | CarsMsg                                         // car traffic near you (cars.ts)
  | { type: 'queue'; rooms: QueueRoom[] }           // how much room cars take before the buses at closed level crossings: all that tells now, when it changes (buses.ts)
  | { type: 'signal'; from: number; data: string }        // relayed from player `from`, verbatim
  | { type: 'chats'; list: ChatInfo[] }             // every chat in your interest area (yours too), when that changes
  | { type: 'chat'; chat: number; from: number; text: string }   // a line in your chat
  | BikesMsg                                        // bicycles ridden, or standing somewhere else than at home (bikes.ts)
  | RideOutMsg                                      // may one ride along in a taxi: the question and the answer (bikes.ts)
  | FiresMsg                                        // the fireplaces' fires, when one is lit (fires.ts)
  | RosterMsg                                       // the town map: every player (only while your map is open)
  | GolfCardMsg                                     // disc golf: your round's card, when it changes (discgolf.ts)
  | MiniCardMsg                                     // bangolf: your round's card, when it changes (minigolf.ts)
  | MatchOutMsg                                     // a match the server runs: who sits where, a frame, the end (match.ts)
  | PoolCardMsg                                     // pool: your table's card, or the one you watch (pool.ts)
  | BkCardMsg                                       // basket: your hoop's card, or the one you watch (basket.ts)
  | ShufCardMsg                                     // shuffleboard: your table's card, or the one you watch (shuffle.ts)
  | BowlCardMsg                                     // bowling: your lane's card, or the one you watch (bowling.ts)
  | BouleCardMsg                                    // boule: your court's card, or the one you watch (boule.ts)
  | ArcadeOutMsg                                    // the seats of your machine, a pad to its host, a frame from it (arcade.ts)
  | { type: 'notice'; sender: string; senderName: string; kind: NoticeKind; game?: number } // from the player with public id `sender`
  | CallState | RingMsg                            // our call, when it changes; a ring into one (calls.ts)
  | { type: 'error'; message: string; code?: 'auth' | 'replaced' | 'chat' | 'staff' | 'call' | 'seat' | 'ride' | 'version' | 'signal' };  // ride: one didn't get into a taxi, and why; signal: a voice signal wasn't passed on, nothing to show; version: the page is older than the server and has to be loaded again (a newer one gets no code: the server is about to be replaced, it tries again); seat: somebody else has the seat we said we sit in; staff: something a moderator did, for the player to read; chat: why a chat message was refused; auth: the join token was refused (get a new one); replaced: we joined again elsewhere
