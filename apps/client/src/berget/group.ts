// A group on Paradisfjället: one starts it, the others join and wait in a row at the start until the one who leads it
// says go, and all are off at the same moment of the shared clock. The server knows nothing of it: each tells of their
// own part after their ride (live.ts), and what the one who has been in it longest says goes for all. When they leave,
// the next one leads. Pure; the screen is lobby.ts, what happens on the mountain is game.ts'.
import type { World } from './features.ts';
import type { Mate } from './live.ts';
import { COURSES } from './race.ts';
import { type Rider } from './sim.ts';
import { heightAt } from './terrain.ts';
import { STARTS } from './tricks.ts';

/** So many in one group, and so long (ms) from the leader's press until all are off: long enough for it to reach everybody. */
export const MOST = 8, COUNT = 4000;
/** One who hears of a start later than this (ms) after it waits for the next. */
export const LATE = 1200;
/** What one tells: `since`, when they joined, and `go`, when the race they last were in set off (server clock, `short`; 0 none); `time`: their time in it (hundredths; 0 not yet, -1 gave up). */
export type Part = { id: number; since: number; ready: boolean; course: number; go: number; time: number };
/** What can be raced: the mountain's three races, and simply being first in the village. */
export const RACES: { name: string; text: string }[] = [
    { name: COURSES[0]!.name, text: 'Portar från toppen till vattentornet' }, { name: COURSES[1]!.name, text: 'Smala portar genom skogen' },
    { name: COURSES[2]!.name, text: 'Portar i ravinen' }, { name: 'Först till byn', text: 'Valfri väg ner till OakValley' },
];
export const TO_TOWN = 3;

const DAY = 1e9;
/** The shared clock, short enough to send, never 0; and how long from `now` until `at` (ms, less than 0: past). */
export const short = (ms: number) => Math.round(ms) % DAY || 1, until = (at: number, now: number) => ((at - (now % DAY) + 1.5 * DAY) % DAY) - DAY / 2;

export const PART = 6, tellPart = (p: Part) => [p.id, p.since, p.ready ? 1 : 0, p.course, p.go, p.time];
/** A part as it was told, or null. */
export function hearPart(n: readonly number[]): Part | null {
    const [id, since, ready, course, go, time] = n as [number, number, number, number, number, number], is = (v: number, a: number, b: number) => Number.isInteger(v) && v >= a && v <= b;
    return n.length === PART && is(id, 1, 999999) && is(since, 0, DAY) && is(ready, 0, 1) && is(course, 0, RACES.length - 1) && is(go, 0, DAY) && is(time, -1, 9999999) ? { id, since, ready: ready === 1, course, go, time } : null;
}

export type Member = { id: number; name: string; me: boolean; board: boolean; part: Part; /** how far down they are now (m) */ z: number };
const last = (m: Mate) => m.list[m.list.length - 1];
/** Those in group `id`, the one who leads it first and then as they came. */
export function crew(id: number, mates: Iterable<Mate>, me: Member | null, now: number): Member[] {
    const all: Member[] = me ? [me] : [];
    for (const m of mates) {
        const q = last(m); if (q?.part?.id !== id) continue;
        // (what is heard is a little old: on by as much, or oneself would always be ahead)
        all.push({ id: m.id, name: m.name, me: false, board: q.board, part: q.part, z: (q.at[2]! + q.v[2] * Math.min(1, Math.max(0, now - m.off - q.t) / 1000)) / 100 });
    }
    return all.sort((a, b) => until(a.part.since, b.part.since) || a.id - b.id);
}
/** Every group there is to join. */
export function groups(mates: readonly Mate[], now: number): Member[][] {
    const ids = new Set<number>(); for (const m of mates) { const p = last(m)?.part; if (p) ids.add(p.id); }
    return [...ids].sort((a, b) => a - b).map((id) => crew(id, mates, null, now));
}
export const riding = (m: Member, go: number) => go > 0 && m.part.go === go && m.part.time === 0;
/** Those of the race that set off at `go`: the finished by their time, then those under way, farthest down first, last who gave up. */
export function order(all: readonly Member[], go: number): Member[] {
    const k = (m: Member) => (m.part.time > 0 ? 0 : m.part.time === 0 ? 1 : 2);
    return go ? all.filter((m) => m.part.go === go).sort((a, b) => k(a) - k(b) || (k(a) === 0 ? a.part.time - b.part.time : k(a) === 1 ? b.z - a.z : 0)) : [];
}
/** The start a member has just been told of, to be off with it; 0 when there is none. */
export const called = (all: readonly Member[], mine: Part, now: number) => { const p = all[0]?.part; if (!p || !p.go || p.go === mine.go) return 0; const t = until(p.go, now); return t > -LATE && t < COUNT + 2000 ? p.go : 0; };

/** The middle of the row before race `course`. */
export function line(course: number): { x: number; z: number; yaw: number } {
    const g = COURSES[course]?.gates[0]; if (!g) { const s = STARTS[0]!; return { x: s.x, z: s.z, yaw: s.yaw }; }
    return { x: g.x - Math.sin(g.yaw) * 2, z: g.z - Math.cos(g.yaw) * 2, yaw: g.yaw };
}
/** Where number `i` stands: the leader in the middle, the others in turn beside them. */
export function slot(course: number, i: number, on = 0): { x: number; z: number; yaw: number; v: number } {
    const l = line(course), n = i % MOST, u = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 1.6, back = Math.floor(i / MOST) * 3 - on;
    return { x: l.x + Math.cos(l.yaw) * u - Math.sin(l.yaw) * back, z: l.z - Math.sin(l.yaw) * u - Math.cos(l.yaw) * back, yaw: l.yaw, v: 0 };
}
/** While they wait the row stands below the arch, for the picture: so much farther down (m). */
export const WAIT = 6;
/** Off from standing, along the snow: with no way down in it one would be in the air on a steep start, and W a flip. */
export function push(w: World, r: Rider) {
    const v = 6, s = Math.sin(r.yaw), c = Math.cos(r.yaw), h = w.field.h; r.vx = s * v; r.vz = c * v; r.vy = (heightAt(h, r.x + s, r.z + c) - heightAt(h, r.x, r.z)) * v;
}
/** In the village: where it begins, since on the flat before the square one may come to a stop. */
export const TOWN_Z = 1990, inTown = (z: number) => z > TOWN_Z;
/** Whether nothing stands where the row does. */
export const clear = (w: World, course: number) => Array.from({ length: MOST }, (_, i) => slot(course, i)).every((p) => w.near(p.x, p.z).every((s) => Math.hypot(s.x - p.x, s.z - p.z) > s.r + 0.5));
