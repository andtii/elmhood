// The mushrooms of the forests round Älmhult: which grow when (by the town's date), what the stall on
// Stortorget pays for them today, and which are only to look at. Pure, tested (season.test.ts).
import { hashString } from '@elmhood/protocol';
import type { Species } from '../world/nature/placement.ts';

export type Kind = 'kantarell' | 'trattkantarell' | 'karljohan' | 'flugsvamp';

export interface KindInfo {
    name: string;
    /** "3 kantareller" */
    plural: string;
    /** the season, as MM-DD, both days in it */
    from: string;
    to: string;
    /** kronor apiece on an ordinary day; 0: not sold (poisonous) */
    price: number;
    /** the trees it grows by */
    under: Species[];
    /** how often a patch is of this kind, among those in season */
    weight: number;
}

export const KINDS: Record<Kind, KindInfo> = {
    kantarell: { name: 'Kantarell', plural: 'kantareller', from: '06-20', to: '10-31', price: 6, under: ['birch', 'spruce', 'pine'], weight: 5 },
    trattkantarell: { name: 'Trattkantarell', plural: 'trattkantareller', from: '09-01', to: '12-31', price: 4, under: ['spruce'], weight: 4 },
    karljohan: { name: 'Karl Johan', plural: 'Karl Johan', from: '08-01', to: '10-15', price: 15, under: ['pine', 'spruce', 'birch'], weight: 2 },
    flugsvamp: { name: 'Flugsvamp', plural: 'flugsvampar', from: '08-01', to: '11-15', price: 0, under: ['birch', 'spruce'], weight: 1 },
};

export const KIND_LIST = Object.keys(KINDS) as Kind[];
/** What can be sold, in the order the stall lists them. */
export const SOLD: Kind[] = ['kantarell', 'trattkantarell', 'karljohan'];

/** Is `kind` in season on `date` (YYYY-MM-DD)? */
export function inSeason(kind: Kind, date: string): boolean {
    const md = date.slice(5, 10), k = KINDS[kind];
    return md >= k.from && md <= k.to;
}

/** The kinds that grow on `date`. */
export const growing = (date: string): Kind[] => KIND_LIST.filter((k) => inSeason(k, date));

/** Is there anything to pick on `date` (not only the poisonous ones)? */
export const pickingSeason = (date: string): boolean => SOLD.some((k) => inSeason(k, date));

/** The day the picking season starts, for the stall out of season: "20 juni". */
export function nextSeason(): string {
    const first = SOLD.map((k) => KINDS[k].from).sort()[0]!;
    const [m, d] = first.split('-').map(Number) as [number, number];
    const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
    return `${d} ${MONTHS[m - 1]}`;
}

/** Today's price of `kind` at the stall: the ordinary price, 20 % up or down by the day, whole kronor, at least 1. */
export function priceOn(kind: Kind, date: string): number {
    const base = KINDS[kind].price;
    if (!base) return 0;
    const f = 0.8 + 0.45 * ((hashString(`svamp:${date}:${kind}`) % 1000) / 1000);
    return Math.max(1, Math.round(base * f));
}

/** "1 kantarell", "4 kantareller". */
export const countText = (kind: Kind, n: number) => `${n} ${n === 1 ? KINDS[kind].name.toLowerCase().replace('karl johan', 'Karl Johan') : KINDS[kind].plural}`;
