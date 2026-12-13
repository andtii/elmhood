// Who else sits on a seat: the other players whose state names it (`seat`). The server settles
// whose it is (its seat table), so a state names a seat only while it is that player's.
import { remotes } from '../net/net.ts';

/** Another player sits on the seat named `key`. */
export function otherOn(key: string): boolean {
    for (const r of remotes.values()) {
        if (r.kind !== 'player') continue;
        if (r.samples[r.samples.length - 1]?.e.seat === key) return true;
    }
    return false;
}
