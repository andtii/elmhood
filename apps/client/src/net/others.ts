// Where the other players are in something we are in too (a mat, a cabin, a train's car), by the last state heard of each.
import type { Entity } from '@elmhood/protocol';
import type { Other, Place } from '../player/beside.ts';
import { clientId, remotes } from './net.ts';

/** Those `place` finds in it, at their place there; who was in town first is `first`: every page says the same of two. */
export function othersIn(place: (e: Entity) => Place | null): Other[] {
    const out: Other[] = [];
    for (const [id, r] of remotes) {
        const e = r.kind === 'player' ? r.samples[r.samples.length - 1]?.e : undefined, p = e && place(e);
        if (p) out.push({ x: p.x, z: p.z, first: id < clientId() });
    }
    return out;
}
