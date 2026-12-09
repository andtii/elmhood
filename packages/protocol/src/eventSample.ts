// A made-up but plausible week of events in Älmhult, served when the game server has no
// calendar feed (EVENTS_ICS_URL), and used by the client when the server can't be reached.
// Deterministic: the same `now` gives the same events everywhere. NOT real events: the billboard
// and the events view say "Exempel" while the source is the sample. The venues are real places
// in town; the events are not.
//
// Written as plain TypeScript that the Velt server compiles too (server/src/events.velt).
import { weekday } from '../../traffic/src/clock.ts';
import { CALENDAR_PAGE, fromSwedish, toSwedish, upcoming, type TownEvent } from './events.ts';

const DAY = 86400000;
const HOUR = 3600000;
/** How many days ahead the sample reaches. */
export const SAMPLE_DAYS = 28;

type Pattern = {
    title: string; place: string; address: string; cat: string;
    day: number;           // weekday, 0 = Sunday
    every: number;         // every n-th week (1 = weekly)
    from: number; to: number;   // local hours
    december: number;      // 0 any month, 1 only in December (before Christmas), -1 never then
    text: string;
};

const FOLKAN = 'Folkets Hus', FOLKAN_AT = 'Skolgatan 18, 343 31 Älmhult';
const PATTERNS: Pattern[] = [
    { title: 'Filmkväll på Folkets Hus', place: FOLKAN, address: FOLKAN_AT, cat: 'Filmer', day: 3, every: 1, from: 19, to: 21, december: 0,
        text: 'Veckans film på stora duken. Biljetter i entrén från en halvtimme innan.' },
    { title: 'Fredagsbio', place: FOLKAN, address: FOLKAN_AT, cat: 'Filmer', day: 5, every: 1, from: 19.5, to: 21.5, december: 0,
        text: 'En familjefilm på fredagskvällen. Popcorn i foajén.' },
    { title: 'Sagostund för de minsta', place: 'Älmhults bibliotek', address: '', cat: 'Barn och familj', day: 2, every: 1, from: 10, to: 10.75, december: 0,
        text: 'Vi läser bilderböcker tillsammans för barn mellan 2 och 5 år. Ingen anmälan.' },
    { title: 'Lunchmusik', place: 'Älmhults kyrka', address: '', cat: 'Musik och konserter', day: 4, every: 1, from: 12.25, to: 12.75, december: 0,
        text: 'En halvtimmes musik mitt på dagen. Fri entré.' },
    { title: 'Torgdag på Stortorget', place: 'Stortorget', address: '343 30 Älmhult', cat: 'Marknader', day: 6, every: 1, from: 9, to: 13, december: -1,
        text: 'Grönsaker, bröd, blommor och hantverk från trakten.' },
    { title: 'Julmarknad på Stortorget', place: 'Stortorget', address: '343 30 Älmhult', cat: 'Jul och högtider', day: 6, every: 1, from: 10, to: 15, december: 1,
        text: 'Julklappar, glögg, pepparkakor och hantverk i stånden. Tomten kommer vid tolv.' },
    { title: 'Stand up-kväll', place: FOLKAN, address: FOLKAN_AT, cat: 'Humor och standup', day: 4, every: 2, from: 19.5, to: 21, december: 0,
        text: 'Tre komiker från scenen i Malmö och en lokal förmåga. Från 15 år.' },
    { title: 'Språkcafé', place: 'Älmhults bibliotek', address: '', cat: 'Föreläsningar och samtal', day: 1, every: 1, from: 17.5, to: 19, december: 0,
        text: 'Öva svenska över en kopp kaffe. Alla nivåer är välkomna.' },
    { title: 'Söndagsvandring runt Möckeln', place: 'Stortorget', address: '343 30 Älmhult', cat: 'Natur och friluftsliv', day: 0, every: 1, from: 10, to: 12, december: -1,
        text: 'En lugn promenad på ungefär sex kilometer. Samling vid torget.' },
    { title: 'Julkonsert', place: 'Älmhults kyrka', address: '', cat: 'Jul och högtider', day: 0, every: 1, from: 16, to: 17, december: 1,
        text: 'Kören och kulturskolan sjunger in julen.' },
    { title: 'Spelkväll', place: 'Älmhults bibliotek', address: '', cat: 'Barn och familj', day: 6, every: 2, from: 14, to: 16, december: 0,
        text: 'Brädspel för stora och små. Ta med ditt favoritspel eller låna ett av våra.' },
];

/** Month (1..12) and day of month of a day number. */
function monthDay(days: number): number[] {
    const z = days + 719468;
    const era = Math.floor(z / 146097);
    const doe = z - era * 146097;
    const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
    const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
    const mp = Math.floor((5 * doy + 2) / 153);
    const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
    const m = mp < 10 ? mp + 3 : mp - 9;
    return [m, d];
}

/** The sample's events from today (Swedish time) to SAMPLE_DAYS ahead that aren't over at `now`. */
export function sampleEvents(now: number): TownEvent[] {
    const today = Math.floor(toSwedish(now) / DAY);
    const out: TownEvent[] = [];
    for (let day = today; day < today + SAMPLE_DAYS; day++) {
        const wd = weekday(day);
        const md = monthDay(day);
        const advent = md[0] == 12 && md[1] <= 23;
        const week = Math.floor((day + 3) / 7);       // weeks since a Monday
        for (const p of PATTERNS) {
            if (p.day != wd || week % p.every != 0) continue;
            if ((p.december == 1 && !advent) || (p.december == -1 && advent)) continue;
            const start = fromSwedish(day * DAY + p.from * HOUR);
            out.push({
                id: `sample-${p.cat}-${p.day}-${p.from}@${day}`,
                title: p.title,
                start,
                end: fromSwedish(day * DAY + p.to * HOUR),
                allDay: false,
                place: p.place,
                address: p.address,
                categories: [p.cat],
                description: p.text,
                url: CALENDAR_PAGE,
                image: '',
            });
        }
    }
    return upcoming(out, now);
}
