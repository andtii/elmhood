// Which friends have just come into town, from one roster to the next (pure, tested in
// arrivals.test.ts): the notice "Bo är inne nu" (watch.ts) goes by it.

/** Somebody back within this long of leaving (ms) never really left: a reload, a lost connection, a new version. */
export const AWAY_MS = 5 * 60_000;

type Seen = { here: boolean; /** their connection when last seen */ id: number; /** when they were found gone */ left: number };

export class Arrivals {
    private seen = new Map<string, Seen>();

    /** A whole roster at `now`: who of `pids` has come since the last one. `quiet`: only note who is here. */
    take(roster: readonly { id: number; pid: string }[], pids: readonly string[], now: number, quiet: boolean): string[] {
        const here = new Map(roster.map((p) => [p.pid, p.id]));
        const came: string[] = [];
        for (const pid of pids) {
            const id = here.get(pid), s = this.seen.get(pid);
            if (id === undefined) {
                if (!s) this.seen.set(pid, { here: false, id: -1, left: -Infinity });
                else if (s.here) { s.here = false; s.left = now; }
                continue;
            }
            // on the same connection as before they were only hidden (a round of kurragömma)
            if (!quiet && !s?.here && s?.id !== id && now - (s?.left ?? -Infinity) > AWAY_MS) came.push(pid);
            this.seen.set(pid, { here: true, id, left: -Infinity });
        }
        return came;
    }

    /** Our own connection is gone: nobody is known to be here, and connections are numbered anew. */
    lost(now: number) {
        for (const s of this.seen.values()) {
            if (s.here) { s.here = false; s.left = now; }
            s.id = -1;
        }
    }

    isHere(pid: string) { return !!this.seen.get(pid)?.here; }
}

/** "Bo", "Bo och Cia", "Bo, Cia och Dan", "Bo, Cia och 3 till". */
export function names(list: readonly string[]): string {
    if (list.length < 2) return list[0] ?? '';
    return list.length > 3 ? `${list[0]}, ${list[1]} och ${list.length - 2} till` : `${list.slice(0, -1).join(', ')} och ${list[list.length - 1]}`;
}
