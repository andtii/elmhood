// The hot-air balloon: which days it flies, when each flight goes, and where it is at a moment (docs/design/balloon.md).
// Pure, tested in flight.test.ts on the town's own houses and trees. Nothing is sent: every page reckons it from the clock.
import { civilOf, fromSwedish, toSwedish, type ForecastRow } from '@elmhood/protocol';
import type { DeckFrame } from '../vehicles/deck.ts';
import { paced, placeOn, rounded, sampled, spotAt, type Loop, type P } from '../vehicles/loop.ts';

const DAY = 86_400_000, MIN = 60_000;
/** Its field, the grass pitch west of the railway: the basket's middle, and the ground there. */
export const FIELD = { x: -330, z: -412, y: 140.12 };
/** The first flight and the last (minutes into the Swedish day), and between them. */
export const FIRST = 600, LAST = 1200, EVERY = 30;
/** A slot's window begins so long before it goes (min): by then the last one is down, and it is settled whether this one flies. */
export const BEFORE = 10;
/** Filled, or packed, in so long (min); on a flying day that begins so long before the first flight. */
const FILL = 3;
const FAST = 3.2, PUSH = 0.06, SIDE = 0.12;
/** Straight up first, and straight down at the end (s); the climb and the way down (s). */
const LIFT = 22, SETTLE = 60, UP = 150, DOWN = 230;

/** The ways: off over the middle of town and back, for the wind goes another way higher up. Each begins and ends straight. */
const WAYS: { high: number; pts: P[] }[] = [
    { high: 130, pts: [[-250, -350], [-60, -190], [140, -40], [430, 30], [560, -170], [430, -470], [90, -690], [-250, -640], [-410, -474]] },
    { high: 115, pts: [[-423, -376], [-470, -100], [-300, 190], [80, 300], [330, 130], [150, -40], [40, -330], [-120, -500], [-237, -448]] },
    { high: 125, pts: [[-245, -440], [60, -560], [330, -400], [380, -120], [130, 40], [-150, 60], [-420, -80], [-510, -300], [-415, -384]] },
];
type Way = { l: Loop; high: number; /** s from off the ground to on it again */ time: number };
const made: Way[] = [];
export function way(k: number): Way {
    return (made[k] ??= (() => {
        const at: P = [FIELD.x, FIELD.z], { high, pts } = WAYS[k]!, ring = rounded([at, ...pts], 4, 160);
        // it stands at both ends of the way
        const l = paced(sampled([...ring, ring[0]!], 4), { fast: FAST, side: SIDE, push: PUSH, calls: { slow: FAST, within: 0 } });
        return { l, high, time: l.t[l.n]! + LIFT + SETTLE };
    })());
}
export const WAY_COUNT = WAYS.length;

/** `?balloon=<min>`: every day is a flying day, night and day, and the timetable so many minutes on; null: as it is. */
export const pretend = { min: null as number | null };

/** Is that day (days since 1970) one it flies: the first Saturday of its month. */
export const flyingDay = (days: number) => civilOf(days).d <= 7 && (days + 3) % 7 === 5;
/** The Swedish day of a moment, and the minutes into it, as the timetable has them. */
function local(ms: number) { const t = toSwedish(ms) + (pretend.min ?? 0) * MIN, day = Math.floor(t / DAY); return { day, min: (t - day * DAY) / MIN }; }
const real = (day: number, min: number) => fromSwedish(day * DAY + min * MIN - (pretend.min ?? 0) * MIN);
const span = () => (pretend.min === null ? { first: FIRST, last: LAST } : { first: 0, last: 1440 - EVERY });
const open = (day: number) => pretend.min !== null || flyingDay(day);

/** The next flight at `ms` or after, that isn't called off: when it goes (ms). */
export function nextFlight(ms: number, off: (at: number) => boolean = () => false): number {
    const { day, min } = local(ms), { first, last } = span();
    for (let d = 0; d < 40; d++) {
        if (!open(day + d)) continue;
        for (let s = first; s <= last; s += EVERY) if (d > 0 || s > min) { const at = real(day + d, s); if (!off(at)) return at; }
    }
    return NaN;
}
/** The next day it flies, today too until its last flight has gone: noon of it (ms). */
export function nextDay(ms: number): number { const { day, min } = local(ms), { last } = span(); for (let d = 0; ; d++) if (open(day + d) && (d > 0 || min <= last)) return real(day + d, 720); }
/** Does it fly today (from the morning until the last one has gone)? */
export const flysToday = (ms: number) => { const { day, min } = local(ms); return open(day) && min <= span().last; };

