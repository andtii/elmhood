// `GET /weather`: Älmhult's weather, for the sky, the ground and the radio's DJs
// (docs/design/radio.md, "Live talk"), from SMHI's open data (CC BY 4.0, no key): the point
// forecast (snow1g) and, for the snow on the ground, the snow depth measured every morning at the
// nearest station that does (Pjätteryd, 10 km away). Answered on elmhood.com by the Worker's
// Durable Object (no game server container needed) and in dev by a Vite middleware, with this cache:
// one request to SMHI for everyone at most every 30 minutes (the snow depth every 3 hours), and only
// while someone asks. Failures wait 1 minute, doubling to an hour; the last good forecast is kept
// 6 hours. The reply is always 200: with no forecast it has no rows, and the DJ says the time only.
//
// With a Trafikverket key it also says what is measured just now by the road 5 km away
// (roadWeather.ts), read at most every 5 minutes, and with `radar` where the rain radar sees rain
// (radar.ts), as often.
import { feedAfter, type Feed } from './serverStats.ts';
import { RADAR_AGENT, RADAR_URL, radarFrom, type Radar } from './radar.ts';
import { MEASURED_KEEP, TRAFIKVERKET_URL, measuredFrom, roadQuery, type Measured, type RoadReply } from './roadWeather.ts';

export const WEATHER_PATH = '/weather';
export const SMHI_URL = 'https://opendata-download-metfcst.smhi.se/api/category/snow1g/version/1/geotype/point/lon/14.137/lat/56.551/data.json';
/** Snow depth (parameter 8, metres, once a day at 06 UTC) at Pjätteryd. */
export const SNOW_URL = 'https://opendata-download-metobs.smhi.se/api/version/1.0/parameter/8/station/64380/period/latest-months/data.json';

const MIN = 60_000, HOUR = 60 * MIN;
const FRESH = 30 * MIN, KEEP = 6 * HOUR, FIRST_WAIT = MIN, MAX_WAIT = HOUR;
/** Hours already gone that are kept: the ground is wet or white from what fell in them. */
const BACK = 24 * HOUR, SNOW_FRESH = 3 * HOUR, SNOW_KEEP = 3 * 24 * HOUR;
const ROAD_FRESH = 5 * MIN, RADAR_FRESH = 5 * MIN, RADAR_KEEP = HOUR;

export type ForecastData = {
    /** °C */
    air_temperature: number;
    /** 1..27 (Wsymb2) */
    symbol_code: number;
    /** m/s */
    wind_speed: number;
    /** degrees, where the wind comes from */
    wind_from_direction?: number;
    /** octas, 0..8 */
    cloud_area_fraction?: number;
    /** mm in the hour up to the row's time */
    precipitation_amount_mean?: number;
    /** percent of it that is snow or ice; -9 when none falls */
    precipitation_frozen_part?: number;
    /** km */
    visibility_in_air?: number;
    /** percent */
    relative_humidity?: number;
};
export type ForecastRow = { time: string; data: ForecastData };
/** The snow on the ground when it was last measured: depth in metres, at this epoch ms. */
export type SnowDepth = { depth: number; at: number };
export type WeatherReply = { timeSeries: ForecastRow[]; snow?: SnowDepth | null; measured?: Measured | null; radar?: Radar | null; source?: string };
type SmhiRow = { time?: string; data?: Record<string, unknown> };

const EXTRA = ['wind_from_direction', 'cloud_area_fraction', 'precipitation_amount_mean', 'precipitation_frozen_part',
    'visibility_in_air', 'relative_humidity'] as const;

/**
 * SMHI's rows from 24 h before `now` (as far as they go) to 12 h after, with only what the game
 * uses, in SMHI's own shape (so `weatherAt` in radioTalk.ts reads both).
 */
