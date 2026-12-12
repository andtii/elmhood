// The town's places (shops, cafés, schools, the library, churches, sports halls ...) and when
// they are open. The places come from OpenStreetMap (© OpenStreetMap contributors, ODbL) through
// the pipeline into town/places.gen.json; this file reads their opening hours. Pure.
//
// Hours are the subset of OSM's opening_hours that the town uses: "Mo-Fr 10:00-18:00; Sa
// 10:00-14:00", "Mo,Th 07:00-19:00", "Mo-Th 07:00-12:00, 13:00-17:00", "10:00-18:00", "24/7",
// "off", spans past midnight. A later rule replaces an earlier one on the days it names. Public
// holidays (PH) are ignored: the game has ordinary weeks only.
import { weekday } from '../../traffic/src/clock.ts';
import { toSwedish } from './events.ts';

export type PlaceKind =
    | 'grocery' | 'shop' | 'hair' | 'cafe' | 'restaurant' | 'fastfood' | 'bank' | 'pharmacy' | 'health'
    | 'library' | 'culture' | 'museum' | 'school' | 'preschool' | 'church' | 'sport' | 'fuel' | 'hotel'
    | 'public' | 'office' | 'service';

export type TownPlace = {
    id: string;               // the OSM id: n…, w… or r…
    name: string;
    kind: PlaceKind;
    type: string;             // OSM's own word: "clothes", "hairdresser", "pharmacy" …
    x: number; z: number;     // where it is (inside its building)
    tile: string;             // the tile of its building (or of x, z)
    b?: string;               // the building it sits in
    /** Its door, on the building's wall: the point at the wall and the unit normal out of it.
     *  Stand in front of it at (x + 1.2 nx, z + 1.2 nz). */
    door?: { x: number; z: number; nx: number; nz: number };
    level?: number;           // floors above the street, when not on it
    address?: string;
    hours: string;            // opening hours (OSM syntax); "off": by appointment only
    guessed?: true;           // the hours are the usual ones for its kind, not known ones
    website?: string;         // its own website (http or https), from OSM or the pipeline's hand list
};

/** A moment of the Swedish week: day 0 = Monday … 6 = Sunday, min = minutes since midnight. */
export type TownTime = { day: number; min: number };

const DAY_MS = 86400000;
const DAY = 1440;

/** Server time (ms) as a moment of the Swedish week. */
export function townTime(ms: number): TownTime {
    const local = toSwedish(ms), days = Math.floor(local / DAY_MS);
    return { day: (weekday(days) + 6) % 7, min: Math.floor((local - days * DAY_MS) / 60000) };
}

/** Open spans per day (Monday first), in minutes since that day's midnight; `to` may pass 1440. */
export type Week = [from: number, to: number][][];

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const SPAN = /^(\d{1,2}):(\d\d)-(\d{1,2}):(\d\d)$/;

/** Opening hours by day, or null when they are not in the subset above. */
export function parseHours(text: string): Week | null {
    const week: Week = [[], [], [], [], [], [], []];
    // "07:00-12:00, 13:00-17:00" is one list of times; "…-12:00, Sa 10:00-…" starts a new rule
    const rules = text.trim().replace(/\s*,\s*/g, ',').replace(/(\d),(?=[A-Z])/g, '$1;').split(';');
    let any = false;
    for (const raw of rules) {
        const rule = raw.trim();
        if (!rule) continue;
        if (rule === '24/7') { for (let d = 0; d < 7; d++) week[d] = [[0, DAY]]; any = true; continue; }
        const m = /^((?:[A-Z][a-z]|PH)(?:[-,](?:[A-Z][a-z]|PH))*)?\s*:?\s*(.*)$/.exec(rule)!;
        const days: number[] = [];
        if (m[1]) {
            for (const part of m[1].split(',')) {
                if (part === 'PH') continue;
                const ends = part.split('-').map((d) => DAYS.indexOf(d));
                if (ends.length > 2 || ends.includes(-1)) return null;
                for (let d = ends[0]; ; d = (d + 1) % 7) { days.push(d); if (d === ends[ends.length - 1]) break; }
            }
            if (!days.length) { any = true; continue; }      // holidays only
        } else days.push(0, 1, 2, 3, 4, 5, 6);
        const spans: [number, number][] = [];
        if (m[2] !== 'off' && m[2] !== 'closed') for (const s of m[2].split(',')) {
            const t = SPAN.exec(s);
            if (!t || +t[1] > 24 || +t[3] > 48 || +t[2] > 59 || +t[4] > 59) return null;
            const from = +t[1] * 60 + +t[2];
            let to = +t[3] * 60 + +t[4];
            if (to <= from) to += DAY;
            spans.push([from, to]);
        }
        for (const d of days) week[d] = spans;
        any = true;
    }
    return any ? week : null;
}

