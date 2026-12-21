// Both a return to a round and the landing button use the lie on the server's card.
import type { CourseHole, GolfCard, GolfPlayer } from '@elmhood/protocol';
import { teeYaw, yawTo } from '../games/hub.ts';
import { teleport } from '../state.ts';
import { holeOf, meOn, myCard, onTee } from './store.ts';

export function jumpToLie(c: GolfCard, p: GolfPlayer, h: CourseHole) {
    const yaw = onTee(c, p) ? teeYaw(h) : yawTo(p.x, p.z, h.basket.x, h.basket.z);
    teleport(p.x, p.z, yaw, undefined, true);
}

/** Only at the start of a hole. Walking to a landed disc keeps the player's aim. */
export function teeFacing() {
    const c = myCard(), p = c && meOn(c), h = c && holeOf(c);
    return c && p && h && onTee(c, p) ? teeYaw(h) : null;
}
