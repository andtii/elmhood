// The clock every client shares: the game server's. Trains, cars, animals, the radio and the sky
// are all worked out from it, so everyone sees the same thing at the same moment. Set from the
// `now` in the server's answers (trains/timetable.ts).

let offset = 0;                 // server clock - local clock (ms)

/** The shared (server) clock, epoch ms. */
export const serverNow = () => Date.now() + offset;

/**
 * The server's clock showed `now` while we waited for its answer, from `asked` to `answered`
 * (Date.now()). Without an answer, don't call this: the last known difference still holds, and
 * dropping it would make everything in the town jump.
 */
export function syncClock(now: number, asked: number, answered: number) {
    const o = now + (answered - asked) / 2 - answered;
    if (Number.isFinite(o)) offset = o;
}
