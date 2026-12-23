// Who else is on a trampoline: the other players whose state says they bounce, by where they are.
import { clientId, remotes } from '../net/net.ts';
import { MAT_R, type Mat } from './mats.ts';
import type { Other } from './room.ts';
import { isBounce } from './tricks.ts';

/** Those on `m`, from its middle; the one who was in town first is `first`. */
export function othersOn(m: Mat): Other[] {
    const out: Other[] = [];
    for (const [id, r] of remotes) {
        const e = r.kind === 'player' ? r.samples[r.samples.length - 1]?.e : undefined;
        if (e && isBounce(e.anim) && Math.hypot(e.x - m.x, e.z - m.z) < MAT_R && Math.abs(e.y - m.y) < 5) out.push({ x: e.x - m.x, z: e.z - m.z, first: id < clientId() });
    }
    return out;
}
