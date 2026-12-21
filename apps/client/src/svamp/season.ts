// The mushrooms of the forests round Älmhult: which grow when (by the town's date) and by which trees.
// Pure, tested (season.test.ts).
import type { Species } from '../world/nature/placement.ts';

export type Kind = 'kantarell' | 'trattkantarell' | 'karljohan' | 'flugsvamp';

export interface KindInfo {
    name: string;
    /** the season, as MM-DD, both days in it */
    from: string;
    to: string;
    /** poisonous: found, but left standing */
    poison?: boolean;
    /** the trees it grows by */
    under: Species[];
    /** how often a patch is of this kind, among those in season */
    weight: number;
}

export const KINDS: Record<Kind, KindInfo> = {
    kantarell: { name: 'kantarell', from: '06-20', to: '10-31', under: ['birch', 'spruce', 'pine'], weight: 5 },
    trattkantarell: { name: 'trattkantarell', from: '09-01', to: '12-31', under: ['spruce'], weight: 4 },
    karljohan: { name: 'Karl Johan', from: '08-01', to: '10-15', under: ['pine', 'spruce', 'birch'], weight: 2 },
    flugsvamp: { name: 'flugsvamp', from: '08-01', to: '11-15', poison: true, under: ['birch', 'spruce'], weight: 1 },
};

export const KIND_LIST = Object.keys(KINDS) as Kind[];

/** Is `kind` in season on `date` (YYYY-MM-DD)? */
export function inSeason(kind: Kind, date: string): boolean {
    const md = date.slice(5, 10), k = KINDS[kind];
    return md >= k.from && md <= k.to;
}

/** The kinds that grow on `date`. */
export const growing = (date: string): Kind[] => KIND_LIST.filter((k) => inSeason(k, date));

/** "Du hittade en kantarell!", or for the poisonous one why it is left. */
export const foundText = (kind: Kind) => (KINDS[kind].poison
    ? 'En flugsvamp! Den är giftig, så den får stå kvar.'
    : `Du hittade ${kind === 'karljohan' ? 'en Karl Johan' : `en ${KINDS[kind].name}`}!`);
