// Hjältedagen: for one day a masked tyrant in a green cloak walks round the station and Stortorget,
// six heroes do their tricks there, and every player may put on a red and gold armour. It ends
// by itself on 17 December 2026 at 11:00 Swedish time (10:00 UTC), by the server clock, for
// everyone at once. Dev: `?heroes=on` keeps it on, `?heroes=off` off.

/** When it ends (epoch ms): 2026-12-17 11:00 in Sweden. */
export const HERO_DAY_END = Date.UTC(2026, 11, 17, 10, 0, 0);
/** When it starts (epoch ms): the day before. */
export const HERO_DAY_START = Date.UTC(2026, 11, 15, 23, 0, 0);

const flag = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('heroes') : null;

/** Whether the day is on at `now` (the server clock, epoch ms). */
export function heroDayAt(now: number, force: string | null = flag): boolean {
    if (force === 'on') return true;
    if (force === 'off') return false;
    return now >= HERO_DAY_START && now < HERO_DAY_END;
}
