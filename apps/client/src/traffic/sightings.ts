// The rare cars this player has seen (kept on this device, `elmhood:rare-cars`), and the line at the top
// the first time each goes by. Pure but for the store at the end; tested.
import { loadJson, saveJson } from '../storage.ts';
import { say } from '../hud/say.ts';
import { RARE } from './rare.ts';

/** So near a car is seen (m), when it is in the picture. */
export const SEEN_AT = 45;

const KEY = 'elmhood:rare-cars';
const known = (raw: unknown): string[] => (Array.isArray(raw) ? RARE.map((r) => r.id).filter((id) => raw.includes(id)) : []);

/** What is said when the car `id` goes by and `had` were seen before it; '' when it was one of them. */
export function sightingLine(had: readonly string[], id: string): string {
    const r = RARE.find((q) => q.id === id);
    if (!r || had.includes(id)) return '';
    const n = had.length + 1;
    return n === RARE.length ? `Där kör ${r.name}! Nu har du sett alla ${n} sällsynta bilar` : `Där kör ${r.name}! Sällsynt bil ${n} av ${RARE.length}`;
}

let seen: string[] | null = null;
export const seenCars = () => (seen ??= known(loadJson(KEY)));
/** The rare car `i` is in the picture, near. */
export function sawCar(i: number) {
    const id = RARE[i]!.id, had = seenCars(), line = sightingLine(had, id);
    if (!line) return;
    seen = [...had, id];
    saveJson(KEY, seen);
    say(line, 4200);
}
