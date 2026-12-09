// Radio talk: which voice clips a DJ needs to say the day, the time and the weather, and which of
// them to play at a moment. Pure and shared: `pnpm radio` renders every clip a station needs
// (tools/scripts/radio.ts), and the client picks the keys to play from the server clock and the
// weather (docs/design/radio.md, "Live talk").
//
// A clip is one whole spoken sentence ("Klockan är kvart över åtta."): sentences joined with a
// short pause sound natural, words glued together don't. Each key has a default Swedish text here;
// a station's own `talk/phrases.txt` can replace it and add variants in its DJ's voice.
//
// Weather is SMHI's open point forecast (snow1g, CC BY 4.0): `weatherAt` reads its JSON.
import { toSwedish } from './events.ts';

export type Phrase = { key: string; text: string };

/** What the DJ needs to know about the weather at one hour. */
export type Weather = {
    /** °C */
    temp: number;
    /** SMHI weather symbol 1..27 (symbol_code / Wsymb2) */
    symbol: number;
    /** m/s, mean wind */
    wind: number;
};

const HOUR = 3_600_000;
const pad = (n: number) => String(n).padStart(2, '0');

// ---------- numbers ----------

const ONES = ['noll', 'ett', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio', 'tio', 'elva', 'tolv',
    'tretton', 'fjorton', 'femton', 'sexton', 'sjutton', 'arton', 'nitton'];
const TENS = ['', '', 'tjugo', 'trettio', 'fyrtio', 'femtio', 'sextio', 'sjuttio', 'åttio', 'nittio'];

/** 0..99 in Swedish words ("tjugoett"). */
export function numberWords(n: number): string {
    if (!Number.isInteger(n) || n < 0 || n > 99) throw new RangeError(`numberWords: ${n}`);
    if (n < 20) return ONES[n];
    return TENS[Math.floor(n / 10)] + (n % 10 ? ONES[n % 10] : '');
}

/** The count of a common-gender noun: "en grad", "tjugoen grader". */
function enWords(n: number): string {
    const w = numberWords(n);
    return w.endsWith('ett') ? w.slice(0, -3) + 'en' : w;
}

// ---------- the time ----------

