// What a page complained of on a round through the town (browser-round.ts), told once a cause. Pure, tested.
import { ALLOWED } from './localTown.ts';

export type Complaint = { kind: string; /** as it was first said */ text: string; stack: string; times: number; places: string[] };
export type Complaints = Map<string, Complaint>;

/** The same complaint for another tile, file, number or address is the same cause. */
export const causeOf = (kind: string, text: string) => `${kind}: ${text}`
    .replace(/https?:\/\/[^/\s]+/g, '').replace(/([-.])[\w-]{8}(\.\w+)/g, '$1#$2').replace(/0x[0-9a-f]+/gi, '#').replace(/[-+]?\d+(\.\d+)?/g, '#');

/** `place`: where the page was; the first eight are kept. What isn't the game's fault (ALLOWED) isn't noted. */
export function complaint(all: Complaints, kind: string, text: string, place: string, stack = '') {
    if (ALLOWED.some((a) => a.re.test(text))) return;
    const key = causeOf(kind, text), c = all.get(key) ?? { kind, text, stack, times: 0, places: [] };
    c.times++;
    if (c.places.length < 8 && !c.places.includes(place)) c.places.push(place);
    all.set(key, c);
}

const RANK = ['uncaught', 'crash', 'console error', 'HTTP', 'request failed'];
/** A paragraph a cause, the worst first. */
export function tell(all: Complaints): string[] {
    const rank = (c: Complaint) => { const i = RANK.findIndex((k) => c.kind.startsWith(k)); return i < 0 ? RANK.length : i; };
    return [...all.values()].sort((a, b) => rank(a) - rank(b) || b.times - a.times)
        .map((c) => [`${c.kind} (${c.times}): ${c.text.slice(0, 600)}`, ...(c.stack ? [`    ${c.stack.split('\n').slice(0, 5).join('\n    ')}`] : []), ...c.places.map((p) => `    at ${p}`)].join('\n'));
}
