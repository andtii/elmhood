// What boule's HUD says and shows (section 62): the sides' colours and names, who lies nearest the
// jack and by how much, what the round would give if it ended now, the words for whose turn it is
// and for a round's points. Pure, tested (rules.test.ts).
import { bouleBest, bouleJack, bouleLeader, bouleScore, BOULE_BOT, type BouleCard, type BouleSpot } from '@elmhood/protocol';

/** Each side's colour: on its balls' band, its ring on the gravel, its dot and its line. */
export const SIDE_COLOUR = ['#ff5a5f', '#3aa0ff', '#ffc93c', '#5fd068'];
/** ...and in words, for "Röd ligger bäst". */
export const SIDE_WORD = ['Röd', 'Blå', 'Gul', 'Grön'];

/** A side's players as one name: "Du", "Ann & Bo", "Datorn (lätt)". */
export function sideName(c: BouleCard, side: number, me: number): string {
    const names = c.seats.filter((s) => s.side === side).map((s) => (s.id === me ? 'Du' : s.name));
    return names.length ? names.join(' & ') : SIDE_WORD[side] ?? '';
}

/** A side's balls still in hand this round. */
export function ballsLeft(c: BouleCard, side: number): number {
    return c.seats.filter((s) => s.side === side).reduce((n, s) => n + s.balls - s.thrown, 0);
}

/** A distance as one reads it: "8 cm", "1,4 m". */
export function distWord(m: number): string {
    if (m < 1) return `${Math.max(1, Math.round(m * 100))} cm`;
    return `${(Math.round(m * 10) / 10).toFixed(1).replace('.', ',')} m`;
}

export type Standing = { side: number; best: number; points: number };

/** Every side with a ball on the court, nearest the jack first, and what each would get now. */
export function standings(spots: BouleSpot[], sides: number): Standing[] {
    if (!bouleJack(spots)) return [];
    const pts = bouleScore(spots, sides);
    const out: Standing[] = [];
    for (let s = 0; s < sides; s++) {
        const best = bouleBest(spots, s);
        if (best < 1e9) out.push({ side: s, best, points: pts[s] ?? 0 });
    }
    return out.sort((a, b) => a.best - b.best);
}

/** The line over the nearest list: "Du ligger bäst · 2 poäng nu", or nothing on the court yet. */
export function leadWords(c: BouleCard, spots: BouleSpot[], me: number): string {
    const lead = bouleLeader(spots, c.sides);
    if (lead < 0) return bouleJack(spots) ? 'Ingen ligger nära än' : '';
    const pts = bouleScore(spots, c.sides)[lead] ?? 0;
    const who = sideName(c, lead, me);
    const verb = who === 'Du' ? 'ligger' : c.seats.filter((s) => s.side === lead).length > 1 ? 'ligger' : 'ligger';
    return `${who} ${verb} bäst · ${pts} ${pts === 1 ? 'poäng' : 'poäng'} nu`;
}

/** Whose turn, in a few words: "Din tur: kasta lillen", "Bos tur", "Datorn siktar…". */
export function turnWords(c: BouleCard, me: number): string {
    if (c.over) return '';
    if (c.turn === BOULE_BOT) return 'Datorn siktar…';
    const what = c.jackNext ? 'kasta lillen' : 'kasta ett klot';
    if (c.turn === me) return `Din tur: ${what}`;
    const s = c.seats.find((x) => x.id === c.turn);
    return s ? `${genitive(s.name)} tur` : '';
}

/** "Anna" → "Annas", "Lars" → "Lars". */
export const genitive = (n: string) => (/[sxz]$/i.test(n) ? n : `${n}s`);

/** What the last round gave: "Du fick 2 poäng", "Blå fick 1 poäng", or that nobody scored. */
export function roundWords(c: BouleCard, me: number): string {
    const side = c.last.findIndex((n) => n > 0);
    if (side < 0) return 'Inga poäng den omgången';
    const n = c.last[side]!;
    return `${sideName(c, side, me)} fick ${n} ${n === 1 ? 'poäng' : 'poäng'}`;
}

/** The end: "Du vann 13–8!", "Ann & Bo vann 13–11", or why it ended. */
export function endWords(c: BouleCard, me: number): string {
    if (c.winner < 0) return `Slut: ${c.why}`;
    const who = sideName(c, c.winner, me);
    return who === 'Du' ? `Du vann! ${c.why}` : `${who} vann · ${c.why}`;
}

/** Whether `me` plays alone and nothing is thrown yet: the computer's strength may be chosen. */
export function mayChooseLevel(c: BouleCard | null, me: number): boolean {
    return !!c && !c.over && c.round === 1 && c.jackNext && !c.shot && c.seats.filter((s) => s.id !== BOULE_BOT).length === 1 && c.seats.some((s) => s.id === me);
}

type Spot = { x: number; y: number };
/** How much slower than the finger the target moves: so they part, and one aims finely. */
export const SLOW = 0.5;
/** Aiming with a finger: where on the screen the target goes when a finger that came down at `from`, the target then at `target`, is
 *  at `at`. The finger may be anywhere (the pad by the left thumb asks for it): the target goes along with it, not to it. */
export const slid = (target: Spot, from: Spot, at: Spot): Spot => ({ x: target.x + (at.x - from.x) * SLOW, y: target.y + (at.y - from.y) * SLOW });

/** Report close calls in millimetres. Rounding both ranges to cm can hide a win. */
export function difference(near: Standing[]) {
    if (!near[0] || !near[1]) return '';
    const mm = Math.round((near[1].best - near[0].best) * 1000);
    if (near[1].best === near[0].best) return 'Lika nära';
    return `Försprång ${mm < 1 ? 'under 1 mm' : mm < 100 ? mm + ' mm' : distWord(mm / 1000)}`;
}
