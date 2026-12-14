// How many calls the game server may make to Trafiklab's realtime feeds (GTFS Regional, one key for
// every operator: a Bronze key allows 30 000 a month). Each operator's feed is read only while somebody
// near one of its towns asks for it (`?op=`); together they make at most QUOTA_DAY calls in a Swedish
// day, Skånetrafiken's at most QUOTA_SKANE of them, so Länstrafiken Kronoberg's (Älmhult's) never
// gets fewer than QUOTA_DAY - QUOTA_SKANE and all of it on a day nobody is near the Skåne towns. A
// failed call counts too. At the cap that operator's buses run on the timetable until midnight.
//
// The day's counts outlive the server: they go out with every /buses reply (BUS_QUOTA_HEADER), the
// Worker keeps the last in its Durable Object and hands them back to a server that has just started
// (after a deploy, or waking from sleep), which takes the larger of its own and those.
//
// Pure, compiled by the Velt server too: plain numbers and strings only.

/** The operators whose live feeds the server reads (Trafiklab's names). */
export const BUS_OPERATORS: string[] = ['krono', 'skane'];
/** Calls in a Swedish day for all operators together (30 000 / 31, a little under). */
export const QUOTA_DAY = 960;
/** Of those, at most this many for Skånetrafiken's feed. */
export const QUOTA_SKANE = 260;
/** The response header of /buses the day's counts go out in (JSON of a BusQuota). */
export const BUS_QUOTA_HEADER = 'x-bus-quota';

/** One Swedish day's calls so far, by operator. */
export type BusQuota = { day: string; krono: number; skane: number };

/** The operator a /buses request asks for: 'skane' only when it says so; anything else is krono's. */
export function busOp(asked: string): string {
    return asked == 'skane' ? 'skane' : 'krono';
}

/** Days since 1970-01-01 of a civil date (month 1..12). */
function daysOf(y: number, m: number, d: number): number {
    const yy = m <= 2 ? y - 1 : y;
    const era = Math.floor(yy / 400);
    const yoe = yy - era * 400;
    const mp = m > 2 ? m - 3 : m + 9;
    const doy = Math.floor((153 * mp + 2) / 5) + d - 1;
    const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
    return era * 146097 + doe - 719468;
}

/** The epoch ms of 01:00 UTC on the last Sunday of a month: when Swedish summer time starts (March) or ends (October). */
function lastSunday(y: number, m: number): number {
    const last = daysOf(m == 12 ? y + 1 : y, m == 12 ? 1 : m + 1, 1) - 1;
    const dow = (((last + 4) % 7) + 7) % 7;   // 0 Sunday (1970-01-01 was a Thursday)
    return (last - dow) * 86400000 + 3600000;
}

/** "YYYYMMDD" of the Swedish date at epoch ms t (CET, CEST from the last Sunday of March to the last of October). */
export function swedishDay(t: number): string {
    const y0 = Math.floor(t / 31556952000) + 1970;
    const summer = t >= lastSunday(y0, 3) && t < lastSunday(y0, 10);
    const local = t + (summer ? 7200000 : 3600000);
    const z = Math.floor(local / 86400000) + 719468;
    const era = Math.floor(z / 146097);
    const doe = z - era * 146097;
    const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
    const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
    const mp = Math.floor((5 * doy + 2) / 153);
    const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
    const m = mp < 10 ? mp + 3 : mp - 9;
    const y = yoe + era * 400 + (m <= 2 ? 1 : 0);
    return `${y}${m < 10 ? '0' : ''}${m}${d < 10 ? '0' : ''}${d}`;
}

/** A new day's counts. */
export function newQuota(t: number): BusQuota {
    return { day: swedishDay(t), krono: 0, skane: 0 };
}

/** Starts the counts anew at Swedish midnight. */
export function rollQuota(q: BusQuota, t: number) {
    const day = swedishDay(t);
    if (day != q.day) {
        q.day = day;
        q.krono = 0;
        q.skane = 0;
    }
}

/** Whether one more call to `op`'s feed is within the day's quota. */
export function mayCall(q: BusQuota, op: string, t: number): boolean {
    rollQuota(q, t);
    if (q.krono + q.skane >= QUOTA_DAY) {
        return false;
    }
    return op != 'skane' || q.skane < QUOTA_SKANE;
}

/** Counts one call to `op`'s feed (made, or tried: a failed one counts too). */
export function spendCall(q: BusQuota, op: string, t: number) {
    rollQuota(q, t);
    if (op == 'skane') {
        q.skane += 1;
    } else {
        q.krono += 1;
    }
}

/** Takes counts a server before this one kept (the Worker hands them back): the larger of each, if they are today's. */
export function mergeQuota(q: BusQuota, saved: BusQuota, t: number) {
    rollQuota(q, t);
    if (saved.day != q.day) {
        return;
    }
    q.krono = Math.max(q.krono, Math.floor(saved.krono));
    q.skane = Math.max(q.skane, Math.floor(saved.skane));
}
