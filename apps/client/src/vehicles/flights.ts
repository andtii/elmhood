// Flights at fixed minutes of the Swedish day (the balloon's, the jump plane's): which is next, on which days, and the window of the clock a
// moment lies in: from a while before one goes until as long before the next. Pure, tested through both.
import { dayMin, momentOf } from '../world/badWeather.ts';

const MIN = 60_000;
export type FlightTimes = { /** the first and the last (minutes into the day), and between them */ first: number; last: number; every: number; /** a window begins so long before its flight goes (min) */ before: number; /** does it fly on that day (since 1970)? */ open(day: number): boolean };
/** `at`: when the window's flight goes (ms); `goes`: there is one; `since`: min since it went (below 0: it hasn't); `slot`: its minute of the day `day`. */
export type Window = { day: number; slot: number; at: number; goes: boolean; since: number };

export class Flights {
    /** for trying it out: every day is a flying day, night and day, and the timetable so many minutes on; null: as it is */
    pretend: number | null = null;
    private readonly o: FlightTimes;
    constructor(o: FlightTimes) { this.o = o; }
    /** The Swedish day of a moment, and the minutes into it, as the timetable has them; and the moment of such a minute. */
    local(ms: number) { return dayMin(ms + (this.pretend ?? 0) * MIN); }
    real(day: number, min: number) { return momentOf(day, min) - (this.pretend ?? 0) * MIN; }
    private span() { const { first, last, every } = this.o; return this.pretend === null ? { first, last } : { first: 0, last: 1440 - every }; }
    open(day: number) { return this.pretend !== null || this.o.open(day); }

    /** The next one at `ms` or after that isn't called off: when it goes (ms). */
    next(ms: number, off: (at: number) => boolean = () => false): number {
        const { day, min } = this.local(ms), { first, last } = this.span();
        for (let d = 0; d < 40; d++) {
            if (!this.open(day + d)) continue;
            for (let s = first; s <= last; s += this.o.every) if (d > 0 || s > min) { const at = this.real(day + d, s); if (!off(at)) return at; }
        }
        return NaN;
    }
    /** The next day it flies, today too until its last one has gone: noon of it (ms). */
    nextDay(ms: number): number { const { day, min } = this.local(ms), { last } = this.span(); for (let d = 0; ; d++) if (this.open(day + d) && (d > 0 || min <= last)) return this.real(day + d, 720); }
    /** Does it fly today (from the morning until the last one has gone)? */
    today(ms: number) { const { day, min } = this.local(ms); return this.open(day) && min <= this.span().last; }
    /** The window `ms` lies in; null: on no flying day, or before its first. */
    window(ms: number): Window | null {
        const { day, min } = this.local(ms), { first, last } = this.span(), { every, before } = this.o;
        if (!this.open(day) || (min < first - before && this.pretend === null)) return null;
        const slot = first + Math.floor((min - (first - before)) / every) * every;
        return { day, slot, at: this.real(day, slot), goes: slot >= first && slot <= last, since: min - slot };
    }
    /** Does one go at minute `slot` of the day, and isn't called off? */
    flies(day: number, slot: number, off: (at: number) => boolean) { const { first, last } = this.span(); return slot >= first && slot <= last && !off(this.real(day, slot)); }
    /** Is `slot` the first of the day? */
    isFirst(slot: number) { return slot === this.span().first; }
}
