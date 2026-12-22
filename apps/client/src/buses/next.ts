// What a bus's next-stop display says (pure, tested in next.test.ts): "Nästa: <stop>" as it drives
// to a stop, that stop's name while it stands there, "Slutstation" when the last stop in town is
// the trip's end, and where it is going once its last stop in town is behind it.
import { headAt, type Prepared } from '@elmhood/buses';

/** Within this of a stop's place on the shape a bus is at it (m). */
const AT = 4;

/** The call (index into the trip's calls) the display names, or -1 when it names no stop. */
export function nextCall(p: Prepared, trip: number, s: number, standing: boolean): number {
    const c = p.tt.trips[trip]!.c, n = c.length / 4;
    for (let k = 0; k < n; k++) {
        if (c[4 * k]! < 0) continue;     // the town's edge (a line between the towns has its stops in them all: line.ts)
        const at = c[4 * k + 3]!;
        if (standing ? at >= s - AT : at > s + AT) return k;
    }
    return -1;
}

/** Whether the trip ends at its last stop in town (the town lines do; regional lines drive on). */
export function endsInTown(p: Prepared, trip: number): boolean {
    const c = p.tt.trips[trip]!.c;
    return c[c.length - 4]! >= 0;
}

/** Where the trip's way ends in the plan: at its last stop, or where it is cut (the town's edge, or past the border). */
export function wayEnd(p: Prepared, trip: number): [number, number] {
    const l = p.lines[p.tt.trips[trip]!.sh]!;
    return [l.xs[l.xs.length - 1]!, l.zs[l.zs.length - 1]!];
}

/** The display's text for a bus `s` metres along its trip's shape. */
export function displayText(p: Prepared, trip: number, s: number, standing: boolean): string {
    const t = p.tt.trips[trip]!, k = nextCall(p, trip, s, standing);
    if (k < 0) return headAt(p, t, Math.max(0, t.c.length / 4 - 1));
    const name = p.tt.stops[t.c[4 * k]!]!.name;
    const last = k === t.c.length / 4 - 1 && endsInTown(p, trip);
    if (standing && Math.abs(t.c[4 * k + 3]! - s) < AT) return last ? `${name} · Slutstation` : name;
    return last ? `Nästa: ${name} · Slutstation` : `Nästa: ${name}`;
}