export type BalloonFrame = DeckFrame & {
    /** how full of air it is: 0 packed on the field, 1 up */
    fill: number;
    /** this window's flight: when it goes (ms; NaN: none), called off, and s since it went (-1: it hasn't, or is down) */
    at: number; off: boolean; t: number;
    /** the burner, 0..1 */
    fire: number;
};
export const newBalloonFrame = (): BalloonFrame => ({ x: 1e9, y: 0, z: 1e9, yaw: 0, slope: 0, standing: true, fill: 0, at: NaN, off: false, t: -1, fire: 0 });

const ease = (u: number) => { const t = Math.max(0, Math.min(1, u)); return t * t * (3 - 2 * t); };
/** The burner: `on` s of fire every `every` s. */
const burst = (t: number, every: number, on: number) => { const p = ((t % every) + every) % every; return Math.max(0, Math.min(1, p / 0.25, (on - p) / 0.35)); };
const spot = { i: 0, u: 0, v: 0 }, place = { x: 0, z: 0, yaw: 0 };
/** Which way it goes on a flight. */
export const wayOf = (at: number) => { const { day, min } = local(at); return (Math.round(min / EVERY) + day) % WAYS.length; };

/** The balloon at the server's time `ms`; `off(at)`: is the flight that goes at `at` called off? */
export function balloonAt(ms: number, off: (at: number) => boolean, out: BalloonFrame): BalloonFrame {
    const { day, min } = local(ms), { first, last } = span();
    out.x = FIELD.x; out.z = FIELD.z; out.y = FIELD.y; out.yaw = 0; out.slope = 0; out.standing = true; out.fill = 0; out.at = NaN; out.off = false; out.t = -1; out.fire = 0;
    if (!open(day) || min < first - BEFORE) { if (pretend.min === null) return out; }
    // the window we are in: BEFORE its flight goes until BEFORE the next
    const n = Math.floor((min - (first - BEFORE)) / EVERY), slot = first + n * EVERY, since = min - (slot - BEFORE), goes = slot >= first && slot <= last;
    const up = (s: number) => s >= first && s <= last && !off(real(day, s)), was = up(slot - EVERY) || (pretend.min !== null && slot === first), will = up(slot);
    out.fill = will === was ? (will ? 1 : 0) : ease(will ? since / FILL : 1 - since / FILL);
    if (!goes) return out;
    out.at = real(day, slot); out.off = !will;
    if (!will) return out;
    const t = (min - slot) * 60, k = wayOf(out.at), w = way(k);
    if (t < 0) { if (t > -150) out.fire = burst(t, 11, 2.2); return out; }
    if (t >= w.time) return out;
    out.standing = false; out.t = t;
    placeOn(w.l, spotAt(w.l, Math.max(0, t - LIFT), 0, w.l.n, spot), place);
    out.x = place.x; out.z = place.z;
    const down = t - (w.time - DOWN), high = ease(t / UP) * (1 - ease(down / DOWN)), calm = Math.min(1, t / 60, (w.time - t) / 90);
    // up there it rises and sinks a little, turns slowly round, once and back to how it stood, and sways
    out.y += high * (w.high + 7 * Math.sin((t - UP) / 62) * calm);
    out.yaw = ease(t / w.time) * Math.PI * 2;
    out.slope = 0.012 * calm * Math.sin(t * 0.7);
    out.fire = t < UP ? burst(t + 4, 9, 3.4) : down > 0 ? (down < DOWN - 12 ? burst(down, 21, 2) : 0) : burst(t, 24, 2.6);
    return out;
}

/** Is it no weather to fly in, by the forecast's hours round `at` (ms)? What for ('' when it is). */
export function badWeather(rows: readonly ForecastRow[], at: number): '' | 'för blåsigt' | 'för mycket regn' | 'dimma' | 'åska' | 'för mycket snö' {
    for (const r of rows) {
        const t = Date.parse(r.time), d = r.data;
        if (!(t > at - 20 * MIN && t < at + 80 * MIN)) continue;
        if (d.symbol_code === 11 || d.symbol_code === 21) return 'åska';
        if (d.wind_speed >= 9) return 'för blåsigt';
        const wet = d.precipitation_amount_mean ?? 0;
        if (wet >= 1.5) return (d.precipitation_frozen_part ?? 0) > 50 ? 'för mycket snö' : 'för mycket regn';
        if (d.symbol_code === 7 || (d.visibility_in_air ?? 20) < 1.5) return 'dimma';
    }
    return '';
}
