// The space station and Starlink's newest in the sky: asks our own server for their orbits (GET /iss, /starlink), finds when one
// next sees the station, says so two minutes before, and tells stars.ts where the lights stand. `?iss=2`: as if the next time one sees
// the station began in two minutes (or so many); `?starlink=2`: a row of Starlinks.
import { component } from 'sigx';
import { ISS_PATH, STARLINK_PATH, type IssReply, type StarlinkReply } from '@elmhood/protocol';
import { useTimedFrame } from '../meter/timing.ts';
import { poll } from '../net/poll.ts';
import { say } from '../hud/say.ts';
import { environment, shownNow } from './environment.ts';
import { ISS_LEAD, ISS_OLD, issLine, Station, type IssAt, type Pass } from './iss.ts';
import { light } from './materials.ts';
import { Trains, wayTo } from './starlink.ts';
import { satellites, type Seen } from './stars.ts';

const HOUR = 3_600_000, ASK = 6 * HOUR;
/** How far ahead it is looked for, and how often (ms). */
const AHEAD = 3 * HOUR, LOOK = 0.25 * HOUR;
/** `?iss`: as far ahead as there is sure to be one, for weeks go by with all of them in the Earth's shadow (roughly where it will be is enough). */
const TRIAL = 90 * 24 * HOUR;
/** Its light comes and goes in the Earth's shadow over some seconds. */
const FADE = 4;

/** Dev, in any build: minutes until it comes. */
const minutes = (key: string) => { const v = new URLSearchParams(typeof location === 'undefined' ? '' : location.search).get(key); return v !== null && Number(v) >= 0 && v.trim() !== '' ? Number(v) : null; };
const soon = minutes('iss'), soonTrain = soon === null ? minutes('starlink') : null, trial = soon !== null || soonTrain !== null;

/** From now until a fine time one sees it begins in `min` minutes (some are over in half a minute, low down). */
function shiftTo(s: Station, min: number): number {
    const end = s.epoch + TRIAL;
    let p = s.next(environment.now, end);
    while (p && p.top < 30) p = s.next(p.end + 60_000, end);
    return p ? p.start - min * 60_000 - environment.now : 0;
}

export const Iss = component((ctx) => {
    let station: Station | null = null, trains: Trains | null = null, line = '', from = 0, pass: Pass | null = null, told = 0, lookAt = 0, shift = 0;
    const old = trial ? TRIAL : ISS_OLD;
    const pollers = [poll(async () => {
        try {
            const r = await (await fetch(ISS_PATH)).json() as IssReply;
            if (!r.line1) return 0.25 * HOUR;
            if (r.line1 === line) return;
            line = r.line1; station = Station.from(r.line1, r.line2, old); lookAt = 0;
            if (station && soon !== null) shift = shiftTo(station, soon);
        } catch { return 0.25 * HOUR; }
    }, ASK), poll(async () => {
        try {
            const r = await (await fetch(STARLINK_PATH)).json() as StarlinkReply;
            if (!('at' in r)) return 0.25 * HOUR;
            if (r.at === from) return;
            from = r.at; trains = new Trains(r.sats, old);
            const one = trains.all[trains.all.length >> 3];
            if (one && soonTrain !== null) shift = shiftTo(one.at, soonTrain);
        } catch { return 0.25 * HOUR; }
    }, ASK)];
    const p: IssAt = { elevation: 0, azimuth: 0, far: 0, sunlit: false }, spot: Seen = { x: 0, y: 1, z: 0, kind: 0, k: 0, named: true }, seen: Seen[] = [];
    satellites.seen = seen;

    useTimedFrame('himmel', (_, dt) => {
        // (the clock of the sky, which ?time and ?date move; on the way there in a trial, its own)
        const now = shift ? environment.now + shift : shownNow();
        seen.length = 0;
        trains?.see(now, dt, seen);
        if (station && (now >= lookAt || now < lookAt - LOOK)) { lookAt = now + LOOK; if (!pass || now > pass.end) pass = station.next(now, now + AHEAD); }
        const near = station && pass && now > pass.start - 1.5 * ISS_LEAD && now < pass.end + 60_000;
        if (!near) { spot.k = 0; return; }
        if (now < pass!.start && pass!.start - now <= ISS_LEAD && told !== pass!.start) {
            told = pass!.start;
            // nobody sees it through a grey sky
            if (light.grey < 0.6) say(issLine(pass!, now), 9000);
        }
        spot.k = Math.max(0, Math.min(1, spot.k + (station!.seen(now, p) ? dt : -dt) / FADE));
        if (spot.k <= 0) return;
        wayTo(p, spot);
        // (first: it has its place and its name however many the others are)
        seen.unshift(spot);
    });
    ctx.onUnmounted(() => { for (const q of pollers) q.stop(); satellites.seen = []; });
    return () => null;
});
