// Where a street's edge has a kerb, looked at as a whole and not piece by piece: a kerb that breaks off for a step or two goes on, a stub of one by itself is
// left out, and where one ends it sinks to the asphalt over its last metre (as driveKerbs.ts lowers it at a drive). Pure.
import type { XZ } from '@elmhood/town-kit';
import type { Low } from './driveKerbs.ts';

/** A piece of the carriageway's edge, from `a` to `b`; `n`: the way out from the street at each. `kerb`: null where the edge isn't drawn (under a bridge, in a tunnel's mouth). */
export type EdgePiece = { a: XZ; b: XZ; na: XZ; nb: XZ; kerb: boolean | null };

/** A gap in a kerb, or a kerb by itself, shorter than this is none (m); and over so much a kerb sinks at its end. */
export const SHORT = 2, SINK = 1;

const key = (p: XZ) => `${p[0].toFixed(3)} ${p[1].toFixed(3)}`;
const byStart = (pieces: readonly EdgePiece[]) => new Map(pieces.map((p, i) => [key(p.a), i])), byEnd = (pieces: readonly EdgePiece[]) => new Map(pieces.map((p, i) => [key(p.b), i]));
const long = (p: EdgePiece) => Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);

/** Stretches of pieces that follow on each other and are alike; `before`, `after`: what the pieces next to it are (undefined: none, as at the tile's edge, or it goes round). */
export function runs(pieces: readonly EdgePiece[], from: ReadonlyMap<string, number> = byStart(pieces), to: ReadonlyMap<string, number> = byEnd(pieces)) {
    const seen = new Uint8Array(pieces.length), out: { at: number[]; long: number; before?: boolean | null; after?: boolean | null }[] = [];
    // (again for the same piece if the walk from the first one didn't come by it: it goes off from a ring)
    for (let i = 0; i < pieces.length; i += seen[i]!) {
        if (seen[i]) continue;
        const p = pieces[i]!;
        let first = i;
        // (where two pieces begin at one corner the way back may go round a ring that this one isn't in: it ends at a piece it has passed)
        const back = new Set([i]);
        for (let k = to.get(key(p.a)); k !== undefined && !back.has(k) && !seen[k] && pieces[k]!.kerb === p.kerb; k = to.get(key(pieces[k]!.a))) { back.add(k); first = k; }
        const at: number[] = [];
        for (let k: number | undefined = first; k !== undefined && !seen[k] && pieces[k]!.kerb === p.kerb; k = from.get(key(pieces[k]!.b))) { seen[k] = 1; at.push(k); }
        const next = (k: number | undefined) => (k === undefined || pieces[k]!.kerb === p.kerb ? undefined : pieces[k]!.kerb);
        out.push({ at, long: at.reduce((s, k) => s + long(pieces[k]!), 0), before: next(to.get(key(pieces[first]!.a))), after: next(from.get(key(pieces[at.at(-1)!]!.b))) });
    }
    return out;
}

/** Lowered at `k` on piece `p`, `half` to each side. */
const low = (p: EdgePiece, k: XZ, n: XZ, half: number): Low => { const L = long(p) || 1, m = Math.hypot(...n) || 1; return { k, t: [(p.b[0] - p.a[0]) / L, (p.b[1] - p.a[1]) / L], n: [n[0] / m, n[1] / m], half, ramp: SINK }; };

/** The short ones left: stubs of kerb and gaps in one, and how many real ends there are (for the test on every tile). */
export function shortRuns(pieces: readonly EdgePiece[]) {
    const all = runs(pieces), of = (is: boolean) => all.filter((r) => pieces[r.at[0]!]!.kerb === is && r.before === !is && r.after === !is && r.long < SHORT).length;
    return { stubs: of(true), gaps: of(false), ends: all.reduce((s, r) => s + (pieces[r.at[0]!]!.kerb ? +(r.before === false) + +(r.after === false) : 0), 0) };
}

/** Sets `kerb` right in `pieces`, and tells where kerbs end, and where a gap that was filled is a path's (`way`): lowered there. An end at the tile's edge is none: it goes on in the next tile. */
export function kerbRuns(pieces: EdgePiece[], way: (p: XZ) => boolean = () => false): Low[] {
    const from = byStart(pieces), to = byEnd(pieces);
    const ends: Low[] = [];
    // (the gaps first: two stubs with a gap between them may be a kerb)
    for (const is of [false, true]) for (const r of runs(pieces, from, to)) {
        if (pieces[r.at[0]!]!.kerb === is && r.before === !is && r.after === !is && r.long < SHORT) {
            for (const k of r.at) pieces[k]!.kerb = !is;
            // (what pavement there is behind a stub lies low with it)
            if (is || r.at.some((k) => way(pieces[k]!.a) || way(pieces[k]!.b))) for (const k of r.at) { const p = pieces[k]!; ends.push(low(p, [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2], p.na, long(p) / 2)); }
        }
    }
    for (const r of runs(pieces, from, to)) {
        if (!pieces[r.at[0]!]!.kerb) continue;
        const p = pieces[r.at[0]!]!, q = pieces[r.at.at(-1)!]!;
        if (r.before === false) ends.push(low(p, p.a, p.na, 0));
        if (r.after === false) ends.push(low(q, q.b, q.nb, 0));
    }
    return ends;
}
