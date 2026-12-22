// The sums of a selfie: where the phone is held, what of the screen is the picture, the card round it
// and its words (pure, tested).
import { wrapAngle } from '@elmhood/protocol';
import type { Pin } from '../player/pin.ts';

/** How far a phone is held out (m), and at least so far when a wall is there. */
export const ARM = 1.7, NEAR = 0.75;
/** The friends within this turn to the camera (m). */
export const FRIENDS_IN = 9;

/** What of a `w` × `h` screen is the picture: 4:3 in the middle, upright on an upright screen. */
export function crop(w: number, h: number): { x: number; y: number; w: number; h: number } {
    const a = w >= h ? 4 / 3 : 3 / 4, cw = Math.min(w, h * a), ch = cw / a;
    return { x: (w - cw) / 2, y: (h - ch) / 2, w: cw, h: ch };
}

/**
 * The phone in the hand of somebody whose feet are at `p` and who faces `yaw`: before their face, a bit to
 * their side, so that there is room for friends beside them. `pitch`: where they look (up: the phone goes
 * down); `free`: how far it is to a wall.
 */
export function heldOut(p: { x: number; y: number; z: number }, yaw: number, pitch: number, free: number, w: number, h: number): Pin {
    const d = Math.max(NEAR, Math.min(ARM, free - 0.25)), fx = -Math.sin(yaw), fz = -Math.cos(yaw), side = 0.32 * d;
    const up = Math.max(0.7, Math.min(2.4, 1.45 - pitch * 0.9)), c = crop(w, h);
    // the angle is the picture's, so the screen's is wider where the picture doesn't fill its height
    const half = Math.tan(((w >= h ? 58 : 74) * Math.PI) / 360);
    return {
        x: p.x + fx * d - fz * side, z: p.z + fz * d + fx * side, y: p.y + up,
        yaw: wrapAngle(yaw + Math.PI), pitch: Math.atan2(1.2 - up, d), fov: (Math.atan((half * h) / c.h) * 360) / Math.PI,
    };
}

/** Which way somebody at (x, z) turns to look into the phone. */
export const towards = (x: number, z: number, at: { x: number; z: number }) => Math.atan2(x - at.x, z - at.z);

/** The place on the card, as the corner of the screen has it ('' between the towns). */
export const placeName = (where: string) => where || 'Älmhults kommun';

/** The file's name: `elmhood-selfie-2026-12-22-1405.jpg`, by the town's date and clock. */
export function fileName(ms: number): string {
    const s = new Date(ms).toLocaleString('sv-SE', { timeZone: 'Europe/Stockholm', dateStyle: 'short', timeStyle: 'short' });
    return `elmhood-selfie-${s.replace(/[^\d]+/g, '-').replace(/-(\d\d)-(\d\d)$/, '-$1$2')}.jpg`;
}
export const dayText = (ms: number) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm', day: 'numeric', month: 'long', year: 'numeric' });

/** The words under the picture while one aims. `inPic`: the friends in it, `near`: those near at all. */
export function aimText(inPic: number, near: number): string {
    if (inPic) return inPic === 1 ? '1 kompis är med på bilden' : `${inPic} kompisar är med på bilden`;
    return near ? 'Vänd dig så att kompisarna syns bakom dig' : 'Be dina kompisar ställa sig bredvid dig';
}
