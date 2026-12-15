// What the station's loudspeakers say and when, from the shared timetable and clock, so everyone on
// the platform hears the same (pure, tested). The words are clips (clips/phrases.txt), one after
// the other: "Öresundståg mot Malmö," "ankommer till spår ett." "Avgång, klockan" "tolv" "fyrtiofyra."
import type { StationBoard, TrainCall } from '@elmhood/protocol';
import { areaKey } from '../world/stream/towns.ts';
import { segDist } from '../hud/context.ts';

/** What there is to say about a train: it comes (or runs through), it is late, it is cancelled. */
export type News = 'comes' | 'late' | 'canceled';

/** ms before a train comes that it is announced. */
export const BEFORE = 75_000;
/** How late (ms) an announcement may still start: what was being said before it is over by then. */
const WINDOW = 25_000;
/** A train this late (ms) is said to be. */
const LATE = 3 * 60_000;
/** Late and cancelled trains are told of again this often (ms), from a while before their time. */
const AGAIN = 5 * 60_000;

/** "Malmö C" -> "malmo": the name of a destination's clip (clips/mot-malmo.mp3). */
export function slug(name: string): string {
    return name.toLowerCase().replace(/\s+(c|h|central|centralstation)$/, '').replace(/[åä]/g, 'a').replace(/[öø]/g, 'o').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** When a train comes: by its GPS, the latest estimate, or the timetable. */
export const comesAt = (c: TrainCall) => c.came ?? c.arrGps ?? c.arrEst ?? c.arr ?? c.depEst ?? c.dep ?? 0;

/** When a train leaves, as far as is known: not before it has come. */
const leavesAt = (c: TrainCall) => Math.max(c.depEst ?? c.dep ?? 0, c.arrEst ?? 0);

const runsThrough = (c: TrainCall) => !!c.pass || c.kind === 'freight';

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
/** The clips that say the time in Älmhult: "tolv" "fyrtiofyra." */
function time(ms: number): string[] {
    const [h, m] = clock.format(ms).split(':').map(Number);
    return [`kl-${h}`, `min-${m}`];
}

/** The clips that announce a train (names without .mp3), of those there are; null: nothing to say. */
export function announcement(c: TrainCall, news: News, has: (clip: string) => boolean): string[] | null {
    if (runsThrough(c)) return news === 'comes' ? ['passerar'] : null;
    const to = slug(c.to);
    const train = [`${c.kind}-${to}`, `mot-${to}`].find(has) ?? 'ett-tag';
    if (news === 'late') return [train, 'forsenat', ...time(leavesAt(c))];
    if (news === 'canceled') return ['installt', train, 'avgang', ...time(c.dep ?? 0)];
    if (c.arr == null || !has(`spar-${c.track}`)) return null;
    const out = [train, `spar-${c.track}`];
    if (/spår/i.test(c.info ?? '')) out.unshift('andrat-spar'); // "Spårändrat"
    // (not a time that is gone: a late train nobody has given a new one)
    if (c.dep != null && leavesAt(c) > comesAt(c) - 30_000) out.push('avgang', ...time(leavesAt(c)));
    return out;
}

/** A moment's name if something is said then, AGAIN apart around `dep` from `first` moments before it to `last` after. */
function moment(dep: number, now: number, first: number, last: number): number | null {
    const k = Math.floor((now - dep) / AGAIN);
    return k >= -first && k <= last && now - dep - k * AGAIN < WINDOW ? k : null;
}

function newsOf(c: TrainCall, now: number): [News, number] | null {
    if (c.canceled) {
        const k = c.dep == null || runsThrough(c) ? null : moment(c.dep, now, 2, 0);
        return k === null ? null : ['canceled', k];
    }
    const at = comesAt(c) - BEFORE;
    if (now >= at) return now < at + WINDOW ? ['comes', 0] : null;
    if (c.dep == null || runsThrough(c) || c.arrAct || c.depAct) return null;
    // (it is announced soon enough anyway in the last minutes)
    if (leavesAt(c) - c.dep < LATE || at - now < 60_000) return null;
    const k = moment(c.dep, now, 1, Infinity);
    return k === null ? null : ['late', k];
}

/** What to announce now, if anything, of what isn't yet in `said` (adds it): the train that comes first. */
export function toAnnounce(trains: TrainCall[], now: number, said: Set<string>): { train: TrainCall; news: News } | null {
    let best: { train: TrainCall; news: News; key: string } | null = null;
    for (const train of trains) {
        const n = newsOf(train, now);
        if (!n) continue;
        const key = `${train.id}|${n[0]}|${n[1]}`;
        if (said.has(key) || (best && n[0] !== 'comes')) continue;
        best = { train, news: n[0], key };
        if (n[0] === 'comes') break;
    }
    if (!best) return null;
    said.add(best.key);
    return { train: best.train, news: best.news };
}

/** A station whose loudspeakers can be heard: its platforms and the trains calling there. */
export type Station = { name: string; stops: readonly { a: [number, number]; b: [number, number] }[]; trains: TrainCall[] };

/** The station whose platform is nearest (x, z) within `ear` m, and the middle of that platform. */
export function stationNear(x: number, z: number, stations: readonly Station[], ear: number): { station: Station; d: number; x: number; z: number } | null {
    let best: { station: Station; d: number; x: number; z: number } | null = null;
    for (const station of stations) for (const s of station.stops) {
        const d = segDist(x, z, s.a, s.b);
        if (d <= ear && (!best || d < best.d)) best = { station, d, x: (s.a[0] + s.b[0]) / 2, z: (s.a[1] + s.b[1]) / 2 };
    }
    return best;
}

/** The stations whose loudspeakers there are where the player is: Älmhult's (its platforms `home`,
 *  its calls `trains`), and the station of the town `key` they are in (its platforms `stops`) when
 *  that has a board of its own in `others`. */
export function stationsAt(key: string, stops: Station['stops'], home: Station['stops'], trains: TrainCall[], others: StationBoard[]): Station[] {
    const list: Station[] = [{ name: 'Älmhult', stops: home, trains }];
    const board = key ? others.find((b) => areaKey(b.station) === key) : undefined;
    if (board && stops.length) list.push({ name: board.station, stops, trains: board.trains });
    return list;
}
