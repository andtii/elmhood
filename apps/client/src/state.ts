// App-wide reactive state shared by the HUD (DOM) and the scene. Only small, infrequently
// changing values live here; per-frame data (exact positions) lives in plain objects.
import { signal } from 'sigx';
import { Vector3 } from 'three';
import { JUMP_EVERY, type Aboard } from '@elmhood/protocol';
import { load, save } from './storage.ts';
import { pastBorder } from './world/border.ts';

export const hud = signal({
    name: load('elmhood:name') ?? '',
    joined: false,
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

/** Where new players start: the station square in the town centre, facing the station. */
export const HOME = { x: 74, z: -60, yaw: 1.5 };
const SAVED = 'elmhood:pos';

/** Last position from an earlier visit (saved by savePosition), or null. */
function savedPosition(): { x: number; z: number; yaw: number } | null {
    const v = load(SAVED)?.split(',').map(Number);
    return v && v.length === 3 && v.every(Number.isFinite) ? { x: v[0], z: v[1], yaw: v[2] } : null;
}

const saved = savedPosition();
/** The place they were in lies outside the kommun, which the game no longer has: they start at home, and are told (Player.tsx). */
export const savedOutside = !!saved && pastBorder(saved.x, saved.z);
const start = saved && !savedOutside ? saved : HOME;

/** The local player's live state, written every frame by Player, read by net + streamer. */
export const me = {
    position: new Vector3(start.x, 150, start.z),
    velocity: new Vector3(),
    yaw: start.yaw,
    /** the camera's pitch (radians, + up): where a thrown disc goes (discgolf/throw.ts) */
    pitch: -0.15,
    anim: 'idle',
};

/** Saved instead of where the player is (a rider between the towns: the platform they last stood at, trains/riding.ts). */
export const savedInstead = { at: null as null | { x: number; z: number; yaw: number } };

/** In a train's inside: our place in it, sent beside the one in the world (trains/riding.ts). `refused`: the server says somebody else has the seat. */
export const aboard = { at: undefined as Aboard | undefined, refused: false };

/** Our place isn't sent while `on` (a rider whose train takes up time faster than a train: trains/riding.ts);
 *  the first one sent after it is a jump (`jump`), as the server would refuse it as moving too fast. */
export const sendHold = { on: false, jump: false };

/** Remember the current position, so a reload puts the player back where they were. */
export function savePosition() {
    if (travel.target) return;
    const h = savedInstead.at;
    if (h) { save(SAVED, `${h.x.toFixed(1)},${h.z.toFixed(1)},${h.yaw.toFixed(2)}`); return; }
    save(SAVED, `${me.position.x.toFixed(1)},${me.position.z.toFixed(1)},${me.yaw.toFixed(2)}`);
}

/** Forget the saved position and go back to the town centre. */
export function resetPosition() {
    save(SAVED, null);
    teleport(HOME.x, HOME.z, HOME.yaw);
}

/**
 * A pending teleport; Player performs it once the destination terrain has loaded. `land`: from the
 * town map: 'spot' moves it to the nearest clear spot (not in a building, water, street or on the
 * tracks), 'beside' lands next to a player standing at (x, z), facing them (map/landing.ts).
 */
export const travel = {
    /** `free`: a jump a game allows while it is played (back to my own disc after a reload); `y`: a floor
     *  to stand on there, not the ground (a hall's) */
    target: null as null | { x: number; z: number; yaw: number; land?: 'spot' | 'beside'; fromX: number; fromZ: number; free?: boolean; y?: number },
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

export function teleport(x: number, z: number, yaw: number, land?: 'spot' | 'beside', free?: boolean, y?: number) {
    travel.target = { x, z, yaw, land, fromX: me.position.x, fromZ: me.position.z, free, y };
    me.position.x = x; // lets the tile streamer start loading the destination at once
    me.position.z = z;
    me.velocity.set(0, 0, 0);
}
