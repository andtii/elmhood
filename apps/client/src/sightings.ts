// Rare things there is a set of to see (the rare cars, the rare townsfolk): which of them this player has seen,
// kept on this device, and the line at the top the first time for each. Nothing is sent.
import { loadJson, saveJson } from './storage.ts';
import { say } from './hud/say.ts';

export type Rare = { readonly id: string; readonly name: string };
/** "Där kör" (Ärtan)!, "Sällsynt bil" (1 av 4), "sällsynta bilar" (all of them). */
export type Words = { there: string; one: string; all: string };

/** What is said when `id` turns up and `had` were seen before it; '' when it was one of them, or is none. Tested. */
export function sightingLine(set: readonly Rare[], w: Words, had: readonly string[], id: string): string {
    const r = set.find((q) => q.id === id);
    if (!r || had.includes(id)) return '';
    const n = had.length + 1;
    return `${w.there} ${r.name}! ${n === set.length ? `Nu har du sett alla ${n} ${w.all}` : `${w.one} ${n} av ${set.length}`}`;
}

/** The set kept under `key`: call what comes back with the one that is seen now. */
export function sightings(key: string, set: readonly Rare[], w: Words): (i: number) => void {
    let seen: string[] | null = null;
    return (i) => {
        if (!seen) { const raw = loadJson(key); seen = Array.isArray(raw) ? set.map((r) => r.id).filter((id) => raw.includes(id)) : []; }
        const id = set[i]!.id, line = sightingLine(set, w, seen, id);
        if (!line) return;
        saveJson(key, seen = [...seen, id]);
        say(line, 4200);
    };
}
