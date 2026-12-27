// App-wide reactive state shared by the HUD (DOM) and the scene. Only small, infrequently
// changing values live here; per-frame data (exact positions) lives in plain objects.
// `hud` and `travel` are in hudState.ts (without three.js, for the title screen), exported here too.
import { Vector3 } from 'three';
import { type Aboard } from '@elmhood/protocol';
import { load, save } from './storage.ts';
import { readPos, writePos } from './share/pos.ts';
import { pastBorder } from './world/border.ts';
import { onStrand, WOOD_BACK } from './strand/place.ts';
import { player, travel } from './hudState.ts';
import type { FloorY } from './player/landJump.ts';

export { hud, travel, jumpWait } from './hudState.ts';

/** Where new players start: the station square in the town centre, facing the station. */
export const HOME = { x: 74, z: -60, yaw: 1.5 };
const SAVED = 'elmhood:pos';

/** Last position from an earlier visit (saved by savePosition), or null. */
function savedPosition(): { x: number; z: number; yaw: number } | null {
    const v = readPos(load(SAVED));
    return v?.yaw === undefined ? null : { x: v.x, z: v.z, yaw: v.yaw };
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
player.me = me;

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
    // (from the beach behind the secret portal one comes back to the wood)
    save(SAVED, writePos(savedInstead.at ?? (onStrand(me.position.x, me.position.z) ? WOOD_BACK : null) ?? { x: me.position.x, z: me.position.z, yaw: me.yaw }));
}

/** Forget the saved position and go back to the town centre. */
export function resetPosition() {
    save(SAVED, null);
    teleport(HOME.x, HOME.z, HOME.yaw);
}

export function teleport(x: number, z: number, yaw: number, land?: 'spot' | 'beside', free?: boolean, y?: FloorY, pitch?: number) {
    travel.target = { x, z, yaw, land, fromX: me.position.x, fromZ: me.position.z, free, y, pitch };
    me.position.x = x; // lets the tile streamer start loading the destination at once
    me.position.z = z;
    me.velocity.set(0, 0, 0);
}
