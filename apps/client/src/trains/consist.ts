// Which cars a train is made of (head first). Trafikverket's announcements carry no lengths,
// so these are the formations that usually run here; how many sets: formation.ts. `cars` from the
// timetable is the number of freight wagons.
import type { TrainCall } from '@elmhood/protocol';
import { setsOf } from './formation.ts';
import { CARS, type CarType } from './models.ts';

export type Car = {
    type: CarType; len: number;
    /** from the train's head to this car's (m) */
    offset: number;
    /** x of the pivots it hangs on */
    front: number; rear: number;
    /** turned round: its +x looks back along the train */
    flip: boolean;
    /** the number on it (one for the whole unit), '' when it has none */
    number: string;
};

export function hash(s: string) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }

/** The X11 units that run as Krösatåg (cars/refs.md). */
export const KROSATAG_UNITS = [3106, 3107, 3108, 3109, 3110, 3111, 3113, 3134, 3135, 3136, 3137, 3138, 3168, 3169, 3170, 3175, 3184, 3185, 3187, 3188];

/** Rc6 seen with SJ's trains (cars/refs.md). */
export const RC6_UNITS = [1340, 1380, 1384, 1392, 1393, 1413];

/** Vectrons seen with Snälltåget (cars/refs.md). */
export const VECTRON_UNITS = ['193 254', '193 255', '193 287'];

/** Rd2 with the red stripe, seen with Green Cargo's trains (cars/refs.md). */
export const RD2_UNITS = [1078, 1089, 1133];

/** Trains with a loco: their coaches from the lowest number up, which is from the south end.
 *  Trafikverket has "Vagnsordning Lok-2-3-4-5-6-7-8-9" for an InterCity to Malmö and
 *  "Lok-9-8-7-6-5-4-3-2" for one to Stockholm (the loco changes ends), 7 to 17 for the night trains,
 *  7 to 10 coaches for Snälltåget. */
export const RAKES: Record<'intercity' | 'night' | 'snalltaget', CarType[]> = {
    intercity: ['sjSeats', 'sjSeats', 'sjSeats', 'sjLift', 'sjSeats', 'sjSeats', 'sjSeats', 'sjSeats'],
    night: ['sjSeats', 'sjCouchette', 'sjCouchette', 'sjCouchette', 'sjSleeper', 'sjSleeper', 'sjSleeper', 'sjSleeper', 'sjSleeper', 'sjSleeper'],
    snalltaget: ['snNames', 'snTowns', 'snTowns', 'snKrog', 'snNames', 'snTowns', 'snTowns', 'snNames'],
};
/** The wagons of a freight train, by what it carries (`product`; packages/protocol/src/freight.ts). */
export const LOADS: Record<string, CarType[]> = { coil: ['coilRed', 'coilBlue'], box: ['boxRed', 'boxMixed'], timber: ['timber'] };
/** Which of them a train of kind 'sj' is, by its product's name; null: an X2000. */
export function rakeOf(product: string): keyof typeof RAKES | null {
    const p = product.toLowerCase();
    if (p.includes('natt') || p.includes('night')) return 'night';
    if (p.includes('snälltåg') || p.includes('snalltag')) return 'snalltaget';
    if (p.includes('intercity') || p.includes('regional')) return 'intercity';
    return null;
}

/** The number of unit `i` of a train: made up, but the same for everyone and within its class's series. */
export function unitNumber(kind: string, ident: string, i: number): string {
    const h = hash(`${ident}/${i}`);
    if (kind === 'pagatag') return String(1 + (h % 99)).padStart(3, '0');
    if (kind === 'oresund') return String(h % 3 === 0 ? 4501 + (h >>> 4) % 84 : 4321 + (h >>> 4) % 78);
    if (kind === 'krosatag' || kind === 'regional') return String(KROSATAG_UNITS[h % KROSATAG_UNITS.length]);
    if (kind === 'rc6') return String(RC6_UNITS[h % RC6_UNITS.length]);
    if (kind === 'rd2') return String(RD2_UNITS[h % RD2_UNITS.length]);
    if (kind === 'snLoco') return VECTRON_UNITS[h % VECTRON_UNITS.length]!;
    // (a power car's; the driving trailers' are 500 higher)
    if (kind === 'sj') return String(2001 + h % 43);
    return '';
}

export function consist(c: TrainCall): Car[] {
    const list: { type: CarType; flip: boolean; number: string }[] = [];
    const units = setsOf(c);
    const unit = (...of: [CarType, boolean][]) => {
        for (let i = 0; i < units; i++) { const number = unitNumber(c.kind, c.ident, i); for (const [type, flip] of of) list.push({ type, flip, number }); }
    };
    switch (c.kind) {
        case 'oresund': unit(['x31First', false], ['x31Mid', false], ['x31Second', true]); break;
        // articulated: the pantograph's car, then the one with two doors
        case 'pagatag': unit(['pagaEnd', false], ['pagaMid', false], ['pagaLow', false], ['pagaEnd', true]); break;
        case 'krosatag': case 'regional': unit(['x11Panto', false], ['x11', true]); break;
        case 'sj': {
            const rake = rakeOf(c.product);
            if (rake) {
                const coaches = RAKES[rake].map((type) => ({ type, flip: false, number: '' }));
                if (c.dir === 'N') { coaches.reverse(); for (const s of coaches) s.flip = true; }
                const loco = rake === 'snalltaget' ? 'snLoco' : 'rc6';
                list.push({ type: loco, flip: false, number: unitNumber(loco, c.ident, 0) }, ...coaches);
                break;
            }
            // X2000: the power car is at the north end
            const number = (i: number) => unitNumber('sj', c.ident, i);
            const set: { type: CarType; flip: boolean; number: string }[] = [{ type: 'x2Power', flip: false, number: number(0) }];
            for (const type of ['x2Coach', 'x2Coach', 'x2Bistro', 'x2Coach', 'x2Coach'] as const) set.push({ type, flip: false, number: '' });
            set.push({ type: 'x2Trailer', flip: true, number: String(500 + Number(number(1))) });
            if (c.dir === 'S') { set.reverse(); for (const s of set) s.flip = !s.flip; }
            list.push(...set);
            break;
        }
        case 'freight': {
            const h = hash(c.ident), load = LOADS[c.product] ?? LOADS.box!, n = Math.max(4, Math.min(24, c.cars ?? 16));
            list.push({ type: 'rd2', flip: false, number: unitNumber('rd2', c.ident, 0) });
            // wagons of one kind stand a few together
            for (let i = 0, k = h % load.length, left = 1 + h % 4; i < n; i++, left--) {
                if (!left) { const g = hash(`${c.ident}/${i}`); k = (k + 1) % load.length; left = 1 + g % 4; }
                list.push({ type: load[k]!, flip: false, number: '' });
            }
        }
    }
    const out: Car[] = [];
    let offset = 0;
    for (const l of list) {
        const { len, front, rear } = CARS[l.type];
        out.push({ ...l, len, front, rear, offset });
        offset += len;
    }
    return out;
}
