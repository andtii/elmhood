// Whom the player follows (follow.ts), read by the player each frame (player/Player.tsx) and shown by
// the button (Follow.tsx). Nothing is sent: the one followed sees an ordinary player walking after them.
import { signal } from 'sigx';
import { poseAt, remotes } from '../net/net.ts';
import { teleport, travel } from '../state.ts';
import { besideOf, followStep, type Spot } from './follow.ts';

type Who = { id: number; name: string };
export const follow = signal({ near: null as Who | null, target: null as Who | null, said: '' });

let walking = false, saidAt = 0, goneAt = 0;
/** Gone this long (ms; a reconnect clears everybody for a moment) before one stops following them. */
const GONE_MS = 5000;
export function say(text: string): void { follow.said = text; saidAt = performance.now(); }
/** The last word, for a few seconds. */
export const said = () => (follow.said && performance.now() - saidAt < 4000 ? follow.said : '');

// (the word first: the button redraws when the target changes, and then shows it)
export function startFollow(w: Who): void { walking = false; goneAt = 0; say(`Du följer ${w.name}. Gå själv för att sluta.`); follow.target = { ...w }; }
export function stopFollow(why = ''): void {
    if (!follow.target) return;
    say(why || `Du slutade följa ${follow.target.name}.`);
    follow.target = null; walking = false;
}

const pose = { x: 0, y: 0, z: 0, yaw: 0, anim: '' };
/** Where the one followed is now, or null when they are gone. */
export function targetPose(): typeof pose | null {
    const t = follow.target, r = t ? remotes.get(t.id) : undefined;
    return r && r.samples.length ? poseAt(r, performance.now(), pose) : null;
}

/** One frame of following, from the player: what to do instead of the stick, or null (not following,
 *  or it just ended: the player's own walking, being on a bicycle or a board, or the one followed left). */
export function followTick(me: Spot, yaw: number, dt: number, ownInput: boolean, afoot: boolean): { yaw: number; ahead: number; run: boolean } | null {
    const t = follow.target;
    if (!t) return null;
    if (ownInput) { stopFollow(); return null; }
    if (!afoot) { stopFollow(`Du slutade följa ${t.name}.`); return null; }
    const p = targetPose();
    if (!p) {
        const now = performance.now();
        if (!goneAt) goneAt = now;
        if (now - goneAt > GONE_MS) { stopFollow(`${t.name} har lämnat stan.`); return null; }
        return { yaw, ahead: 0, run: false };
    }
    goneAt = 0;
    if (travel.target) return { yaw, ahead: 0, run: false };
    const s = followStep(me, yaw, p, dt, walking);
    walking = s.walking;
    if (s.jump) { const b = besideOf(p); teleport(b.x, b.z, b.yaw, 'beside'); return { yaw, ahead: 0, run: false }; }
    return { yaw: s.yaw, ahead: s.ahead, run: s.run };
}
