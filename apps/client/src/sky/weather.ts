// The weather at a moment as the game shows it (how hard it rains, how white the ground is), from
// SMHI's hourly rows, the last measured snow depth, what is measured by the road just now and where
// the rain radar sees rain (`GET /weather`, packages/protocol/src/weather.ts).
// Pure: every client that has the same forecast shows the same weather. Tested in sky.test.ts.
import { radarFell, radarRate, type ForecastData, type Measured, type Radar, type WeatherReply } from '@elmhood/protocol';

/** The weather's fields of `environment` (environment.ts says what each one is). */
export type Weather = {
    airTemperature: number; wind: number; windDirection: number; cloudCover: number;
    rain: number; snowfall: number; snowCover: number; wetness: number; ice: number; fog: number;
};

/** With no forecast: a fair day, about as warm as Älmhult usually is that month. */
const MONTH_TEMP = [-1, -1, 2, 6, 11, 15, 17, 16, 12, 7, 3, 0];
/** Snow laid where it is needed whatever the forecast says (the lit track's ski area in its season,
 *  elljus/state.ts): `on` while the player is there. The rest of the town has the real weather. */
export const snowHere = { on: false };

/** The weather in a place with laid snow: white ground, snow instead of rain, no warmer than −1 °C. */
export function wintry(w: Weather): Weather {
    return { ...w, snowCover: 1, snowfall: Math.max(w.snowfall, w.rain), rain: 0, wetness: 0, airTemperature: Math.min(w.airTemperature, -1) };
}

export function fairWeather(month: number): Weather {
    return { airTemperature: MONTH_TEMP[month - 1] ?? 8, wind: 3, windDirection: 225, cloudCover: 0.35, rain: 0, snowfall: 0, snowCover: 0, wetness: 0, ice: 0, fog: 0 };
}

/** Weather `w` of month `now` as it is shown in month `month` (?date=): as warm as that one is. */
export const asIn = (w: Weather, month: number, now: number): Weather => (month === now ? w : { ...w, airTemperature: fairWeather(month).airTemperature });

const HOUR = 3_600_000;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** mm an hour -> 0..1: drizzle already shows, 4 mm/h is pouring. */
export const intensity = (mm: number) => (mm < 0.05 ? 0 : clamp(Math.sqrt(mm / 4)));

/** Visibility in km -> 0..1: clear from 8 km, thick at 100 m. */
export const fogOf = (km: number) => clamp(1 - Math.log10(Math.max(km, 0.1) / 0.1) / Math.log10(80));

// SMHI's symbols: what falls when the row itself says it does (mean amounts round small falls to 0)
const RAIN = new Set([8, 9, 10, 11, 18, 19, 20, 21]), SLEET = new Set([12, 13, 14, 22, 23, 24]), SNOW = new Set([15, 16, 17, 25, 26, 27]);
/** Cloud by symbol, when the row has no cloud cover of its own. */
const CLOUD = [0, 0, 0.15, 0.4, 0.5, 0.75, 1];

/** What falls in a row's hour: mm, and the share of it that is snow. */
export function falls(d: ForecastData): { mm: number; frozen: number } {
    const s = d.symbol_code;
    let mm = d.precipitation_amount_mean ?? 0;
    if (RAIN.has(s) || SLEET.has(s) || SNOW.has(s)) mm = Math.max(mm, 0.1);
    if (mm <= 0) return { mm: 0, frozen: 0 };
    const part = d.precipitation_frozen_part;
    const frozen = part !== undefined && part >= 0 && mm >= 0.1 && d.precipitation_amount_mean ? clamp(part / 100)
        : SNOW.has(s) ? 1 : SLEET.has(s) ? 0.5 : RAIN.has(s) ? 0 : d.air_temperature <= 0.5 ? 1 : 0;
    return { mm, frozen };
}

