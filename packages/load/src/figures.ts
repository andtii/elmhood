// What a load test measures from the players' side, in a form that can be added together. Pure.
import { bucketOf } from '../../protocol/src/loadSteps.ts';

/** How long things took (ms): counted in steps a fifth wider each, so that thousands of them are a
 *  few numbers, from several objects added together. */
export class Spread {
    n: number[];
    constructor(n: number[] = []) { this.n = n; }
    add(ms: number) {
        const i = bucketOf(ms);
        while (this.n.length <= i) this.n.push(0);
        this.n[i]!++;
    }
    join(o: readonly number[]) { o.forEach((v, i) => { this.n[i] = (this.n[i] ?? 0) + v; }); }
    get count() { return this.n.reduce((a, b) => a + b, 0); }
    /** Not more than this in `share` (0..1) of the cases; -1: nothing measured. */
    at(share: number): number {
        const all = this.count;
        if (!all) return -1;
        let left = all * share;
        for (let i = 0; i < this.n.length; i++) { left -= this.n[i]!; if (left <= 1e-9) return Math.round(1.2 ** i); }
        return Math.round(1.2 ** (this.n.length - 1));
    }
}

/** A group of players since it was last asked. Sizes in characters, as good as bytes. */
export type Part = {
    /** connected now, meant to be, and connections the server ended or that never came */
    here: number; wanted: number; lost: number;
    inSize: number; outSize: number; snapshots: number;
    /** how late snapshots came, and how late the group's own timer (`Spread.n`) */
    late: number[]; own: number[];
    /** the snapshots' steps (steps.ts `Tail.b`) */
    steps: number[][];
    /** there and back by the test's own clock (steps.ts `Trips`, `Spread.n`), the quickest of them (ms, -1: none), and of
     *  each connection how its quickest way out and in differ from its first (ms) */
    round: number[]; quickest: number; out: number[]; in: number[];
    /** what the server refused, and the last of it */
    errors: number; error: string;
};

export function joinParts(parts: readonly Part[]): Part {
    const late = new Spread(), own = new Spread(), round = new Spread(), out: Part = { here: 0, wanted: 0, lost: 0, inSize: 0, outSize: 0, snapshots: 0, late: late.n, own: own.n, steps: [], round: round.n, quickest: -1, out: [], in: [], errors: 0, error: '' };
    for (const p of parts) {
        for (const k of ['here', 'wanted', 'lost', 'inSize', 'outSize', 'snapshots', 'errors'] as const) out[k] += p[k];
        late.join(p.late); own.join(p.own); round.join(p.round);
        out.out.push(...p.out); out.in.push(...p.in);
        if (p.quickest >= 0) out.quickest = out.quickest < 0 ? p.quickest : Math.min(out.quickest, p.quickest);
        if (p.error) out.error = p.error;
    }
    return out;
}