const weeks = new Map<string, Week>();
const NEVER: Week = [[], [], [], [], [], [], []];
/** Parsed hours, kept (there are a few dozen different ones). Hours that can't be read: never open. */
function weekOf(hours: string): Week {
    let w = weeks.get(hours);
    if (!w) { w = parseHours(hours) ?? NEVER; weeks.set(hours, w); }
    return w;
}

/** Minutes from t until the span open at t ends, 0 when closed, Infinity when it never closes. */
function openFor(w: Week, t: TownTime): number {
    let d = t.day, min = t.min, left = 0;
    for (let i = 0; i < 16; i++) {
        let end = 0;
        for (const [a, b] of w[d]) if (a <= min && min < b) end = Math.max(end, b - min);
        for (const [a, b] of w[(d + 6) % 7]) if (a <= min + DAY && min + DAY < b) end = Math.max(end, b - DAY - min);
        if (!end) return left;
        left += end;
        if (left >= 7 * DAY) return Infinity;
        min += end;
        while (min >= DAY) { min -= DAY; d = (d + 1) % 7; }
    }
    return left;
}

/** Whether a place is open at a moment of the Swedish week (`townTime(serverNow())`). */
export function isOpen(p: { hours: string }, t: TownTime): boolean {
    const w = weekOf(p.hours);
    for (const [a, b] of w[t.day]) if (a <= t.min && t.min < b) return true;
    for (const [a, b] of w[(t.day + 6) % 7]) if (a <= t.min + DAY && t.min + DAY < b) return true;
    return false;
}

export type OpenState = {
    open: boolean;
    /** minutes until it closes (open) or opens (closed); Infinity: never */
    left: number;
    /** when that is */
    at: TownTime;
};

/** Open or closed now, and when that changes. */
export function openState(p: { hours: string }, t: TownTime): OpenState {
    const w = weekOf(p.hours);
    const after = (n: number): TownTime => {
        const m = t.min + n;
        return { day: (t.day + Math.floor(m / DAY)) % 7, min: m % DAY };
    };
    const left = openFor(w, t);
    if (left) return { open: true, left, at: left === Infinity ? t : after(left) };
    for (let i = 0; i < 8; i++) {
        let best = Infinity;
        for (const [a] of w[(t.day + i) % 7]) {
            const n = i * DAY + a - t.min;
            if (n > 0 && n < best) best = n;
        }
        if (best < Infinity) return { open: false, left: best, at: after(best) };
    }
    return { open: false, left: Infinity, at: t };
}

const clock = (min: number) => (min % 60 ? `${Math.floor(min / 60)}.${String(min % 60).padStart(2, '0')}` : `${Math.floor(min / 60)}`);
const DAY_SV = ['måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag', 'söndag'];

/** The hours in a few Swedish words: "Öppet till 18", "Stängt, öppnar 10", "Stängt, öppnar måndag 10". */
export function hoursText(p: { hours: string }, t: TownTime): string {
    const s = openState(p, t);
    if (s.open) return s.left === Infinity ? 'Öppet dygnet runt' : `Öppet till ${s.at.min ? clock(s.at.min) : 'midnatt'}`;
    if (s.left === Infinity) return 'Efter överenskommelse';
    const when = s.at.day === t.day && s.left < DAY ? '' : s.at.day === (t.day + 1) % 7 && s.left < 2 * DAY ? 'i morgon ' : `${DAY_SV[s.at.day]} `;
    return `Stängt, öppnar ${when}${clock(s.at.min)}`;
}

/** Usual hours where OSM has none: by its own word first, then by kind. */
const USUAL_TYPE: Record<string, string> = {
    cinema: 'Fr-Su 17:00-22:00',
    bakery: 'Mo-Fr 07:00-17:00; Sa 08:00-14:00',
    police: 'Mo-Fr 09:00-15:00',
    fire_station: '24/7',
    second_hand: 'We-Fr 12:00-17:00; Sa 10:00-14:00',
    charity: 'We-Fr 12:00-17:00; Sa 10:00-14:00',
    antiques: 'Th-Fr 12:00-17:00; Sa 11:00-14:00',
    car_wash: 'Mo-Su 07:00-21:00',
    car_rental: 'Mo-Fr 08:00-17:00',
    kiosk: 'Mo-Su 09:00-21:00',
    doityourself: 'Mo-Fr 08:00-19:00; Sa-Su 09:00-16:00',
    funeral_directors: 'Mo-Fr 10:00-15:00',
    social_facility: 'Mo-Fr 08:00-16:00',
    driving_school: 'Mo-Th 12:00-17:00',
};
const USUAL_KIND: Record<PlaceKind, string> = {
    grocery: 'Mo-Su 08:00-20:00',
    shop: 'Mo-Fr 10:00-18:00; Sa 10:00-14:00',
    hair: 'Mo-Fr 09:00-18:00; Sa 09:00-14:00',
    cafe: 'Mo-Fr 08:00-17:00; Sa 09:00-15:00',
    restaurant: 'Mo-Th 11:00-21:00; Fr-Sa 11:00-22:00; Su 12:00-20:00',
    fastfood: 'Mo-Su 10:00-22:00',
    bank: 'Mo-Fr 10:00-15:00',
    pharmacy: 'Mo-Fr 09:00-18:00; Sa 10:00-15:00',
    health: 'Mo-Fr 08:00-17:00',
    library: 'Mo-Fr 10:00-18:00; Sa 10:00-14:00',
    culture: 'Tu-Th 12:00-20:00; Sa 11:00-15:00',
    museum: 'Mo-Su 10:00-17:00',
    school: 'Mo-Fr 07:30-16:00',
    preschool: 'Mo-Fr 06:30-18:00',
    church: 'We 10:00-15:00; Su 10:00-13:00',
    sport: 'Mo-Fr 08:00-21:00; Sa-Su 09:00-18:00',
    fuel: '24/7',
    hotel: '24/7',
    public: 'Mo-Fr 08:00-16:00',
    office: 'Mo-Fr 08:00-17:00',
    service: 'Mo-Fr 08:00-17:00',
};