const HOUR_WORDS = ['tolv', 'ett', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio', 'tio', 'elva'];

/** Swedish local hour and minute, rounded to the nearest five minutes: [hour 0..11, step 0..11]. */
function fiveMinutes(h: number, m: number): [number, number] {
    const q = Math.round((h * 60 + m) / 5) % 288;
    return [Math.floor(q / 12) % 12, q % 12];
}

/** The time as a Swedish speaker says it, to the nearest five minutes: "fem i halv nio". */
export function clockWords(h: number, m: number): string {
    const [hh, step] = fiveMinutes(h, m);
    const cur = HOUR_WORDS[hh], next = HOUR_WORDS[(hh + 1) % 12];
    return [cur, `fem över ${cur}`, `tio över ${cur}`, `kvart över ${cur}`, `tjugo över ${cur}`, `fem i halv ${next}`,
        `halv ${next}`, `fem över halv ${next}`, `tjugo i ${next}`, `kvart i ${next}`, `tio i ${next}`, `fem i ${next}`][step];
}

/** The clip for a time: 12-hour, so 08:15 and 20:15 share "time.08.15" (144 clips). */
export function timePhrase(h: number, m: number): Phrase {
    const [hh, step] = fiveMinutes(h, m);
    return { key: `time.${pad(hh)}.${pad(step * 5)}`, text: `Klockan är ${clockWords(h, m)}.` };
}

// ---------- temperature ----------

export const TEMP_MIN = -30, TEMP_MAX = 35;

/** "temp.m03" for −3 °C, "temp.0", "temp.p12"; whole degrees, clamped to −30..35. */
export function tempPhrase(c: number): Phrase {
    const t = Math.max(TEMP_MIN, Math.min(TEMP_MAX, Math.round(c))) || 0;   // || 0: no −0
    if (t === 0) return { key: 'temp.0', text: 'Just nu är det noll grader i Älmhult.' };
    const a = Math.abs(t), unit = a === 1 ? 'grad' : 'grader';
    return { key: `temp.${t < 0 ? 'm' : 'p'}${pad(a)}`, text: `Just nu är det ${t < 0 ? 'minus' : 'plus'} ${enWords(a)} ${unit} i Älmhult.` };
}

// ---------- the sky ----------

/** SMHI symbols 1..27 -> clip name. Clear skies (1, 2) have a night variant. */
const SKY: Record<number, [string, string]> = {
    1: ['clear', 'Det är klart och soligt.'],
    2: ['mostlyclear', 'Det är nästan helt klart.'],
    3: ['variable', 'Det är växlande molnighet.'],
    4: ['halfclear', 'Det är halvklart.'],
    5: ['cloudy', 'Det är molnigt.'],
    6: ['overcast', 'Det är mulet.'],
    7: ['fog', 'Det är dimmigt, så kör försiktigt.'],
    8: ['lightshowers', 'Det kommer lätta regnskurar.'],
    9: ['showers', 'Det kommer regnskurar.'],
    10: ['heavyshowers', 'Det kommer kraftiga regnskurar.'],
    11: ['thundershowers', 'Det kommer åskskurar.'],
    12: ['lightsleetshowers', 'Det kommer lätta byar av snöblandat regn.'],
    13: ['sleetshowers', 'Det kommer byar av snöblandat regn.'],
    14: ['heavysleetshowers', 'Det kommer kraftiga byar av snöblandat regn.'],
    15: ['lightsnowshowers', 'Det kommer lätta snöbyar.'],
    16: ['snowshowers', 'Det kommer snöbyar.'],
    17: ['heavysnowshowers', 'Det kommer kraftiga snöbyar.'],
    18: ['lightrain', 'Det regnar lätt.'],
    19: ['rain', 'Det regnar.'],
    20: ['heavyrain', 'Det regnar kraftigt.'],
    21: ['thunder', 'Det åskar.'],
    22: ['lightsleet', 'Det kommer lite snöblandat regn.'],
    23: ['sleet', 'Det kommer snöblandat regn.'],
    24: ['heavysleet', 'Det kommer kraftigt snöblandat regn.'],
    25: ['lightsnow', 'Det snöar lätt.'],
    26: ['snow', 'Det snöar.'],
    27: ['heavysnow', 'Det snöar kraftigt.'],
};
const NIGHT_SKY: Record<number, [string, string]> = {
    1: ['clear.night', 'Det är stjärnklart.'],
    2: ['mostlyclear.night', 'Det är nästan stjärnklart.'],
};

/** Älmhult's sunrise and sunset, Swedish local time in minutes, per month (rounded; with summer time). */
const DAYLIGHT: [number, number][] = [
    [8 * 60 + 30, 15 * 60 + 45], [7 * 60 + 40, 16 * 60 + 50], [6 * 60 + 30, 17 * 60 + 55], [6 * 60 + 15, 20 * 60],
    [5 * 60 + 10, 21 * 60], [4 * 60 + 30, 21 * 60 + 50], [4 * 60 + 50, 21 * 60 + 40], [5 * 60 + 50, 20 * 60 + 40],
    [6 * 60 + 50, 19 * 60 + 20], [7 * 60 + 50, 18 * 60], [7 * 60 + 40, 16 * 60], [8 * 60 + 30, 15 * 60 + 30],
];

/** Is the sun up in Älmhult at this Swedish local wall-clock time (from `toSwedish`)? */
export function daylight(local: number): boolean {
    const d = new Date(local), mins = d.getUTCHours() * 60 + d.getUTCMinutes();
    const [up, down] = DAYLIGHT[d.getUTCMonth()];
    return mins >= up && mins < down;
}

export function skyPhrase(symbol: number, day = true): Phrase | null {
    const s = (!day && NIGHT_SKY[symbol]) || SKY[symbol];
    return s ? { key: `sky.${s[0]}`, text: s[1] } : null;
}

// ---------- wind (SMHI's scale: frisk 8–13, hård 14–24, storm 25+ m/s) ----------

export function windPhrase(ms: number): Phrase | null {
    if (ms >= 25) return { key: 'wind.storm', text: 'Det är storm, så stanna inne om du kan.' };
    if (ms >= 14) return { key: 'wind.hard', text: 'Det blåser hårt, håll i mössan.' };
    if (ms >= 8) return { key: 'wind.fresh', text: 'Och det blåser friskt.' };
    return null;
}

// ---------- the day ----------

export const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const DAY_SV = ['söndag', 'måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag'];
export const PARTS = ['morning', 'day', 'evening', 'night'] as const;
export type Part = typeof PARTS[number];

/** Morning 05–10, day 10–17, evening 17–23, night 23–05 (Swedish local hour). */
export function partOfDay(hour: number): Part {
    return hour >= 5 && hour < 10 ? 'morning' : hour >= 10 && hour < 17 ? 'day' : hour >= 17 && hour < 23 ? 'evening' : 'night';
}

function greetText(part: Part, dow: number): string {
    const d = DAY_SV[dow];
    switch (part) {
        case 'morning': return `God morgon Älmhult, och trevlig ${d}!`;
        case 'day': return `Hej Älmhult, och trevlig ${d}!`;
        case 'evening': return `God kväll Älmhult, en vanlig ${d}skväll.`;
        case 'night': return `Du lyssnar sent, natten mot ${d}.`;   // dow: the coming day
    }
}

/** Gregorian Easter Sunday (anonymous algorithm): [month 1..12, day]. Integer only. */
export function easter(y: number): [number, number] {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return [month, day];
}

/** Special days the DJ greets instead of the weekday: [key, default text]. */
export const SPECIAL_DAYS: Record<string, string> = {
    nyarsdagen: 'God fortsättning och gott nytt år, Älmhult!',
    trettondagen: 'Trevlig trettondag!',
    fettisdagen: 'Det är fettisdagen, har du ätit din semla?',
    alla_hjartans: 'Glad alla hjärtans dag, Älmhult!',
    langfredagen: 'Det är långfredag i Älmhult.',
    paskafton: 'Glad påsk, Älmhult!',
    paskdagen: 'Glad påskdag!',
    annandag_pask: 'Trevlig annandag påsk!',
    valborg: 'Det är valborg, glöm inte brasan i kväll!',
    forsta_maj: 'Trevlig första maj!',
    nationaldagen: 'Glad nationaldag, Sverige!',
    midsommarafton: 'Glad midsommar, Älmhult!',
    kanelbullens_dag: 'Det är kanelbullens dag, missa inte det!',
    advent1: 'Trevlig första advent!',
    advent2: 'Trevlig andra advent!',
    advent3: 'Trevlig tredje advent!',
    advent4: 'Trevlig fjärde advent!',
    lucia: 'Glad lucia, Älmhult!',
    julafton: 'God jul, Älmhult!',
    juldagen: 'God jul, och trevlig juldag!',
    annandag_jul: 'Trevlig annandag jul!',
    nyarsafton: 'Det är nyårsafton, gott nytt år när det blir dags!',
};

const DAY_MS = 24 * HOUR;
const ymd = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d);

