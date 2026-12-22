// The clock every client shares: the game server's. Trains, cars, animals, the radio and the sky
// are all worked out from it, so everyone sees the same thing at the same moment. Set from the
// `now` in the server's answers (trains/timetable.ts).
//
// One answer says the server's time to within half its round trip, and a round trip is long when the
// network is slow or the page is busy (a frame full of trains holds the answer back). So the clock
// keeps the last few answers and goes by the quickest of them, as NTP does, and a small correction
// is glided in instead of jumped: the radio hears every jump of the clock as a hitch in the song
// (#838), and the trains and animals would twitch. Only a correction of a second or more is a jump.

/** Answers kept: one every 30 s, so the last four minutes. */
const KEPT = 8;
/** A correction this big (ms) is made at once; smaller ones are glided in. */
const JUMP = 1000;
/** Gliding: the shared clock runs at most this much fast or slow (5 %: 50 ms a second). */
const GLIDE = 0.05;

type Answer = { offset: number; rtt: number };
let answers: Answer[] = [];
let offset = 0;                 // server clock - local clock (ms), as it is now
let target = 0;                 // ...and as the quickest answer says it is
let glidedAt = 0;               // when `offset` was last moved toward `target` (Date.now())
let synced = false;

/** Move `offset` toward `target`, by as much as the time since the last move allows. */
function glide(now: number) {
    const step = Math.max(0, now - glidedAt) * GLIDE;
    glidedAt = now;
    const d = target - offset;
    offset += Math.abs(d) <= step ? d : Math.sign(d) * step;
}

/** The shared (server) clock, epoch ms. */
export function serverNow(): number {
    const now = Date.now();
    if (offset !== target) glide(now); else glidedAt = now;
    return now + offset;
}

const quickest = (list: Answer[]) => list.reduce<Answer | null>((a, b) => (!a || b.rtt < a.rtt ? b : a), null);

/**
 * The server's clock showed `now` while we waited for its answer, from `asked` to `answered`
 * (Date.now(), taken as soon as the answer came, before reading it). Without an answer, don't call
 * this: the last known difference still holds, and dropping it would make everything in the town jump.
 */
export function syncClock(now: number, asked: number, answered: number) {
    const rtt = answered - asked;
    const o = now + rtt / 2 - answered;
    if (!Number.isFinite(o) || !(rtt >= 0)) return;
    serverNow();                // glide up to this moment first
    // further off than any round trip explains: the server's clock (or ours) has really moved, and
    // the answers before say nothing any more
    const best = quickest(answers);
    if (best && Math.abs(o - best.offset) > JUMP + (rtt + best.rtt) / 2) answers = [];
    answers.push({ offset: o, rtt });
    if (answers.length > KEPT) answers.shift();
    target = quickest(answers)!.offset;
    if (!synced || Math.abs(target - offset) > JUMP) { offset = target; synced = true; }
}

/** Forget every answer (tests). */
export function resetClock() {
    answers = []; offset = 0; target = 0; glidedAt = Date.now(); synced = false;
}
