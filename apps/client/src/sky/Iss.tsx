// The space station in the sky: asks our own server for its orbit (GET /iss), finds when one next sees it, says so two minutes
// before and tells stars.ts where its light stands. `?iss=2`: as if the next time one sees it began in two minutes (or so many).
import { component } from 'sigx';
import { ISS_PATH, type IssReply } from '@elmhood/protocol';
import { useTimedFrame } from '../meter/timing.ts';
import { poll } from '../net/poll.ts';
import { say } from '../hud/say.ts';
import { environment, shownNow } from './environment.ts';
import { ISS_LEAD, ISS_OLD, issLine, issMagnitude, Station, type IssAt, type Pass } from './iss.ts';
import { light } from './materials.ts';
import { issSpot } from './stars.ts';

const HOUR = 3_600_000, ASK = 6 * HOUR;
/** How far ahead it is looked for, and how often (ms). */
const AHEAD = 3 * HOUR, LOOK = 0.25 * HOUR;
/** `?iss`: as far ahead as there is sure to be one, for weeks go by with all of them in the Earth's shadow (roughly where it will be is enough). */
const TRIAL = 90 * 24 * HOUR;
/** Its light comes and goes in the Earth's shadow over some seconds. */
const FADE = 4;

const RAD = Math.PI / 180;
/** Dev, in any build: minutes until it comes. */
const soon = (() => { const v = new URLSearchParams(typeof location === 'undefined' ? '' : location.search).get('iss'); return v !== null && Number(v) >= 0 && v.trim() !== '' ? Number(v) : null; })();

export const Iss = component((ctx) => {
    let station: Station | null = null, line = '', pass: Pass | null = null, told = 0, lookAt = 0, shift = 0, k = 0;
    const poller = poll(async () => {
        try {
            const r = await (await fetch(ISS_PATH)).json() as IssReply;
            if (!r.line1) return 0.25 * HOUR;
            if (r.line1 === line) return;
            line = r.line1; station = Station.from(r.line1, r.line2, soon === null ? ISS_OLD : TRIAL); lookAt = 0;
            if (station && soon !== null) {
                const end = station.epoch + TRIAL;
                let p = station.next(environment.now, end);
                while (p && p.top < 30) p = station.next(p.end + 60_000, end);   // (a fine one: some are over in half a minute, low down)
                if (p) shift = p.start - soon * 60_000 - environment.now;
            }
        } catch { return 0.25 * HOUR; }
    }, ASK);
    const p: IssAt = { elevation: 0, azimuth: 0, far: 0, sunlit: false }, spot = { x: 0, y: 1, z: 0, mag: 0 };

    useTimedFrame('himmel', (_, dt) => {
        // (the clock of the sky, which ?time and ?date move; on the way there in ?iss, its own)
        const now = shift ? environment.now + shift : shownNow();
        if (station && (now >= lookAt || now < lookAt - LOOK)) { lookAt = now + LOOK; if (!pass || now > pass.end) pass = station.next(now, now + AHEAD); }
        const near = station && pass && now > pass.start - 1.5 * ISS_LEAD && now < pass.end + 60_000;
        if (!near) { issSpot.at = null; k = 0; return; }
        if (now < pass!.start && pass!.start - now <= ISS_LEAD && told !== pass!.start) {
            told = pass!.start;
            // nobody sees it through a grey sky
            if (light.grey < 0.6) say(issLine(pass!, now), 9000);
        }
        k = Math.max(0, Math.min(1, k + (station!.seen(now, p) ? dt : -dt) / FADE));
        if (k <= 0) { issSpot.at = null; return; }
        const h = p.elevation * RAD, a = p.azimuth * RAD;
        spot.x = Math.cos(h) * Math.sin(a); spot.y = Math.sin(h); spot.z = -Math.cos(h) * Math.cos(a);
        spot.mag = issMagnitude(p.far) + 8 * (1 - k);
        issSpot.at = spot;
    });
    ctx.onUnmounted(() => { poller.stop(); issSpot.at = null; });
    return () => null;
});
