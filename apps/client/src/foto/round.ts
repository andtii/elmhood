// A round: a walk photographed stop by stop as one photo job, like a disc golf course hole by hole
// (AGENTS.md section 34). Each photo says which stop it is from and, when there are choices, what
// it shows. Pure, tested.

export type Round = {
    /** what a stop is called: "Hål" */
    step: string;
    /** the stop we are at, from 1 */
    n: number;
    /** what a photo can be of, and which one it is now ('' : none of them) */
    marks: string[];
    mark: string;
    /** the last stop, when it is known how many there are */
    last?: number;
};

/** What one photographs at a hole of disc golf. */
const GOLF = ['Utkast', 'Fairway', 'Korg', 'Skylt'] as const;

/** What a round can be of. A new one is a line here, and its button on the page (Foto.tsx). */
export const ROUNDS = {
    golf: { step: 'Hål', marks: GOLF, name: 'Discgolf, 9 hål', last: 9 },
    golf18: { step: 'Hål', marks: GOLF, name: 'Discgolf, 18 hål', last: 18 },
    walk: { step: 'Stopp', marks: [], name: '', last: 99 },
} as const satisfies Record<string, { step: string; marks: readonly string[]; name: string; last: number }>;
export type RoundKind = keyof typeof ROUNDS;

const MOST = 99;

export function newRound(kind: RoundKind): Round {
    const { step, marks, last } = ROUNDS[kind];
    return { step, n: 1, marks: [...marks], mark: marks[0] ?? '', last };
}

/** "Hål 3" */
export const stopName = (r: Round, n = r.n) => `${r.step} ${n}`;

/** On to the next stop, or back to the one before; a new stop starts with the first mark. */
export function goOn(r: Round, by: 1 | -1) {
    r.n = Math.max(1, Math.min(r.last ?? MOST, r.n + by));
    r.mark = r.marks[0] ?? '';
}

/** How many photos each stop has, in the stops' order. */
export function stopsOf(shots: { meta: { stop?: string } }[]): [string, number][] {
    const n = new Map<string, number>();
    for (const s of shots) if (s.meta.stop) n.set(s.meta.stop, (n.get(s.meta.stop) ?? 0) + 1);
    return [...n].sort((a, b) => a[0].localeCompare(b[0], 'sv', { numeric: true }));
}

/** The stop after `stop` among those there are, round and round: for a photo with the wrong one. */
export function otherStop(r: Round, shots: { meta: { stop?: string } }[], stop: string | undefined): string {
    const last = Math.max(r.n, ...shots.map((s) => Number(/\d+$/.exec(s.meta.stop ?? '')?.[0] ?? 1)));
    const n = Number(/\d+$/.exec(stop ?? '')?.[0] ?? 0);
    return stopName(r, (n % last) + 1);
}

/** The middle of where the photos were taken, or null when none of them knows. */
export function middleOf(shots: { meta: { x?: number; z?: number } }[]): { x: number; z: number } | null {
    const at = shots.flatMap((s) => (s.meta.x !== undefined && s.meta.z !== undefined ? [[s.meta.x, s.meta.z] as const] : []));
    if (!at.length) return null;
    return { x: at.reduce((s, p) => s + p[0], 0) / at.length, z: at.reduce((s, p) => s + p[1], 0) / at.length };
}
