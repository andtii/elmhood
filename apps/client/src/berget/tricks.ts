// The trick contests: the park's five jumps for points, the longest jump over the train, and the whole way
// from the top for all one can get. Pure; the rider's part in one is a few numbers, as in a race (race.ts).
import { KICKERS } from './features.ts';
import { over, type Gate, type Medal } from './race.ts';
import { forestX, pisteX, ravineX, slideX, START } from './terrain.ts';

const gate = (z: number): Gate => ({ x: pisteX(z), z, yaw: Math.atan2(pisteX(z + 6) - pisteX(z - 6), 12), w: 15 });
export type ContestId = 'topp' | 'park' | 'krosa' | 'lavin';
/** gold, silver, bronze: at least so much */
export type Contest = { id: ContestId; name: string; unit: string; medals: [number, number, number] };
export const CONTESTS: Record<ContestId, Contest> = {
    topp: { id: 'topp', name: 'Fjällmästaren', unit: 'poäng', medals: [22000, 12000, 5000] },
    park: { id: 'park', name: 'Parkfinalen', unit: 'poäng', medals: [4500, 2200, 900] },
    krosa: { id: 'krosa', name: 'Längst över tåget', unit: 'm', medals: [30, 23, 16] },
    /** how far ahead of the avalanche one comes out (slide.ts) */
    lavin: { id: 'lavin', name: 'Lavinflykten', unit: 'm före', medals: [130, 60, 1] },
};
export const medalOf = (c: Contest, n: number): Medal => { const k = c.medals.findIndex((m) => n >= m); return (k < 0 ? 0 : 3 - k) as Medal; };
/** What is wanted for the next medal up, or 0 with the gold in hand. */
export const nextUp = (c: Contest, n: number) => [...c.medals].reverse().find((m) => n < m) ?? 0;
export const OVER_TRAIN = KICKERS.findIndex((k) => k.name === 'Tåghoppet');

/** The park: through its arch and it is on; the same trick again is worth half, then a quarter. */
export const PARK_FROM = gate(1335), PARK_TO = gate(1790), FALL = 300;
export type Park = { points: number; done: string[] };
export type ParkEvent = { type: 'start' } | { type: 'finish'; points: number; medal: Medal } | { type: 'off' };
export function runPark(p: Park | null, x0: number, z0: number, x1: number, z1: number, out: ParkEvent[]): Park | null {
    if (!p) { if (over(PARK_FROM, x0, z0, x1, z1) <= 0) return null; out.push({ type: 'start' }); return { points: 0, done: [] }; }
    if (over(PARK_TO, x0, z0, x1, z1)) { out.push({ type: 'finish', points: p.points, medal: medalOf(CONTESTS.park, p.points) }); return null; }
    if (z1 < PARK_FROM.z - 40 || z1 > PARK_TO.z + 40 || Math.abs(x1 - pisteX(z1)) > 110) { out.push({ type: 'off' }); return null; }
    return p;
}
/** A trick landed in the park: what it gives there. */
export function parkTrick(p: Park, name: string, points: number): number {
    const again = p.done.filter((d) => d === name).length, n = Math.round(points / 2 ** again / 10) * 10;
    p.done.push(name); p.points += n; return n;
}
export const parkFall = (p: Park) => { p.points = Math.max(0, p.points - FALL); };

/** Where one can set off from, and what there is to win below it (races and contests by their id). */
export type Start = { id: string; name: string; text: string; x: number; z: number; yaw: number; v: number; goals: string[] };
const on = (id: string, name: string, text: string, run: (z: number) => number, z: number, v: number, goals: string[]): Start => ({ id, name, text, x: run(z), z, yaw: Math.atan2(run(z + 8) - run(z - 2), 10), v, goals });
const ALL: Start[] = [
    { id: 'topp', name: 'Toppen', text: 'Hela vägen ner till OakValley', x: START.x, z: START.z, yaw: 0, v: 5, goals: ['topp', 'esplanaden'] },
    on('ravin', 'Edelweissravinen', 'Lössnö mellan klipporna', ravineX, 575, 8, ['linne']),
    on('lavin', 'Lavinsidan', 'Orörd snö, och en lavin efter dig', slideX, 676, 7, ['lavin']),
    on('skog', 'Gemsleden', 'Smal pist genom skogen', forestX, 668, 8, ['kloxhult']),
    on('torn', 'Vattentornet', 'Fjällets största hopp', pisteX, 1035, 11, []),
    on('park', 'Parken', 'Fem hopp i rad, och räcken att glida på', pisteX, 1300, 9, ['park']),
    on('station', 'Stationen', 'Sista backen före byn', pisteX, 1812, 15, ['krosa']),
];
/** Lavinsidan with its avalanche is being thought over: it is there in `pnpm dev` and the tests, not in a build.
 *  Without it the slope is untouched snow like the rest: no start, arches, contest or avalanche. */
export const AVALANCHE: boolean = import.meta.env.DEV;
export const startsWith = (avalanche: boolean) => ALL.filter((s) => avalanche || s.id !== 'lavin');
export const STARTS = startsWith(AVALANCHE);
