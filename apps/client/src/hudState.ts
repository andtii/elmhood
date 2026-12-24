// The part of state.ts that the title screen needs too: no three.js here (state.ts's `me` is made of
// three's vectors), so the page's first download goes without it. state.ts exports all of this
// again: the game imports it from there.
import { signal } from 'sigx';
import { JUMP_EVERY } from '@elmhood/protocol';
import type { FloorY } from './player/landJump.ts';
import { load } from './storage.ts';

export const hud = signal({
    name: load('elmhood:name') ?? '',
    joined: false,
    /** the world is there to load: not while a new player still makes their figure (kuller/Creator.tsx) */
    world: false,
    /** the join form's message when /api/join refused the name */
    joinError: '',
    /** our public id ('' without accounts) and the name others see (maybe with a number: "Anna 2") */
    pid: '',
    onlineName: '',
    /** the same player joined in another window, which plays now (net.ts takeOver) */
    replaced: false,
    /** why we may not be in the game any more ('' we may): a ban, or nobody signed in */
    out: '',
    /** something a moderator did, for the player to read ('' nothing) */
    notice: '',
    connected: false,
    players: 0,
    tile: '+0_+0',
    tilesLoaded: 0,
    locked: false,
    view: 'third' as 'first' | 'third',
    flying: false,
    running: false,
    /** the hands (physics/props/hands.ts): '' empty, 'near' something to pick up, 'held' carrying */
    carry: '' as '' | 'near' | 'held',
    fps: 0,
    pos: '0, 0',
});

/**
 * A pending teleport; Player performs it once the destination terrain has loaded. `land`: from the
 * town map: 'spot' moves it to the nearest clear spot (not in a building, water, street or on the
 * tracks), 'beside' lands next to a player standing at (x, z), facing them (map/landing.ts).
 */
export const travel = {
    /** `free`: a jump a game allows while it is played (back to my own disc after a reload); `y`: a floor
     *  to stand on there, not the ground (a hall's), or where to ask for it when one lands; `waited`: how
     *  long it has waited for that floor to be solid (player/landJump.ts); `pitch`: how far up one looks there */
    target: null as null | { x: number; z: number; yaw: number; land?: 'spot' | 'beside'; fromX: number; fromZ: number; free?: boolean; y?: FloorY; waited?: number; pitch?: number },
    arrived: false,
    /** where the last jump landed; `still` while the player has done nothing since (no key or stick, no
     *  hop, no seat) and the landing hasn't been put right yet (hall/Halls.tsx, `perched`) */
    landed: null as null | { x: number; z: number; still: boolean },
    /** the next landing is a correction (off a table): it is never put right again */
    settling: false,
    /** performance.now() of the last jump that went out (the server takes one a second) */
    lastJump: -1e9,
};

/** The server refuses a second jump within JUMP_EVERY of the last (world.velt): ms still to wait. */
export const jumpWait = () => Math.max(0, travel.lastJump + JUMP_EVERY + 100 - performance.now());

/** The local player's place and what they do, for what runs before the game's file is here
 *  (mobile/trouble.ts): set by state.ts, which holds `me`. */
export const player: { me: null | { position: { x: number; z: number }; anim: string } } = { me: null };
