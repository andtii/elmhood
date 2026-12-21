// Tee entry, returning to a round and the landing button all use the server's lie.
import type { CourseHole, GolfCard, GolfPlayer } from '@elmhood/protocol';
import { teeYaw, yawTo } from '../games/hub.ts';
import { teleport } from '../state.ts';
import { holeOf, meOn, myCard, onTee } from './store.ts';

export function jumpToLie(c: GolfCard, p: GolfPlayer, h: CourseHole) {
    if (onTee(c, p)) teleport(h.tee.x, h.tee.z, teeYaw(h), undefined, true);
    else teleport(p.x, p.z, yawTo(p.x, p.z, h.basket.x, h.basket.z), undefined, true);
}

/** Only at the start of a hole. Walking to a landed disc keeps the player's aim. */
export function teeFacing() {
    const c = myCard(), p = c && meOn(c), h = c && holeOf(c);
    return c && p && h && onTee(c, p) ? teeYaw(h) : null;
}
