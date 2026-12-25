// "Dagens uppdrag": three small things to do on the mountain, an easy one, a middling one and a hard one.
// New at midnight in Älmhult and the same for everybody. Pure: told what happens on the ride, it counts.
// They give no points, so the records of one day can be held against another's.
import { toSwedish } from '@elmhood/protocol';
import { KICKERS } from './features.ts';
import { COURSES, type Medal } from './race.ts';
import { GRABS } from './sim.ts';
import { CONTESTS, type ContestId } from './tricks.ts';

/** What a job may ask for, told by game.ts as it happens. */
export type Did =
    | { type: 'trick'; name: string } | { type: 'jump'; k: number; wish: boolean } | { type: 'land'; dist: number } | { type: 'speed'; kmh: number }
    | { type: 'race'; course: number; missed: number; medal: Medal } | { type: 'contest'; id: ContestId; medal: Medal }
    | { type: 'herd' } | { type: 'shaken' };
/** `goal`: how many times; `is`: whether what happened is one of them. */
export type Job = { text: string; goal: number; is: (d: Did) => boolean };

const job = (text: string, is: Job['is'], goal = 1): Job => ({ text, goal, is });
const GRAB = [...GRABS.ski, ...GRABS.board].filter(Boolean), RAIL = /50-50|slide$/i;
const grabbed = (d: Did) => d.type === 'trick' && GRAB.some((g) => d.name.toLowerCase().includes(g.toLowerCase()));
const railed = (d: Did) => d.type === 'trick' && RAIL.test(d.name);
const round = (d: Did) => d.type === 'trick' && Number(/(\d+)(?!-)\b/.exec(d.name.replace('50-50', ''))?.[1] ?? 0) >= 360;
const clean = (i: number) => job(`Klara ${COURSES[i]!.name} utan att missa en port`, (d) => d.type === 'race' && d.course === i && !d.missed);
const silver = (i: number) => job(`Ta silver i ${COURSES[i]!.name}`, (d) => d.type === 'race' && d.course === i && d.medal >= 2);
const flip = (name: string, where: string) => { const k = KICKERS.findIndex((o) => o.name === name); return job(`Landa en volt över ${name} ${where}`, (d) => d.type === 'jump' && d.k === k && d.wish); };
const contest = (id: ContestId) => job(`Ta silver i ${CONTESTS[id].name}`, (d) => d.type === 'contest' && d.id === id && d.medal >= 2);

/** As many in each that no two have a factor in common (7, 8, 9): none comes two days in a row, and the same three
 *  come together again after 504 days. */
export const JOBS: readonly (readonly Job[])[] = [[
    job('Åk över fem hopp', (d) => d.type === 'jump', 5),
    job('Glid på två räcken', railed, 2),
    job('Åk en stund mitt i en renflock', (d) => d.type === 'herd'),
    job('Landa två hopp med grepp', grabbed, 2),
    job('Hoppa 25 meter långt', (d) => d.type === 'land' && d.dist >= 25),
    job('Åk från toppen hela vägen till OakValley', (d) => d.type === 'contest' && d.id === 'topp'),
    job('Landa ett helt varv', round),
], [
    clean(0),
    job('Åk ifrån en björn', (d) => d.type === 'shaken'),
    job('Glid på fem räcken', railed, 5),
    clean(1),
    job('Kom upp i 130 km/h', (d) => d.type === 'speed' && d.kmh >= 130),
    clean(2),
    job('Gör tricket som hoppet ber om, tre gånger', (d) => d.type === 'jump' && d.wish, 3),
    job('Hoppa 50 meter långt', (d) => d.type === 'land' && d.dist >= 50),
], [
    silver(0), flip('Tornhoppet', 'vid Vattentornet'), contest('park'), silver(1), flip('Arnikan', 'i Edelweissravinen'),
    job(`Hoppa ${CONTESTS.krosa.medals[1]} meter över tåget`, (d) => d.type === 'contest' && d.id === 'krosa' && d.medal >= 2),
    silver(2), flip('Gemssprånget', 'på Gemsleden'), contest('topp'),
]];

/** The day's number in Älmhult at a moment (ms). */
export const dayOf = (t: number) => Math.floor(toSwedish(t) / 86400000);
export const jobsOf = (day: number): Job[] => JOBS.map((l) => l[day % l.length]!);

/** The day, how far one is with each of its jobs, and on how many days one has done all three. */
export type Today = { day: number; n: number[]; days: number };
/** What was kept, made ready for this day: yesterday's counts are gone, the days stay. */
export function today(kept: unknown, day: number): Today {
    const k = kept as Partial<Today> | null, days = Number.isInteger(k?.days) && k!.days! > 0 ? k!.days! : 0;
    const ok = k?.day === day && Array.isArray(k.n) && k.n.length === JOBS.length && k.n.every((x) => Number.isInteger(x) && x >= 0);
    return { day, n: ok ? [...k.n!] : JOBS.map(() => 0), days };
}
export const isDone = (t: Today, i: number) => t.n[i]! >= jobsOf(t.day)[i]!.goal;
/** Counts what happened. Gives whether anything changed, the jobs it finished, and whether that was the last of them. */
export function count(t: Today, d: Did): { changed: boolean; done: Job[]; all: boolean } {
    const done: Job[] = []; let changed = false;
    jobsOf(t.day).forEach((j, i) => { if (isDone(t, i) || !j.is(d)) return; changed = true; if (++t.n[i]! >= j.goal) done.push(j); });
    const all = done.length > 0 && t.n.every((_, i) => isDone(t, i)); if (all) t.days++;
    return { changed, done, all };
}
