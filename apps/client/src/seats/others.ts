// Who else sits on a seat: the other players, as their snapshots show them (pure part tested).
// A sitter is somebody in the sit pose on that seat. Two who sit down at once: the lower id keeps it.
import { clientId, remotes } from '../net/net.ts';
import { sitFeet } from './pick.ts';
import { SIT_TOP, type Seat } from './types.ts';

/** Is somebody at (x, y, z) in pose `anim` sitting on `s`? */
export function sitsOn(s: Seat, x: number, y: number, z: number, anim: string): boolean {
    return anim === 'sit' && Math.hypot(x - s.x, z - s.z) < 0.45 && Math.abs(y - sitFeet(s, SIT_TOP)) < 0.6;
}

/** Another player sits on `s` (`below`: only one whose id is lower than ours, who keeps it). */
export function otherOn(s: Seat, below = false): boolean {
    const me = clientId();
    for (const [id, r] of remotes) {
        if (r.kind !== 'player' || (below && !(id < me))) continue;
        const e = r.samples[r.samples.length - 1]?.e;
        if (e && sitsOn(s, e.x, e.y, e.z, e.anim)) return true;
    }
    return false;
}
