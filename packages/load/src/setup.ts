// A load test's setup, what it may be at most and what it will cost (docs/design/load-test.md). Pure.
import { TICK_HZ } from '../../protocol/src/messages.ts';

/** The most one test may be. One runs at a time. */
export const MOST = { players: 100, minutes: 30, gigabytes: 30 } as const;
/** How many players one object carries. A guess until it is measured (docs/design/load-test.md). */
export const PER_OBJECT = 25;

/** Where the players keep to: all over Älmhult, or round a place (m). */
export const GATHERED = 40;
export type Place = 'spread' | 'torget' | 'station' | 'player';
export const PLACES: Record<Exclude<Place, 'spread' | 'player'>, { x: number; z: number; name: string }> = {
    torget: { x: 88, z: -45, name: 'Stortorget' },
    station: { x: 20, z: -75, name: 'stationen' },
};

/** "spridda i Älmhult", "vid Stortorget", ... */
export const whereText = (at: Place) => (at === 'spread' ? 'spridda i Älmhult' : `vid ${at === 'player' ? 'en spelare' : PLACES[at].name}`);

/** `arrive`: seconds from the first player's coming to the last's; `pid`: the player to gather round
 *  (`at` 'player'), for the start only: it is never kept; `guard`: stop when the server is too strained. */
export type Setup = { name: string; players: number; minutes: number; arrive: number; at: Place; pid?: string; guard: boolean };

const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;

/** The setup in `v`, or what is wrong with it, in Swedish. `keeping`: to be saved, so without whom to
 *  gather round. */
export function readSetup(v: unknown, keeping = false): Setup | string {
    const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
    const name = typeof o.name === 'string' ? o.name.replace(/\s+/g, ' ').trim() : '';
    if (!name || [...name].length > 40) return 'Ge testet ett namn på högst 40 tecken.';
    if (!whole(o.players, 1, MOST.players)) return `Välj mellan 1 och ${MOST.players} spelare.`;
    if (!whole(o.minutes, 1, MOST.minutes)) return `Välj mellan 1 och ${MOST.minutes} minuter.`;
    if (!whole(o.arrive, 0, o.minutes * 60)) return 'Spelarna måste hinna komma innan testet är slut.';
    if (o.at !== 'spread' && o.at !== 'torget' && o.at !== 'station' && o.at !== 'player') return 'Välj var spelarna ska vara.';
    if (o.at === 'player' && !keeping && (typeof o.pid !== 'string' || !/^p_[A-Za-z0-9]{10}$/.test(o.pid))) return 'Välj en spelare som är inne.';
    return { name, players: o.players, minutes: o.minutes, arrive: o.arrive, at: o.at, ...(o.at === 'player' && !keeping ? { pid: o.pid as string } : {}), guard: o.guard !== false };
}

/** A player in somebody's snapshot is about so many characters; the rest of a snapshot, and the cars,
 *  a second. */
const ENTITY = 118, REST = 1500;
/** How many of a spread test's players one of them sees, of a hundred. */
const IN_SIGHT = 0.1;
/** Dollars (Cloudflare, December 2026): a GB out of a container in Europe, a million requests (20
 *  incoming WebSocket messages are one), a million GB-s, and the GB-s of an object's hour. */
const PRICE = { gb: 0.025, requests: 0.15, duration: 12.5, hour: 450 } as const;

/** What a run sends (GB) and costs at most (dollars), before what the plan includes. Calculated. */
export function estimate(s: Pick<Setup, 'players' | 'minutes' | 'arrive' | 'at'>): { gigabytes: number; dollars: number } {
    const sec = s.minutes * 60, n = s.players;
    // while they arrive: n on average half there, and a crowd's square a third
    const share = s.at === 'spread' ? IN_SIGHT : 1;
    const full = sec - s.arrive, pairs = n * n * share * (full + s.arrive / 3), alone = n * (full + s.arrive / 2);
    const gigabytes = Math.min(MOST.gigabytes, (pairs * ENTITY * TICK_HZ + alone * REST) / 1e9);
    const requests = alone * TICK_HZ * 2.5 / 20, objects = Math.ceil(n / PER_OBJECT) + 1;
    const dollars = gigabytes * PRICE.gb + requests / 1e6 * PRICE.requests + objects * sec / 3600 * PRICE.hour / 1e6 * PRICE.duration;
    return { gigabytes, dollars };
}
