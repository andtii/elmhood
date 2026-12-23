// Whose mouth follows their voice now: written by Voice.tsx each frame, read by those who draw them (net/RemotePlayers.tsx, player/Player.tsx,
// the wardrobe's mirror). Who isn't here and speaks all the same has a mouth of its own making (kuller/animate.ts mouthOpen).
import { wrapAngle } from '@elmhood/protocol';
import type { Mouth } from './mouth.ts';

export const mouths = { of: new Map<number, Mouth>(), /** our own, while the mic is on */ mine: null as Mouth | null };

/** They look at whom they talk with within this (m), unless that is behind them (radians). */
const NEAR = 6, BEHIND = 1.9;
/** How far one at (x, z) facing `yaw` turns to look at the nearest of `others` (NaN: nobody to look at). */
export function lookTo(x: number, z: number, yaw: number, others: Iterable<{ x: number; z: number }>): number {
    let d = NEAR, a = NaN;
    for (const o of others) {
        const e = Math.hypot(o.x - x, o.z - z);
        if (e < d && e > 0.2) { d = e; a = wrapAngle(Math.atan2(x - o.x, z - o.z) - yaw); }
    }
    return Math.abs(a) < BEHIND ? a : NaN;
}
