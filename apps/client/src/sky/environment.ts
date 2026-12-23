// The one answer to "what is it like outside now": Älmhult's time of day, date, daylight and
// weather, the same for every player (the server clock and SMHI's forecast). A plain object,
// updated once a frame by <EnvironmentTick> (Environment.tsx), first in the canvas; everything
// else (sky, sounds, people, shops) just reads its fields.
//
// Dev, in any build: ?time=16.5 (Swedish local hour, stands still), ?date=2026-06-21,
// ?weather=snow|rain|shower|fog|clear|fair|cloudy|winter|frost|haze. `now` stays the real shared clock, so trains and
// everything else that moves goes on as usual.
import { WEATHER_PATH, fromSwedish, toSwedish, type WeatherReply } from '@elmhood/protocol';
import { serverNow } from '../net/clock.ts';
import { poll } from '../net/poll.ts';
import { daylightOf, sunAt, type SkyPos } from './sun.ts';
import { asIn, fairWeather, showerNow, snowHere, weatherFrom, weatherOverride, wintry, type Weather } from './weather.ts';

export interface Environment {
    /** shared server time, ms (serverNow()) */
    now: number;
    /** Swedish local time of day, 0..24 (fractional) */
    hour: number;
    /** Swedish local date, YYYY-MM-DD */
    date: string;
    /** 1 = Monday .. 7 = Sunday, Swedish local */
    weekday: number;
    /** degrees above the horizon (negative at night) */
    sunElevation: number;
    /** 0 night .. 1 full day (smooth through dusk) */
    daylight: number;
    /** °C */
    airTemperature: number;
    /** m/s */
    wind: number;
    /** degrees, where the wind comes FROM (meteorological) */
    windDirection: number;
    /** 0..1 */
    cloudCover: number;
    /** 0..1 intensity */
    rain: number;
    /** 0..1 intensity */
    snowfall: number;
    /** 0..1 on the ground */
    snowCover: number;
    /** 0..1 ground wetness (after rain) */
    wetness: number;
    /** 0..1 frost, and ice on the roads */
    ice: number;
    /** 0..1 */
    fog: number;
    /** 0..1: how much of a shower is about, falling now or just gone (showerNow) */
    shower: number;
}

const DAY = 86_400_000, HOUR = 3_600_000;

export type Overrides = { hour: number | null; date: string | null; weather: (Partial<Weather> & { shower?: number }) | null; noClouds: boolean };

/** The URL's ?time, ?date and ?weather (what isn't a time, a date or a weather is ignored), and ?clouds=off: a sky without them, and none before
 *  the sun, to price them (pnpm perf) and to compare two pictures. */
export function parseOverrides(q: URLSearchParams): Overrides {
    const time = q.get('time'), date = q.get('date');
    const hour = time === null || time.trim() === '' ? NaN : /^\d{1,2}:\d\d$/.test(time) ? Number(time.split(':')[0]) + Number(time.split(':')[1]) / 60 : Number(time);
    const okDate = date !== null && /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date);
    return { hour: hour >= 0 && hour < 24 ? hour : null, date: okDate ? date : null, weather: weatherOverride(q.get('weather')), noClouds: q.get('clouds') === 'off' };
}

/** The moment the town shows at real moment `now`: the same one, unless the URL says otherwise. */
export function shownTime(now: number, o: Overrides): number {
    if (o.hour === null && o.date === null) return now;
    const local = toSwedish(now);
    const day = o.date !== null ? Date.parse(o.date) : Math.floor(local / DAY) * DAY;
    return fromSwedish(day + (o.hour !== null ? o.hour * HOUR : local % DAY));
}

export const overrides = parseOverrides(new URLSearchParams(typeof location === 'undefined' ? '' : location.search));

/** Show another hour, date or weather from now on (the probe's `sky` hook, for checks). */
export function setOverrides(q: string) {
    Object.assign(overrides, parseOverrides(new URLSearchParams(q)));
    settled = false; nextLook = 0; dayNo = NaN;
}

