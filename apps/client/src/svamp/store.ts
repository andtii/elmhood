// The mushrooms this player has found today (kept on this device, `elmhood:svamp`; a new day, new
// mushrooms) and the short line at the top when one is found. Nothing is sent: everyone finds their
// own copy of the same mushrooms.
import { signal } from 'sigx';
import { loadJson, save } from '../storage.ts';

const KEY = 'elmhood:svamp';

export type Found = { v: 1; day: string; ids: string[] };

/** What was kept, or nothing found yet; picks of another day are forgotten. */
export function readFound(raw: unknown): Found {
    const r = raw as Partial<Found> | null;
    if (!r || typeof r !== 'object' || r.v !== 1 || typeof r.day !== 'string' || !Array.isArray(r.ids)) return { v: 1, day: '', ids: [] };
    return { v: 1, day: r.day, ids: r.ids.filter((i): i is string => typeof i === 'string').slice(-2000) };
}

export const svamp = signal({
    found: readFound(loadJson(KEY)),
    /** a short line at the top: "Du hittade en kantarell!"; until when (performance.now()) */
    line: '',
    lineUntil: 0,
    /** bumped when one is found, so the forest redraws what is left */
    version: 0,
});

/** Was mushroom `id` found already on `day`? */
export const wasFound = (day: string, id: string) => svamp.found.day === day && svamp.found.ids.includes(id);

/** Mushroom `id` found on `day`. */
export function markFound(day: string, id: string) {
    const f = svamp.found.day === day ? svamp.found : { v: 1 as const, day, ids: [] };
    svamp.found = { ...f, ids: [...f.ids, id] };
    svamp.version++;
    save(KEY, JSON.stringify(svamp.found));
}

export function line(text: string, ms = 2600) { svamp.line = text; svamp.lineUntil = performance.now() + ms; }