/** The weather at `at` (epoch ms); null without a forecast that covers it. */
export function weatherFrom(reply: WeatherReply, at: number): Weather | null {
    const rows = reply.timeSeries.map((r) => ({ t: Date.parse(r.time), d: r.data })).filter((r) => Number.isFinite(r.t)).sort((a, b) => a.t - b.t);
    if (!rows.length || at > rows[rows.length - 1].t + 2 * HOUR || at < rows[0].t - 2 * HOUR) return null;
    let i = 0;
    while (i < rows.length - 1 && rows[i].t <= at) i++;
    // `b` is the row whose hour we are in (its precipitation fell in the hour up to it)
    const b = rows[i], a = rows[Math.max(0, i - 1)];
    const k = b.t > a.t ? clamp((at - a.t) / (b.t - a.t)) : 1;
    const mix = (x: number, y: number) => x + (y - x) * k;
    const cloud = (d: ForecastData) => (d.cloud_area_fraction !== undefined ? clamp(d.cloud_area_fraction / 8) : CLOUD[Math.min(6, d.symbol_code)]);
    const fog = (d: ForecastData) => Math.max(d.visibility_in_air !== undefined ? fogOf(d.visibility_in_air) : 0, d.symbol_code === 7 ? 0.5 : 0);
    // the short way round the compass
    const wa = a.d.wind_from_direction ?? 225, wb = b.d.wind_from_direction ?? wa;
    const turn = ((wb - wa + 540) % 360) - 180;
    const f = falls(b.d);
    const ground = groundAt(rows, reply.snow ?? null, at);
    const measured = reply.measured ?? null;
    const w = withMeasured({
        airTemperature: mix(a.d.air_temperature, b.d.air_temperature),
        wind: mix(a.d.wind_speed, b.d.wind_speed),
        windDirection: (((wa + turn * k) % 360) + 360) % 360,
        cloudCover: Math.max(mix(cloud(a.d), cloud(b.d)), f.mm > 0 ? 0.8 : 0),
        rain: intensity(f.mm * (1 - f.frozen)),
        snowfall: intensity(f.mm * f.frozen),
        fog: mix(fog(a.d), fog(b.d)),
        ice: 0,
        ...ground,
    }, measured, at);
    if (!reply.radar) return w;
    // the radar can't tell rain from snow: the station can, or else the forecast, or the cold
    const fresh = measured && trust(measured.at, at) > 0.5 ? measured : null;
    const frozen = fresh && fresh.falling > 0 ? fresh.frozen : f.mm > 0 ? f.frozen : clamp((2 - w.airTemperature) / 2);
    return withRadar(w, reply.radar, frozen, fresh?.falling ?? 0, at);
}

const MIN = 60_000;

/** How much what was measured at `m` still says about `at`: all for 20 minutes, less and less until 45. */
const trust = (m: number, at: number) => clamp((45 * MIN - Math.abs(at - m)) / (25 * MIN));

/**
 * The forecast's weather, as what was measured by the road just now says it really is: fully for
 * 20 minutes, less and less until 45. The wind stays the forecast's (the station stands in a wood).
 */
export function withMeasured(w: Weather, m: Measured | null, at: number): Weather {
    const k = m ? trust(m.at, at) : 0;
    if (!m || k === 0) return w;
    const mix = (x: number, y: number) => x + (y - x) * k;
    const t = mix(w.airTemperature, m.airTemperature);
    // a dry road grips at about 0.8; wet it does too, nearly, so only below freezing is it ice
    const ice = m.grip >= 0 && t < 2 ? clamp((0.75 - m.grip) / 0.45) : 0;
    const rain = m.falling * (1 - m.frozen);
    let wetness = w.wetness;
    if (rain > 0.2) wetness = Math.max(wetness, 0.7 * k);
    else if (m.falling === 0 && m.grip >= 0.78) wetness = mix(wetness, Math.min(wetness, 0.1));
    return {
        ...w,
        airTemperature: t,
        rain: mix(w.rain, intensity(rain)),
        snowfall: mix(w.snowfall, intensity(m.falling * m.frozen)),
        cloudCover: m.falling > 0 ? Math.max(w.cloudCover, 0.8 * k) : w.cloudCover,
        fog: m.visibility >= 0 ? mix(w.fog, fogOf(m.visibility)) : w.fog,
        wetness,
        ice: ice * k,
    };
}

