// Whom the player follows (follow.ts), read by the player each frame (player/Player.tsx) and shown by
// the button (Follow.tsx). Nothing is sent: the one followed sees an ordinary player walking after them.
import { signal } from 'sigx';
import { poseAt, remotes } from '../net/net.ts';
import { jumpWait, teleport, travel } from '../state.ts';
import { busy, playing } from '../games/state.ts';
import { isBlockedId } from '../safety/store.ts';
import { isFriend } from '../friends/isFriend.ts';
import { say } from '../hud/say.ts';
import { followStep, gate, type Gate, type Spot } from './follow.ts';

type Who = { id: number; name: string };
export const follow = signal({ near: null as Who | null, target: null as Who | null });

/** Gone this long (ms; a reconnect clears everybody for a moment) before one stops following them. */
const GONE_MS = 5000;
let walking = false, goneAt = 0, jumpedAt = -Infinity;

/** What the rest of the game says about following player `id` now. */
export function gateOf(id: number): Gate {
    return { friend: isFriend(remotes.get(id)?.pid ?? ''), blocked: isBlockedId(id), busy: busy(), jumpWait: jumpWait(), sinceJump: performance.now() - jumpedAt };
}

export function startFollow(w: Who): void { walking = false; goneAt = 0; jumpedAt = -Infinity; follow.target = { ...w }; say(`Du följer ${w.name}. Gå själv för att sluta.`, 3500); }
export function stopFollow(why = ''): void {
    const t = follow.target;
    if (!t) return;
    follow.target = null; walking = false;
    say(why || `Du slutade följa ${t.name}.`, 3500);
}

const pose = { x: 0, y: 0, z: 0, yaw: 0, anim: '' };
const still = (yaw: number) => ({ yaw, ahead: 0, run: false });

/** One frame of following, from the player: what to do instead of the stick, or null (not following,
 *  or it just ended: the player's own walking, being on a bicycle or a board, a game, a block, or the
 *  one followed left or, not being a friend, got too far off). */
export function followTick(me: Spot, yaw: number, dt: number, ownInput: boolean, afoot: boolean): { yaw: number; ahead: number; run: boolean } | null {
    const t = follow.target;
    if (!t) return null;
    if (ownInput || !afoot) { stopFollow(); return null; }
    const r = remotes.get(t.id);
    if (!r?.samples.length) {
        const now = performance.now();
        if (!goneAt) goneAt = now;
        if (now - goneAt > GONE_MS) { stopFollow(`${t.name} har lämnat stan.`); return null; }
        return still(yaw);
    }
    goneAt = 0;
    if (travel.target) return still(yaw);
    const p = poseAt(r, performance.now(), pose);
    const s = followStep(me, yaw, p, dt, walking);
    walking = s.walking;
    switch (gate(s.far, gateOf(t.id))) {
        case 'blocked': stopFollow(); return null;
        case 'busy': stopFollow(playing() ? 'Inget följande under kurragömma.' : 'Inget följande under spelet.'); return null;
        case 'far': stopFollow(`${t.name} kom för långt bort. Bara vänner kan man följa på tåg, buss och kartan.`); return null;
        case 'unreachable': stopFollow(`${t.name} går inte att följa dit.`); return null;
        case 'wait': return still(yaw);
        // the landing finds a free spot beside them, facing them (map/landing.ts besideSpot)
        case 'jump': jumpedAt = performance.now(); teleport(p.x, p.z, yaw, 'beside'); return still(yaw);
        default: return { yaw: s.yaw, ahead: s.ahead, run: s.run };
    }
}