export const environment: Environment = {
    now: 0, hour: 12, date: '1970-01-01', weekday: 4, sunElevation: 30, daylight: 1, ...fairWeather(6), shower: 0,
};

/** The moment the sky shows (`environment.now` with ?time and ?date): for the sun and the moon. */
export const shownNow = () => shownTime(environment.now, overrides);

// ---------- the forecast: one poller for the whole client ----------

const POLL = 5 * 60_000;
let reply: WeatherReply | null = null;
let polling = false;

/** SMHI's forecast as /weather gives it (the radio's DJs read it too), or null before it arrives. */
export const forecast = (): WeatherReply | null => reply;

/** Asks for the forecast; without one, again in a minute. */
async function askWeather(): Promise<number | void> {
    try {
        const r = await fetch(WEATHER_PATH);
        const j = r.ok ? await r.json() as WeatherReply | null : null;
        if (!Array.isArray(j?.timeSeries)) return 60_000;
        reply = j; nextLook = 0;
    } catch { return 60_000; }
}

/** Start asking for the weather (once): every 5 minutes, and only while the page is visible. */
export function startWeather() {
    if (polling) return;
    polling = true;
    poll(askWeather, POLL);
}

/** The weather at real moment `at`, shown in month `month`: the forecast's (without one a fair day of that month), and what the URL says. With
 *  `?date=` in another month it is as warm as that month is: nobody is to sit in a July garden in a woolly hat because it is December here. */
export function weatherFor(at: number, month: number): Weather {
    const real = reply && weatherFrom(reply, at);
    return { ...(!real ? fairWeather(month) : overrides.date === null ? real : asIn(real, month, new Date(toSwedish(at)).getUTCMonth() + 1)), ...overrides.weather };
}

// ---------- the tick ----------

const KEYS = ['airTemperature', 'wind', 'windDirection', 'cloudCover', 'rain', 'snowfall', 'snowCover', 'wetness', 'ice', 'fog'] as const;
/** How fast shown weather follows the forecast (s): nothing in the sky changes in one frame. */
const EASE = 20;
const sun: SkyPos = { elevation: 0, azimuth: 0 };
let target: Weather | null = null, shower = 0, settled = false;
let nextLook = 0, dayNo = NaN, snowWas = false;

/** Once a frame. Allocates only when the day or the weather it is heading for changes. */
export function updateEnvironment(dt: number, now = serverNow()) {
    const e = environment;
    e.now = now;
    const shown = shownTime(now, overrides), local = toSwedish(shown), d = Math.floor(local / DAY);
    e.hour = (local - d * DAY) / HOUR;
    if (d !== dayNo) {
        dayNo = d;
        e.date = new Date(d * DAY).toISOString().slice(0, 10);
        e.weekday = ((((d + 3) % 7) + 7) % 7) + 1;   // day 0 was a Thursday
        nextLook = 0;
    }
    sunAt(shown, sun);
    e.sunElevation = sun.elevation;
    e.daylight = daylightOf(sun.elevation);

    if (now >= nextLook || now < nextLook - 60_000 || snowHere.on !== snowWas) {
        nextLook = now + 10_000;
        // the real weather, also with ?time: the forecast is for now
        const real = weatherFor(now, Number(e.date.slice(5, 7)));
        target = snowHere.on ? { ...wintry(real), ...overrides.weather } : real;
        snowWas = snowHere.on;
        shower = overrides.weather ? overrides.weather.shower ?? 0 : snowHere.on || !reply ? 0 : showerNow((m) => weatherFrom(reply!, now - m * 60_000)?.rain ?? 0);
    }
    if (!target) return;
    const snap = !settled, k = snap ? 1 : 1 - Math.exp(-Math.min(dt, 1) / EASE);
    for (const key of KEYS) {
        if (key === 'windDirection') {
            const turn = ((target[key] - e[key] + 540) % 360) - 180;
            e[key] = (e[key] + turn * k + 360) % 360;
        } else e[key] += (target[key] - e[key]) * k;
    }
    e.shower += (shower - e.shower) * k;
    // until the first forecast arrives there is nothing to ease from: take it as it comes
    settled = reply !== null;
}