/**
 * The weather with the rain where the radar sees it: it starts and stops over the town on the
 * minute, and the clouds come in during the 20 minutes before. `frozen`: the share of it that is
 * snow; `station`: mm an hour the road station 5 km away measures (the radar misses drizzle).
 * A picture counts fully for half an hour, less and less until an hour.
 */
export function withRadar(w: Weather, r: Radar, frozen: number, station: number, at: number): Weather {
    const rate = radarRate(r, at), k = clamp((60 * MIN - (at - r.at)) / (30 * MIN));
    if (rate === null || k === 0) return w;
    const mix = (x: number, y: number) => x + (y - x) * k;
    const mm = Math.max(rate, Math.min(0.5, station));
    let cloud = 0;
    for (let m = 0; m <= 20; m += 5) if ((radarRate(r, at + m * MIN) ?? 0) >= 0.1) cloud = Math.max(cloud, 1 - m / 25);
    return {
        ...w,
        rain: mix(w.rain, intensity(mm * (1 - frozen))),
        snowfall: mix(w.snowfall, intensity(mm * frozen)),
        cloudCover: Math.max(w.cloudCover, 0.9 * cloud * k),
        wetness: Math.max(w.wetness, clamp(radarFell(r, at) * (1 - frozen) * 2.5) * k),
    };
}

/** How wet and how white the ground is, from the hours that have passed. */
function groundAt(rows: { t: number; d: ForecastData }[], snow: WeatherReply['snow'], at: number) {
    let cm = snow && snow.at <= at ? snow.depth * 100 : 0, wet = 0;
    const since = snow?.at ?? -Infinity;
    for (const r of rows) {
        const from = r.t - HOUR;                 // the row's hour
        if (from >= at) break;
        const h = Math.min(1, (at - from) / HOUR), d = r.d, f = falls(d);
        // the ground dries in about three hours; slower in damp, cold air
        const dry = 1 - (d.relative_humidity ?? 75) / 100;
        wet = clamp(wet + h * (f.mm * (1 - f.frozen) * 2.5 - (0.1 + dry) * (d.air_temperature > 0 ? 0.6 + d.air_temperature * 0.03 : 0.3)));
        if (r.t <= since) continue;              // already in the measured depth
        cm += h * f.mm * f.frozen;               // 1 mm of snowfall is about 1 cm of snow
        if (d.air_temperature > 0) cm -= h * (d.air_temperature * 0.12 + f.mm * (1 - f.frozen) * 0.3);
        if (cm < 0) cm = 0;
    }
    // melting snow leaves the ground wet
    const t = rows.find((r) => r.t >= at)?.d.air_temperature ?? 0;
    return { wetness: cm > 0 && t > 0 ? Math.max(wet, 0.5) : wet, snowCover: smooth(cm, 0, 3) };
}

/** The wind as a speed over the ground (m/s; x east, z south): it blows away from where it comes from. */
export function windVector(speed: number, from: number, out: { x: number; z: number }) {
    const a = (from * Math.PI) / 180;
    out.x = -Math.sin(a) * speed;
    out.z = Math.cos(a) * speed;
    return out;
}

/** How long after the rain it may still stand there (min): as long as the shower is near enough to be lit. */
export const LINGERS = 14;

/** How much of a shower there is about, 0..1: what falls now or fell in the last minutes. `rain(m)`: how hard it rained `m` minutes ago. */
export function showerNow(rain: (minutesAgo: number) => number): number {
    let most = 0;
    for (let m = 0; m < LINGERS; m += 2) most = Math.max(most, rain(m) * (1 - m / LINGERS));
    return most;
}

