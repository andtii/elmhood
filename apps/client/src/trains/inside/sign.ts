// What the displays inside a train say: the station it stands at, else the next one, and past the last
// one we know of where it goes. Pure (sign.test.ts).
import type { Plan } from '../plan.ts';
import { CLOSING } from '../ride.ts';

export function signText(p: Plan, t: number): string {
    let last = '';
    for (const ph of p.phases) {
        if (!ph.stand || !ph.at) continue;
        // (as the doors close it goes over to the next)
        if (t < ph.to - CLOSING) return t >= ph.from ? ph.at : `Nästa: ${ph.at}`;
        last = ph.at;
    }
    // the stations the plan has no place for: the line isn't loaded yet
    const i = p.calls?.indexOf(last) ?? -1, next = i >= 0 ? p.calls![i + 1] : undefined;
    return next ? `Nästa: ${next}` : p.call.to;
}
