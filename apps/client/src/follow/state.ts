// Whom the player follows (follow.ts), read by the player each frame (player/Player.tsx) and shown by
// the button (Follow.tsx). Nothing is sent: the one followed sees an ordinary player walking after them.
import { signal } from 'sigx';
import { poseAt, remotes } from '../net/net.ts';
import { jumpWait, me as meAt, teleport, travel } from '../state.ts';
import { onStrand } from '../strand/place.ts';
import { busy, isHide, play, playing } from '../games/state.ts';
import { isBlockedId } from '../safety/store.ts';
import { isFriend } from '../friends/isFriend.ts';
import { say } from '../hud/say.ts';
import { roster, wantRoster } from '../map/store.ts';
import { followStep, gate, goneWhy, isFar, lastSpot, type Gate, type Spot, type Step } from './follow.ts';

type Who = { id: number; name: string };
export const follow = signal({ near: null as Who | null, target: null as Who | null });

/** Gone this long (ms; a reconnect clears everybody for a moment) before one stops following them. */
const GONE_MS = 5000;
/** The town's list of players this old (ms) or newer tells who is still in town. */
const ROSTER_MS = 3000;
let walking = false, goneAt = 0, jumpedAt = -Infinity, jumping = false;

/** Whether player `id` is in a running round of kurragömma (counting or seeking). */
const inHide = (id: number) => play.games.some((g) => isHide(g) && (g.phase === 'counting' || g.phase === 'seeking') && g.players.includes(id));

/** What the rest of the game says about following player `id` now. */
export function gateOf(id: number, pid = remotes.get(id)?.pid ?? ''): Gate {
    return { friend: isFriend(pid), blocked: isBlockedId(id), busy: busy(), hiding: inHide(id), jumpWait: jumpWait(), sinceJump: performance.now() - jumpedAt, settled: true };
}

// (while following, the server sends the town's list of players, map/store.ts: who is still in town and where)
export function startFollow(w: Who): void { walking = false; goneAt = 0; jumpedAt = -Infinity; jumping = false; follow.target = { ...w }; wantRoster('follow', true); say(`Du följer ${w.name}. Gå själv för att sluta.`, 3500); }
export function stopFollow(why = ''): void {
    const t = follow.target;
    if (!t) return;
    follow.target = null; walking = false; jumping = false;
    wantRoster('follow', false);
    say(why || `Du slutade följa ${t.name}.`, 3500);
}

const pose = { x: 0, y: 0, z: 0, yaw: 0, anim: '' };
const still = (yaw: number) => ({ yaw, ahead: 0, run: false });

/** One frame of following, from the player: what to do instead of the stick, or null (not following,
 *  or it just ended: the player's own walking, being on a bicycle or a board, a game, kurragömma, a
 *  block, no longer being friends, the one followed logged out, or a jump doesn't reach them). */
export function followTick(me: Spot, yaw: number, dt: number, ownInput: boolean, afoot: boolean): { yaw: number; ahead: number; run: boolean } | null {
    const t = follow.target;
    if (!t) return null;
    if (ownInput || !afoot) { stopFollow(); return null; }
    const r = remotes.get(t.id), now = performance.now();
    // a jump of ours under way: it counts from when we land
    if (travel.target) { if (jumping) jumpedAt = now; return still(yaw); }
    jumping = false;
    if (!r?.samples.length) {
        // beyond what the server sends of (about 560 m; the map's jump across town): the town's list
        // of players still has a friend, so jump there by the same rules; else, a moment later, stop
        const fresh = now - roster.at < ROSTER_MS, there = roster.players.find((p) => p.id === t.id);
        // (just landed beside them, before the server sends them: near by the list, so wait for them)
        if (fresh && there) { goneAt = 0; return act(t, gate(isFar(me, { x: there.x, y: me.y, z: there.z }), gateOf(t.id, there.pid)), there.x, there.z, yaw, null); }
        if (!goneAt) goneAt = now;
        if (now - goneAt < GONE_MS) return still(yaw);
        stopFollow(goneWhy(fresh, !!there) === 'left' ? `${t.name} har lämnat stan.` : `${t.name} är för långt bort för att följa.`);
        return null;
    }
    goneAt = 0;
    // where they last said they were decides how far they are and where to jump; where they are drawn
    // (gliding there) is what one walks after
    const last = lastSpot(r.samples, now)!;
    const s = followStep(me, yaw, poseAt(r, now, pose), dt, walking);
    walking = s.walking;
    return act(t, gate(isFar(me, last), { ...gateOf(t.id), settled: last.settled }), last.x, last.z, yaw, s);
}

/** Does what `gate` said: walk on (`s`), wait, jump to `x, z`, or stop with a line why. */
function act(t: Who, v: ReturnType<typeof gate>, x: number, z: number, yaw: number, s: Step | null): { yaw: number; ahead: number; run: boolean } | null {
    // through the secret portal (strand/): nobody is taken along, nor told where they went
    if (Number.isNaN(x) || (onStrand(x, z) && !onStrand(meAt.position.x, meAt.position.z))) { stopFollow(`${t.name} går inte att följa dit.`); return null; }
    switch (v) {
        case 'blocked': stopFollow(); return null;
        case 'busy': stopFollow(playing() ? 'Inget följande under kurragömma.' : 'Inget följande under spelet.'); return null;
        case 'hiding': stopFollow(`${t.name} leker kurragömma: du slutade följa.`); return null;
        case 'unfriended': stopFollow(`Du och ${t.name} är inte vänner längre: du slutade följa.`); return null;
        case 'unreachable': stopFollow(`${t.name} går inte att följa dit.`); return null;
        case 'wait': return still(yaw);
        // the landing finds a free spot beside them, facing them (map/landing.ts besideSpot)
        case 'jump': jumping = true; jumpedAt = performance.now(); teleport(x, z, yaw, 'beside'); return still(yaw);
        // (drawn still far off while they are close by what they said: wait for the drawing)
        default: return !s || s.far ? still(yaw) : { yaw: s.yaw, ahead: s.ahead, run: s.run };
    }
}