/** What falls, 0..1 intensity each. */
export type Falling = { rain: number; snow: number };
/** A shower one sees from afar: `min` minutes until it is here (below 0: since it went), how hard it falls in it, and how much of it is snow (0..1). */
export type SeenShower = { min: number; hard: number; snow: number };
/** How long before it comes, and after it has gone, it can be seen (min). */
export const SHOWER_SEEN = 24;
/** So hard must it fall to be a shower one sees. */
const FALLS = 0.12;

/** The shower about, of rain or snow. Null: none, or it falls here now. `falling(m)`: what falls `m` minutes from now. */
export function showerWay(falling: (min: number) => Falling): SeenShower | null {
    const all = (m: number) => { const f = falling(m); return Math.min(1, f.rain + f.snow); };
    if (all(0) >= FALLS) return null;
    for (let m = 1; m <= SHOWER_SEEN; m++) for (const way of [1, -1]) {
        const here = all(m * way);
        if (here < FALLS) continue;
        // (between the minutes, so that it comes evenly)
        const before = all((m - 1) * way), at = m - 1 + (FALLS - before) / (here - before);
        let hard = 0, rain = 0, snow = 0;
        for (let k = 0; k < 10; k += 2) { const f = falling((m + k) * way); hard = Math.max(hard, Math.min(1, f.rain + f.snow)); rain += f.rain; snow += f.snow; }
        return { min: way * Math.max(0.5, at), hard, snow: snow / (rain + snow) };
    }
    return null;
}

/** `?weather=`: what the sky and the ground look like instead of the forecast. */
export function weatherOverride(name: string | null): (Partial<Weather> & { shower?: number; seen?: SeenShower }) | null {
    const dry = { rain: 0, snowfall: 0, snowCover: 0, wetness: 0, ice: 0, fog: 0 };
    switch (name) {
        // a clear, cold morning: frost on the grass and ice on the streets
        case 'frost': return { ...dry, cloudCover: 0.1, ice: 0.8, airTemperature: -6, wind: 1 };
        case 'clear': return { ...dry, cloudCover: 0.05, wind: 2 };
        case 'fair': return { ...dry, cloudCover: 0.35, wind: 4 };
        case 'cloudy': return { ...dry, cloudCover: 1, wind: 5 };
        case 'rain': return { ...dry, cloudCover: 1, rain: 0.7, wetness: 1, wind: 7, fog: 0.15 };
        // it has just rained, and the sun is out: a rainbow opposite it (rainbow.ts)
        // a shower that is seven minutes off, on the side the wind comes from (curtain.ts), and one that has just gone
        case 'coming': return { ...dry, cloudCover: 0.5, wind: 5, windDirection: 225, seen: { min: 7, hard: 0.6, snow: 0 } };
        case 'snowcoming': return { ...dry, cloudCover: 0.45, snowCover: 1, airTemperature: -3, wind: 5, windDirection: 225, seen: { min: 7, hard: 0.6, snow: 1 } };
        case 'near': return { ...dry, cloudCover: 0.8, wind: 6, windDirection: 225, seen: { min: 2, hard: 0.8, snow: 0 } };
        case 'gone': return { ...dry, cloudCover: 0.4, wetness: 0.9, wind: 5, windDirection: 225, shower: 0.5, seen: { min: -7, hard: 0.6, snow: 0 } };
        case 'shower': return { ...dry, cloudCover: 0.4, wetness: 0.9, wind: 5, shower: 0.7 };
        case 'snow': return { ...dry, cloudCover: 1, snowfall: 0.7, snowCover: 1, airTemperature: -3, wind: 3, fog: 0.2 };
        // after the snow: a white town under a clear sky
        case 'winter': return { ...dry, cloudCover: 0.1, snowCover: 1, airTemperature: -6, wind: 2 };
        case 'haze': return { ...dry, cloudCover: 1, fog: 0.35, wind: 1 };
        case 'fog': return { ...dry, cloudCover: 1, fog: 0.85, wind: 1, wetness: 0.3 };
        default: return null;
    }
}
