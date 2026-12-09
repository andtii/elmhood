// `GET /weather`: Älmhult's weather for the radio's DJs (docs/design/radio.md, "Live talk"), from
// SMHI's open point forecast (snow1g, CC BY 4.0, no key). Answered on elmhood.com by the Worker's
// Durable Object (no game server container needed) and in dev by a Vite middleware, with this cache:
// one request to SMHI for everyone at most every 30 minutes, and only while someone asks.
// Failures wait 1 minute, doubling to an hour; the last good forecast is kept 6 hours. The reply is
// always 200: with no forecast it has no rows, and the DJ says the time only.

export const WEATHER_PATH = '/weather';
export const SMHI_URL = 'https://opendata-download-metfcst.smhi.se/api/category/snow1g/version/1/geotype/point/lon/14.137/lat/56.551/data.json';

const MIN = 60_000, HOUR = 60 * MIN;
const FRESH = 30 * MIN, KEEP = 6 * HOUR, FIRST_WAIT = MIN, MAX_WAIT = HOUR;

export type ForecastRow = { time: string; data: { air_temperature: number; symbol_code: number; wind_speed: number } };
type SmhiRow = { time?: string; data?: Record<string, unknown> };

/**
 * SMHI's rows from 3 h before `now` to 12 h after, with only what the radio uses, in SMHI's own
 * shape (so `weatherAt` in radioTalk.ts reads both).
 */
export function trimForecast(smhi: unknown, now: number, ahead = 12 * HOUR): { timeSeries: ForecastRow[] } {
    const rows = (smhi as { timeSeries?: SmhiRow[] })?.timeSeries;
    const out: ForecastRow[] = [];
    if (!Array.isArray(rows)) return { timeSeries: out };
    for (const r of rows) {
        const t = Date.parse(r?.time ?? ''), d = r?.data ?? {};
        if (!Number.isFinite(t) || t < now - 3 * HOUR || t > now + ahead) continue;
        const temp = d.air_temperature, sym = d.symbol_code, wind = d.wind_speed;
        if (typeof temp !== 'number' || typeof sym !== 'number') continue;
        out.push({ time: new Date(t).toISOString(), data: { air_temperature: temp, symbol_code: sym, wind_speed: typeof wind === 'number' ? wind : 0 } });
    }
    return { timeSeries: out };
}

/** The forecast for everyone: fetched on demand, cached, backed off. */
export class WeatherCache {
    private rows: ForecastRow[] = [];
    private got = -Infinity;
    private next = 0;
    private wait = FIRST_WAIT;
    private pending: Promise<void> | null = null;

    private readonly get: (url: string) => Promise<Response>;
    private readonly clock: () => number;
    private readonly url: string;

    constructor(get: (url: string) => Promise<Response> = (u) => fetch(u, { headers: { accept: 'application/json' } }), clock: () => number = Date.now, url = SMHI_URL) {
        this.get = get;
        this.clock = clock;
        this.url = url;
    }

    private async refresh(now: number) {
        try {
            const res = await this.get(this.url);
            if (!res.ok) throw new Error(`SMHI ${res.status}`);
            // keep a day ahead, so a forecast kept for hours still covers the next 12
            const rows = trimForecast(await res.json(), now, 24 * HOUR).timeSeries;
            if (!rows.length) throw new Error('SMHI: no rows');
            this.rows = rows;
            this.got = now;
            this.next = now + FRESH;
            this.wait = FIRST_WAIT;
        } catch {
            this.next = now + this.wait;
            this.wait = Math.min(MAX_WAIT, this.wait * 2);
        }
    }

    async reply(): Promise<Response> {
        const now = this.clock();
        if (now >= this.next) {
            this.pending ??= this.refresh(now).finally(() => { this.pending = null; });
            await this.pending;
        }
        const rows = now - this.got <= KEEP ? trimForecast({ timeSeries: this.rows }, now).timeSeries : [];
        return new Response(JSON.stringify({ timeSeries: rows, source: 'SMHI (CC BY 4.0)' }), {
            headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300' },
        });
    }
}
