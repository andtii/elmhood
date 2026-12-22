// Moments in words, for all of the admin page: "i dag kl. 19.12", "19 december kl. 21.04", and
// lists put under their days (pure, tested in when.test.ts).
import { swedishDay } from '@elmhood/protocol';
import { dayMonth } from '../dates/months.ts';

const DAY = 24 * 3600_000;
const hm = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit' });

/** "19.12" (`t` in ms, as everywhere here) */
export const clock = (t: number) => hm.format(t).replace(':', '.');

/** "i dag", "i går" or "19 december" */
export function dayOf(t: number, now = Date.now()): string {
    const d = swedishDay(t);
    if (d === swedishDay(now)) return 'i dag';
    if (d === swedishDay(now - DAY)) return 'i går';
    return dayMonth(Number(d.slice(4, 6)), Number(d.slice(6)));
}

/** "i dag kl. 19.12" */
export const when = (t: number, now = Date.now()) => `${dayOf(t, now)} kl. ${clock(t)}`;

export const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A list, in its own order, under its days: "I dag", "I går", "19 december". */
export function byDay<T>(list: readonly T[], at: (x: T) => number, now = Date.now()): { title: string; list: T[] }[] {
    const out: { title: string; list: T[] }[] = [];
    for (const x of list) {
        const title = upper(dayOf(at(x), now)), last = out.at(-1);
        if (last?.title === title) last.list.push(x); else out.push({ title, list: [x] });
    }
    return out;
}