/** The special day on this Swedish local date (from `toSwedish`), or null. */
export function specialDay(local: number): string | null {
    const t = new Date(local), y = t.getUTCFullYear(), m = t.getUTCMonth() + 1, d = t.getUTCDate();
    const day = ymd(y, m, d), dow = t.getUTCDay();
    const fixed: Record<string, string> = {
        '1-1': 'nyarsdagen', '1-6': 'trettondagen', '2-14': 'alla_hjartans', '4-30': 'valborg', '5-1': 'forsta_maj',
        '6-6': 'nationaldagen', '10-4': 'kanelbullens_dag', '12-13': 'lucia', '12-24': 'julafton', '12-25': 'juldagen',
        '12-26': 'annandag_jul', '12-31': 'nyarsafton',
    };
    if (fixed[`${m}-${d}`]) return fixed[`${m}-${d}`];
    const [em, ed] = easter(y), e = ymd(y, em, ed);
    const rel: Record<number, string> = { [-47]: 'fettisdagen', [-2]: 'langfredagen', [-1]: 'paskafton', 0: 'paskdagen', 1: 'annandag_pask' };
    const off = Math.round((day - e) / DAY_MS);
    if (rel[off]) return rel[off];
    if (m === 6 && dow === 5 && d >= 19 && d <= 25) return 'midsommarafton';
    // advent: the fourth is the last Sunday before Christmas Day (18–24 Dec)
    if (dow === 0) {
        const fourth = ymd(y, 12, 25) - (((new Date(ymd(y, 12, 25)).getUTCDay() + 6) % 7) + 1) * DAY_MS;
        const k = Math.round((fourth - day) / (7 * DAY_MS));
        if (k >= 0 && k <= 3) return `advent${4 - k}`;
    }
    return null;
}