export function trimForecast(smhi: unknown, now: number, ahead = 12 * HOUR): { timeSeries: ForecastRow[] } {
    const rows = (smhi as { timeSeries?: SmhiRow[] })?.timeSeries;
    const out: ForecastRow[] = [];
    if (!Array.isArray(rows)) return { timeSeries: out };
    for (const r of rows) {
        const t = Date.parse(r?.time ?? ''), d = r?.data ?? {};
        if (!Number.isFinite(t) || t < now - BACK || t > now + ahead) continue;
        const temp = d.air_temperature, sym = d.symbol_code, wind = d.wind_speed;
        if (typeof temp !== 'number' || typeof sym !== 'number') continue;
        const data: ForecastData = { air_temperature: temp, symbol_code: sym, wind_speed: typeof wind === 'number' ? wind : 0 };
        for (const k of EXTRA) { const v = d[k]; if (typeof v === 'number') data[k] = v; }
        out.push({ time: new Date(t).toISOString(), data });
    }
    return { timeSeries: out };
}

/** The newest value in SMHI's snow depth reply, or null (none, or older than three days). */
export function lastSnow(smhi: unknown, now: number): SnowDepth | null {
    const vals = (smhi as { value?: { date?: number; value?: string }[] })?.value;
    if (!Array.isArray(vals)) return null;
    let best: SnowDepth | null = null;
    for (const v of vals) {
        const at = v?.date, depth = Number.parseFloat(v?.value ?? '');
        if (typeof at !== 'number' || !Number.isFinite(depth) || depth < 0 || at > now || at < now - SNOW_KEEP) continue;
        if (!best || at > best.at) best = { depth, at };
    }
    return best;
}

export type WeatherOptions = {
    get?: (url: string, init?: RequestInit) => Promise<Response>;
    clock?: () => number;
    /** Trafikverket's key, for what is measured by the road; without it only the forecast. */
    key?: string;
    /** read the rain radar too */
    radar?: boolean;
};

/** The forecast for everyone: fetched on demand, cached, backed off. */
export class WeatherCache {
    private rows: ForecastRow[] = [];
    private snow: SnowDepth | null = null;
    private snowNext = 0;
    private got = -Infinity;
    private next = 0;
    private wait = FIRST_WAIT;
    private measured: Measured | null = null;
    private roadNext = 0;
    private roadWait = FIRST_WAIT;
    private radar: Radar | null = null;
    /** the Last-Modified of the radar's last reply */
    private radarSeen = '';
    private radarNext: number;
    private radarWait = FIRST_WAIT;
    private pending: Promise<void> | null = null;
    /** how each source has answered, for the admin page */
    readonly feeds = new Map<string, Feed>();
    private said(name: string, ok: boolean, now: number) { this.feeds.set(name, feedAfter(this.feeds.get(name) ?? { name, ok: 0, failed: 0, tried: 0 }, ok, now)); }

    private readonly get: (url: string, init?: RequestInit) => Promise<Response>;
    private readonly clock: () => number;
    private readonly key: string;

