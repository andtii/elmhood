// Whether what is on out of doors at a fixed time is called off for the weather (badWeather.ts): by the shared
// forecast, settled a while before it begins and never changed after, so nothing stops under way.
import { serverNow } from '../net/clock.ts';
import { forecast, overrides } from '../sky/environment.ts';
import { badWeather, type Limits, type Why } from './badWeather.ts';

/** `settle`: how long before it begins it is settled (min). */
export class CallOffs {
    private readonly settled = new Map<number, Why>();
    constructor(private readonly limits: Limits, private readonly settle: number) {}
    /** What the one that begins at `at` (ms) is called off for ('': it is on). */
    why(at: number): Why {
        const have = this.settled.get(at);
        if (have !== undefined) return have;
        // (a ?weather of one's own is no weather for the others)
        const rows = overrides.weather ? [] : forecast()?.timeSeries ?? [], why = badWeather(rows, at, this.limits);
        if (rows.length && serverNow() > at - this.settle * 60_000) { if (this.settled.size > 60) this.settled.clear(); this.settled.set(at, why); }
        return why;
    }
}