/** The greeting: a special day, else part of day and weekday ("greet.morning.fri"). */
export function greetPhrase(local: number): Phrase {
    const sp = specialDay(local);
    if (sp) return { key: `day.${sp}`, text: SPECIAL_DAYS[sp] };
    const t = new Date(local), part = partOfDay(t.getUTCHours());
    // the night names the day it leads to: 23:30 on Friday and 02:00 on Saturday are both "natten mot lördag"
    const dow = part === 'night' && t.getUTCHours() >= 23 ? (t.getUTCDay() + 1) % 7 : t.getUTCDay();
    return { key: `greet.${part}.${DAYS[dow]}`, text: greetText(part, dow) };
}

// ---------- the weather from SMHI ----------

/** The forecast hour that covers `at` (the latest one at or before it, else the first): null when none. */
export function weatherAt(smhi: unknown, at: number): Weather | null {
    const rows = (smhi as { timeSeries?: { time?: string; data?: Record<string, number> }[] })?.timeSeries;
    if (!Array.isArray(rows)) return null;
    let best: Weather | null = null, bestT = -Infinity, first: Weather | null = null, firstT = Infinity;
    for (const r of rows) {
        const t = Date.parse(r?.time ?? ''), d = r?.data;
        if (!Number.isFinite(t) || !d || typeof d.air_temperature !== 'number' || typeof d.symbol_code !== 'number') continue;
        const w = { temp: d.air_temperature, symbol: d.symbol_code, wind: typeof d.wind_speed === 'number' ? d.wind_speed : 0 };
        if (t <= at && t > bestT) { best = w; bestT = t; }
        if (t < firstT) { first = w; firstT = t; }
    }
    return best ?? first;
}

// ---------- a whole report ----------

/** What the DJ says at `at` (real ms): greeting, time, and with a forecast the temperature, sky and wind. */
export function report(at: number, w: Weather | null): Phrase[] {
    const local = toSwedish(at), t = new Date(local);
    const out: Phrase[] = [greetPhrase(local), timePhrase(t.getUTCHours(), t.getUTCMinutes())];
    if (w) {
        out.push(tempPhrase(w.temp));
        const sky = skyPhrase(w.symbol, daylight(local));
        if (sky) out.push(sky);
        const wind = windPhrase(w.wind);
        if (wind) out.push(wind);
    }
    return out;
}

/** Every clip a DJ needs for live talk, with its default text: what `pnpm radio say` renders. */
export function allTalkPhrases(): Phrase[] {
    const out: Phrase[] = [];
    for (let h = 0; h < 12; h++) for (let m = 0; m < 60; m += 5) out.push(timePhrase(h, m));
    for (let c = TEMP_MIN; c <= TEMP_MAX; c++) out.push(tempPhrase(c));
    for (let s = 1; s <= 27; s++) out.push(skyPhrase(s, true)!);
    for (const s of [1, 2]) out.push(skyPhrase(s, false)!);
    for (const ms of [8, 14, 25]) out.push(windPhrase(ms)!);
    for (const p of ['morning', 'day', 'evening'] as const) for (let d = 0; d < 7; d++) out.push({ key: `greet.${p}.${DAYS[d]}`, text: greetText(p, d) });
    for (let d = 0; d < 7; d++) out.push({ key: `greet.night.${DAYS[d]}`, text: greetText('night', d) });
    for (const [k, text] of Object.entries(SPECIAL_DAYS)) out.push({ key: `day.${k}`, text });
    return out;
}
