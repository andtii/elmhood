// What Folkets Hus' posters and programme board show (pure, tested in pick.test.ts): the coming
// week's shows from GET /folkan (packages/protocol/src/folkan.ts). Dates in Swedish, by the house's
// clock, with the events view's words (events/format.ts).
import type { FolkanShow } from '@elmhood/protocol';
import { clock, dayLabel, parts, shortDay, shortMonth } from '../events/format.ts';

/** The showcase posters: one per title, the stage's first (there are fewer of them), then by time. */
export function pickPosters(shows: FolkanShow[], n: number): FolkanShow[] {
    const firsts: FolkanShow[] = [];
    const seen = new Set<string>();
    for (const s of shows) {
        if (seen.has(s.title)) continue;
        seen.add(s.title);
        firsts.push(s);
    }
    const stage = firsts.filter((s) => s.kind === 'scen').slice(0, Math.ceil(n / 2));
    const films = firsts.filter((s) => s.kind === 'film');
    return [...stage, ...films].slice(0, n).sort((a, b) => a.at - b.at);
}

/** The other times a poster's title is on in the list, after its first ("lör 19:00, sön 15:00"). */
export function moreTimes(shows: FolkanShow[], first: FolkanShow, max = 3): string {
    const more = shows.filter((s) => s.title === first.title && s.at > first.at).slice(0, max);
    return more.map((s) => `${shortDay(s.at)} ${clock(s.at)}`).join(', ');
}

/** A row of the programme board. */
export type BoardRow = { day: string; time: string; title: string; kind: FolkanShow['kind']; label: string };

/** The board's rows: the week in time order, at most `max` (the rest is on the site). */
export function boardRows(shows: FolkanShow[], now: number, max: number): BoardRow[] {
    return shows.slice(0, max).map((s) => ({ day: dayLabel(s.at, now), time: clock(s.at), title: s.title, kind: s.kind, label: s.label }));
}

/** "tor 17 dec" */
export const posterDate = (ms: number) => `${shortDay(ms)} ${parts(ms).d} ${shortMonth(ms)}`;

/** The word on a poster's band and the board's tag. */
export const KIND_WORD: Record<FolkanShow['kind'], string> = { film: 'PÅ DUKEN', scen: 'PÅ SCEN' };