    constructor(o: WeatherOptions = {}) {
        this.get = o.get ?? ((u, init) => fetch(u, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(15_000), ...init }));
        this.clock = o.clock ?? Date.now;
        this.key = o.key ?? '';
        this.radarNext = o.radar ? 0 : Infinity;
    }

    /** MET Norway's rules: say who asks, never before Expires, and only for what is new (radar.ts). */
    private async refreshRadar(now: number) {
        if (now < this.radarNext) return;
        try {
            const headers: Record<string, string> = { accept: 'application/json', 'user-agent': RADAR_AGENT };
            if (this.radarSeen) headers['if-modified-since'] = this.radarSeen;
            const res = await this.get(RADAR_URL, { headers });
            if (res.status === 203) console.warn('weather: MET Norway is retiring this version of the nowcast');
            if (res.status !== 304) {
                if (!res.ok) throw new Error(`MET Norway ${res.status}`);
                this.radar = radarFrom(await res.json(), this.radar);
                this.radarSeen = res.headers.get('last-modified') ?? '';
            }
            const expires = Date.parse(res.headers.get('expires') ?? '');
            // half a minute of chance: not everybody's requests at the same moment
            this.radarNext = Math.max(now + RADAR_FRESH, Number.isFinite(expires) ? expires : 0) + Math.random() * 30_000;
            this.radarWait = FIRST_WAIT;
            this.said('Regnradarn', true, now);
        } catch {
            this.said('Regnradarn', false, now);
            this.radarNext = now + this.radarWait;
            this.radarWait = Math.min(MAX_WAIT, this.radarWait * 2);
        }
    }

    private async refreshRoad(now: number) {
        if (!this.key || now < this.roadNext) return;
        try {
            const res = await this.get(TRAFIKVERKET_URL, { method: 'POST', headers: { 'content-type': 'text/xml; charset=utf-8' }, body: roadQuery(this.key) });
            if (!res.ok) throw new Error(`Trafikverket ${res.status}`);
            this.measured = measuredFrom(await res.json() as RoadReply, now) ?? this.measured;
            this.roadNext = now + ROAD_FRESH;
            this.roadWait = FIRST_WAIT;
            this.said('Vägstationen', true, now);
        } catch {
            this.said('Vägstationen', false, now);
            this.roadNext = now + this.roadWait;
            this.roadWait = Math.min(MAX_WAIT, this.roadWait * 2);
        }
    }

    private async refreshSnow(now: number) {
        if (now < this.snowNext) return;
        this.snowNext = now + SNOW_FRESH;
        try {
            const res = await this.get(SNOW_URL);
            if (res.ok) this.snow = lastSnow(await res.json(), now) ?? this.snow;
        } catch { /* the last one stays; tried again in three hours */ }
    }

    private async refresh(now: number) {
        await Promise.all([this.refreshForecast(now), this.refreshRoad(now), this.refreshRadar(now)]);
    }

    private async refreshForecast(now: number) {
        if (now < this.next) return;
        const snow = this.refreshSnow(now);
        try {
            const res = await this.get(SMHI_URL);
            if (!res.ok) throw new Error(`SMHI ${res.status}`);
            // keep a day ahead, so a forecast kept for hours still covers the next 12
            const rows = trimForecast(await res.json(), now, 24 * HOUR).timeSeries;
            if (!rows.length) throw new Error('SMHI: no rows');
            // SMHI's reply starts at this hour: the hours before it are the ones we already had
            this.rows = [...this.rows.filter((r) => r.time < rows[0].time), ...rows];
            this.got = now;
            this.next = now + FRESH;
            this.wait = FIRST_WAIT;
            this.said('Prognosen', true, now);
        } catch {
            this.said('Prognosen', false, now);
            this.next = now + this.wait;
            this.wait = Math.min(MAX_WAIT, this.wait * 2);
        }
        await snow;
    }

    async reply(): Promise<Response> {
        const now = this.clock();
        if (now >= this.next || (this.key && now >= this.roadNext) || now >= this.radarNext) {
            this.pending ??= this.refresh(now).finally(() => { this.pending = null; });
            await this.pending;
        }
        const rows = now - this.got <= KEEP ? trimForecast({ timeSeries: this.rows }, now).timeSeries : [];
        if (now - this.got > KEEP) this.rows = [];
        const snow = this.snow && now - this.snow.at <= SNOW_KEEP ? this.snow : null;
        const measured = this.measured && now - this.measured.at <= MEASURED_KEEP ? this.measured : null;
        const radar = this.radar && now - this.radar.at <= RADAR_KEEP ? this.radar : null;
        const source = ['SMHI (CC BY 4.0)', ...(radar ? ['MET Norway (CC BY 4.0)'] : []), ...(measured ? ['Trafikverket'] : [])].join(', ');
        const body: WeatherReply = { timeSeries: rows, snow, measured, radar, source };
        return new Response(JSON.stringify(body), {
            headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60' },
        });
    }
}