/** The hours to use for a place: what OSM says, or the usual ones for its kind (`guessed`). */
export function hoursFor(kind: PlaceKind, type: string, osm?: string): { hours: string; guessed?: true } {
    if (osm) {
        if (parseHours(osm)) return { hours: osm };
        if (/appointment|booking/i.test(osm)) return { hours: 'off' };
    }
    return { hours: USUAL_TYPE[type] ?? USUAL_KIND[kind], guessed: true };
}

const WORD: Record<string, string> = {
    supermarket: 'Mataffär', convenience: 'Livsmedel', kiosk: 'Kiosk', bakery: 'Bageri', alcohol: 'Vin- och ölbutik',
    clothes: 'Kläder', shoes: 'Skor', books: 'Böcker', furniture: 'Möbler', interior_decoration: 'Heminredning',
    electronics: 'Elektronik', hardware: 'Järn och bygg', doityourself: 'Bygg och trädgård', paint: 'Färg', florist: 'Blommor',
    garden_centre: 'Trädgård', pet: 'Djuraffär', optician: 'Optiker', gift: 'Presenter', music: 'Musik', fabric: 'Tyger',
    antiques: 'Antikt och retro', second_hand: 'Second hand', charity: 'Second hand', bicycle: 'Cyklar', car: 'Bilhandel',
    car_repair: 'Bilverkstad', locksmith: 'Låssmed', travel_agency: 'Resebyrå', funeral_directors: 'Begravningsbyrå',
    massage: 'Massage', beauty: 'Skönhet', cosmetics: 'Hudvård', hairdresser: 'Frisör', seafood: 'Fisk', agrarian: 'Lantbruk',
    tailor: 'Skräddare', pharmacy: 'Apotek', clinic: 'Vårdcentral', dentist: 'Tandläkare', veterinary: 'Veterinär',
    midwife: 'Barnmorska', podiatrist: 'Fotvård', bank: 'Bank', post_office: 'Post', townhall: 'Kommunhus', police: 'Polis',
    fire_station: 'Brandstation', library: 'Bibliotek', cinema: 'Bio', community_centre: 'Samlingslokal', arts_centre: 'Konst',
    social_facility: 'Mötesplats', events_venue: 'Evenemangslokal', driving_school: 'Trafikskola', car_rental: 'Biluthyrning',
    car_wash: 'Biltvätt', bus_station: 'Station', recycling: 'Återvinning', vehicle_inspection: 'Bilprovning',
    fitness_centre: 'Gym', sports_centre: 'Idrottshall', swimming_pool: 'Badhus', museum: 'Museum', hotel: 'Hotell',
    hostel: 'Vandrarhem', caravan_site: 'Camping', estate_agent: 'Mäklare', insurance: 'Försäkring', lawyer: 'Advokat',
    accountant: 'Redovisning', newspaper: 'Tidning', it: 'It-företag', print_shop: 'Tryckeri',
};
const KIND_WORD: Record<PlaceKind, string> = {
    grocery: 'Mataffär', shop: 'Butik', hair: 'Frisör', cafe: 'Kafé', restaurant: 'Restaurang', fastfood: 'Snabbmat',
    bank: 'Bank', pharmacy: 'Apotek', health: 'Vård och hälsa', library: 'Bibliotek', culture: 'Kultur', museum: 'Museum',
    school: 'Skola', preschool: 'Förskola', church: 'Kyrka', sport: 'Idrott', fuel: 'Bensinstation', hotel: 'Hotell',
    public: 'Offentligt', office: 'Kontor', service: 'Service',
};

/** What a place is, in Swedish: "Frisör", "Kläder", "Kafé". */
export const placeWord = (p: { kind: PlaceKind; type: string }): string => WORD[p.type] ?? KIND_WORD[p.kind];
