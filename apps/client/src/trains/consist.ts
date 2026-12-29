// Which cars a train is made of (head first). Trafikverket tells the order of SJ's and Snälltåget's
// (`order` of a call); the rest, and those nobody tells of, are the formations that usually run here.
// How many sets: formation.ts.
import { BRANCH, hashString, type TrainCall } from '@elmhood/protocol';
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

/** The X11 units that run as Krösatåg (cars/refs.md). */
export const KROSATAG_UNITS = [3106, 3107, 3108, 3109, 3110, 3111, 3113, 3134, 3135, 3136, 3137, 3138, 3168, 3169, 3170, 3175, 3184, 3185, 3187, 3188];

/** Rc6 seen with SJ's trains (cars/refs.md). */
export const RC6_UNITS = [1340, 1380, 1384, 1392, 1393, 1413];

/** Vectrons seen with Snälltåget (cars/refs.md). */
export const VECTRON_UNITS = ['193 254', '193 255', '193 287'];

/** Rd2 with the red stripe, seen with Green Cargo's trains (cars/refs.md). */
export const RD2_UNITS = [1078, 1089, 1133];
/** Green Cargo's Td that somebody has photographed in Älmhult or Olofström, with the red band (cars/refs.md). */
export const TD_UNITS = [371, 374, 379, 383, 388];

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

/** The coaches of a train as Trafikverket numbers them, from its front, without the loco; null: not said. */
export function carsTold(order: string | undefined): string[] | null {
    const cars = (order ?? '').split('-').filter((w) => w && w.toLowerCase() !== 'lok');
    return cars.length ? cars : null;
}

/** Which coach each number is (a guess but for how many there are: cars/refs.md). */
export function coachesOf(rake: keyof typeof RAKES, told: string[], dir: string): CarType[] {
    if (rake === 'snalltaget') {
        // the restaurant is told by name on some days; else the fourth from the south, as in the photo
        const south = dir === 'N' ? [...told].reverse() : told, named = south.findIndex((w) => w.toLowerCase() === 'krog');
        const krog = named >= 0 ? named : Math.min(3, told.length - 1);
        const types = south.map((_, i): CarType => (i === krog ? 'snKrog' : i % 4 === 1 || i % 4 === 2 ? 'snTowns' : 'snNames'));
        return dir === 'N' ? types.reverse() : types;
    }
    // (SJ's number 5 has the lift)
    if (rake === 'intercity') return told.map((w) => (w === '5' ? 'sjLift' : 'sjSeats'));
    // SJ's night train from 7 up: seats, couchettes, sleepers; the one to Berlin (two-figure numbers from 15) likewise
    const at = told.map(Number), low = Math.min(...at.filter(Number.isFinite));
    return at.map((n) => (!(n > low) ? 'sjSeats' : n <= low + 3 ? 'sjCouchette' : 'sjSleeper'));
}

/** The coaches of each X2000 in the train, between its power car and its driving trailer: five as a rule,
 *  six when there is a car more; two sets when the numbers go on past ten ("1-3-4-5-6-7-8-10-…-14"). */
export function setsOfX2(told: string[] | null): number[] {
    if (!told || told.length < 6) return [5];
    if (told.length <= 8) return [told.length - 1];
    return [(told.length >> 1) - 1, told.length - (told.length >> 1) - 1].map((n) => Math.max(4, Math.min(7, n)));
}

/** Is the train an SJ 3000? Only they have four cars. */
const isX55 = (told: string[] | null) => told?.length === 4;

/** The number of unit `i` of a train: made up, but the same for everyone and within its class's series. */
export function unitNumber(kind: string, ident: string, i: number): string {
    const h = hashString(`${ident}/${i}`);
    if (kind === 'pagatag') return String(1 + (h % 99)).padStart(3, '0');
    if (kind === 'oresund') return String(h % 3 === 0 ? 4501 + (h >>> 4) % 84 : 4321 + (h >>> 4) % 78);
    if (kind === 'krosatag' || kind === 'regional') return String(KROSATAG_UNITS[h % KROSATAG_UNITS.length]);
    if (kind === 'rc6') return String(RC6_UNITS[h % RC6_UNITS.length]);
    if (kind === 'rd2') return String(RD2_UNITS[h % RD2_UNITS.length]);
    if (kind === 'diesel') return String(TD_UNITS[h % TD_UNITS.length]);
    if (kind === 'snLoco') return VECTRON_UNITS[h % VECTRON_UNITS.length]!;
    // (a power car's; the driving trailers' are 500 higher)
    if (kind === 'sj') return String(2001 + h % 43);
    return '';
}

/** The same cars where they stand, as a train that leads with its other end. */
export function turned(cars: Car[]): Car[] {
    const len = cars.length ? cars[cars.length - 1]!.offset + cars[cars.length - 1]!.len : 0;
    return cars.map((c) => ({ ...c, flip: !c.flip, offset: len - c.offset - c.len })).reverse();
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
            const told = carsTold(c.order);
            if (rake) {
                const types = told ? coachesOf(rake, told, c.dir) : c.dir === 'N' ? [...RAKES[rake]].reverse() : RAKES[rake];
                const coaches = types.map((type) => ({ type, flip: c.dir === 'N', number: '' }));
                const loco = rake === 'snalltaget' ? 'snLoco' : 'rc6';
                list.push({ type: loco, flip: false, number: unitNumber(loco, c.ident, 0) }, ...coaches);
                break;
            }
            if (isX55(told)) {
                // the number at one end is 3341..3360, at the other 400 higher; which end is which is a guess
                const n = 3341 + hashString(`${c.ident}/x55`) % 20;
                const set: typeof list = [{ type: 'x55Panto', flip: false, number: String(n) }, { type: 'x55Mid', flip: false, number: '' }, { type: 'x55Mid', flip: true, number: '' }, { type: 'x55End', flip: true, number: String(n + 400) }];
                if (told![0] !== '1') { set.reverse(); for (const s of set) s.flip = !s.flip; }
                list.push(...set);
                break;
            }
            // X2000: the power car is at the north end
            const number = (i: number) => unitNumber('sj', c.ident, i);
            setsOfX2(told).forEach((coaches, i) => {
                const set: { type: CarType; flip: boolean; number: string }[] = [{ type: 'x2Power', flip: false, number: number(2 * i) }];
                for (let k = 0; k < coaches; k++) set.push({ type: k === coaches >> 1 ? 'x2Bistro' : 'x2Coach', flip: false, number: '' });
                set.push({ type: 'x2Trailer', flip: true, number: String(500 + Number(number(2 * i + 1))) });
                if (c.dir === 'S') { set.reverse(); for (const s of set) s.flip = !s.flip; }
                list.push(...set);
            });
            break;
        }
        case 'freight': {
            const h = hashString(c.ident), load = LOADS[c.product] ?? LOADS.box!, n = Math.max(4, Math.min(24, c.cars ?? 16));
            if (c.track === BRANCH) list.push({ type: 'diesel', flip: false, number: unitNumber('diesel', c.ident, 0) });   // (no wire there)
            else list.push({ type: 'rd2', flip: false, number: unitNumber('rd2', c.ident, 0) });
            // wagons of one kind stand a few together
            for (let i = 0, k = h % load.length, left = 1 + h % 4; i < n; i++, left--) {
                if (!left) { const g = hashString(`${c.ident}/${i}`); k = (k + 1) % load.length; left = 1 + g % 4; }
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
