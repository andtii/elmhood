// A line that dies without a word: a phone that changes network, a tablet that slept. The socket still says it is open, for
// minutes, and nothing comes. But the server is never silent for longer than two seconds to whoever has told where they are
// (snapdue.velt, QUIET_EVERY), so silence says it. Counted in ticks of the page's own that come in time: a page that is
// held up (the town loading on a slow device: for 17 s, measured) hasn't listened, and that is no silence. Pure, tested.

/** A tick (ms); so many of silence are too many, and some more by chance, so that a whole town doesn't come back in the same moment. */
export const TICK = 1000, SILENT = 7, SPREAD = 3;
/** A tick this late (ms) says that the page was held up. */
export const LATE = 400;
/** So many ticks are left when there is reason to doubt the line: the network changed, the page was hidden and is seen again. */
export const DOUBT = 3;

export class Silence {
    private n = 0; private at = NaN;
    private readonly most: number;
    constructor(chance = Math.random()) { this.most = SILENT + Math.floor(chance * (SPREAD + 1)); }
    /** Something came, or a new line. */
    heard() { this.n = 0; }
    doubt() { this.n = Math.max(this.n, this.most - DOUBT); }
    /** A tick at `now` (ms). `owed`: the server has something to say to us. True: the line is dead. */
    tick(owed: boolean, now: number): boolean {
        const late = !(now - this.at <= TICK + LATE);
        this.at = now;
        this.n = owed ? this.n + (late ? 0 : 1) : 0;
        return !late && this.n >= this.most;
    }
}
