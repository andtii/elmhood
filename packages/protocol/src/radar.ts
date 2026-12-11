// The rain radar over Älmhult: MET Norway's nowcast (api.met.no, CC BY 4.0, no key), how hard it
// rains or snows in the town every five minutes, now and for the next two hours. Read by
// WeatherCache (weather.ts) for everyone together.
//
// Their terms (https://api.met.no/doc/TermsOfService): say who you are in the User-Agent, never ask
// again before the reply's Expires, ask with If-Modified-Since, at most 4 decimals in the place, and
// credit them (the menu does).

export const RADAR_URL = 'https://api.met.no/weatherapi/nowcast/2.0/complete?lat=56.551&lon=14.137';
export const RADAR_AGENT = 'elmhood.com https://elmhood.com';

const MIN = 60_000, HOUR = 60 * MIN;
/** What fell this long ago is kept: the ground is wet from it. */
const BACK = 2 * HOUR;

/** mm an hour falling, as water, at `t` (epoch ms): rising times, five minutes apart. */
export type RadarStep = { t: number; mm: number };
/** `at`: when it was seen (epoch ms); the steps after that are where the rain is heading. */
export type Radar = { at: number; steps: RadarStep[] };

type NowcastStep = { time?: string; data?: { instant?: { details?: { precipitation_rate?: number } } } };
type Nowcast = { properties?: { meta?: { updated_at?: string; radar_coverage?: string }; timeseries?: NowcastStep[] } };

/** The nowcast after `before` (what fell before it starts is kept from there); null: the radar doesn't see the town. */
export function radarFrom(reply: unknown, before: Radar | null = null): Radar | null {
    const p = (reply as Nowcast | null)?.properties;
    const at = Date.parse(p?.meta?.updated_at ?? '');
    if (p?.meta?.radar_coverage !== 'ok' || !Number.isFinite(at) || !Array.isArray(p.timeseries)) return null;
    const steps: RadarStep[] = [];
    for (const s of p.timeseries) {
        const t = Date.parse(s?.time ?? ''), mm = s?.data?.instant?.details?.precipitation_rate;
        if (Number.isFinite(t) && typeof mm === 'number' && mm >= 0) steps.push({ t, mm });
    }
    steps.sort((a, b) => a.t - b.t);
    if (!steps.length) return null;
    const from = steps[0].t;
    return { at, steps: [...(before?.steps ?? []).filter((s) => s.t < from && s.t >= from - BACK), ...steps] };
}

/** mm an hour falling at `t`, between the steps; null when it isn't known. */
export function radarRate(r: Radar, t: number): number | null {
    const s = r.steps, n = s.length;
    // the first step of a reply just read may be a minute or two ahead
    if (!n || t < s[0].t - 5 * MIN || t > s[n - 1].t) return null;
    if (t <= s[0].t) return s[0].mm;
    let i = 1;
    while (s[i].t < t) i++;
    const a = s[i - 1], b = s[i];
    // a hole (nobody asked for a while): not known
    if (b.t - a.t > 16 * MIN) return null;
    return a.mm + (b.mm - a.mm) * ((t - a.t) / (b.t - a.t));
}

/** mm that fell in the hour up to `t`, as far as it is known. */
export function radarFell(r: Radar, t: number): number {
    let mm = 0;
    for (let m = 2.5; m < 60; m += 5) mm += (radarRate(r, t - m * MIN) ?? 0) / 12;
    return mm;
}
