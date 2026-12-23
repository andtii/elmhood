// The townsfolk near the player, as the folk sounds need them: written by Townsfolk.tsx each frame
// (who is drawn and how they move), read by FolkSounds.tsx ten times a second. Plain data in a pool
// that only grows, like the physics feeds.

import { wrapAngle } from '@elmhood/protocol';

export type Along = 'dog' | 'pram' | 'child' | 'post' | null;
export type Near = {
    /** the walk's id: stays while they are under way */
    key: string;
    /** the person's number: their voice */
    pid: number;
    x: number; y: number; z: number;
    /** m from the player */
    d: number;
    /** where they head (unit) and how fast (m/s; 0: standing) */
    fx: number; fz: number; speed: number;
    child: boolean; along: Along; bike: boolean;
    /** standing a while where they go by way of (the billboard, an event) */
    pause: boolean;
    /** waves (performance.now() ms; 0: not) */
    wave: number;
    /** m into their walk, and how long it is: near 0 they just came out of a door, near len they go in */
    s: number; len: number;
};

/** Who of them is saying something, from when until when (performance.now() ms): written by FolkSounds.tsx, read by those who draw them, whose mouths move. */
export const saying = new Map<string, { from: number; until: number }>();
/** Is the one with this key heard speaking now? */
export const says = (key: string, now: number) => { const s = saying.get(key); return !!s && now >= s.from && now < s.until; };

/** Who stands and talks with whom: where the other one is. Written by FolkSounds.tsx, read by those who draw them, who turn to each other. */
export const talkingTo = new Map<string, { x: number; z: number }>();
/** How far one turns at most from the way one stands to talk (radians): to somebody behind one too, but not right round. */
const TURN = 2.4;
/** How far somebody at (x, z) facing `yaw` turns to the one they talk with; 0: with nobody. */
export function turnToTalk(key: string, x: number, z: number, yaw: number): number {
    const o = talkingTo.get(key);
    if (!o || Math.hypot(o.x - x, o.z - z) < 0.1) return 0;
    return Math.max(-TURN, Math.min(TURN, wrapAngle(Math.atan2(x - o.x, z - o.z) - yaw)));
}

export const folkNear = { n: 0, items: [] as Near[] };

export function nearPush(key: string, pid: number, x: number, y: number, z: number, d: number, yaw: number, speed: number,
    child: boolean, along: Along, bike: boolean, pause: boolean, wave: number, s: number, len: number) {
    const it = folkNear.items[folkNear.n] ??= { key: '', pid: 0, x: 0, y: 0, z: 0, d: 0, fx: 0, fz: 0, speed: 0, child: false, along: null, bike: false, pause: false, wave: 0, s: 0, len: 0 };
    folkNear.n++;
    it.key = key; it.pid = pid; it.x = x; it.y = y; it.z = z; it.d = d;
    it.fx = -Math.sin(yaw); it.fz = -Math.cos(yaw); it.speed = speed;
    it.child = child; it.along = along; it.bike = bike; it.pause = pause; it.wave = wave; it.s = s; it.len = len;
}
