// Which step the lateness of a load test's snapshots is in, and what it names as the bottleneck
// (docs/design/load-test.md, "The steps"). Every snapshot's steps add up to how late it came; what
// counts is the latest twentieth of them. Pure.
import { bucketOf, noTimes, READ, SENT, SINCE, STOOD, WAITED, WOKE, WORK, WRITTEN, type PartTimes, type Steps, type Threads, type Times } from '../../protocol/src/loadSteps.ts';
import { Spread } from './figures.ts';
import type { Run } from './runTypes.ts';

/** A snapshot's steps as they are kept: the server's first four (loadSteps.ts), then its way out of the server, and the rest of the way. */
export const OUT = 4, WAY = 5, STEPS = 6;

/** Snapshots by how late they came (as `Spread`): of each step, how many and the steps' sums. */
export class Tail {
    b: number[][];
    constructor(b: number[][] = []) { this.b = b; }
    add(late: number, steps: readonly number[]) {
        const i = bucketOf(late);
        while (this.b.length <= i) this.b.push([]);
        this.put(i, [1, ...steps]);
    }
    private put(i: number, v: readonly number[]) { v.forEach((x, k) => { this.b[i]![k] = (this.b[i]![k] ?? 0) + x; }); }
    join(o: readonly (readonly number[])[]) { o.forEach((v, i) => { this.b[i] ??= []; this.put(i, v); }); }
    /** The mean of each step over the latest `share` of the snapshots; null: none measured. */
    latest(share: number): number[] | null {
        const all = this.b.reduce((a, v) => a + (v?.[0] ?? 0), 0);
        if (!all) return null;
        const out = Array<number>(STEPS).fill(0), want = all * share;
        for (let i = this.b.length - 1, left = want; i >= 0 && left > 1e-9; i--) {
            const [n = 0, ...sums] = this.b[i] ?? [];
            if (!n) continue;
            const take = Math.min(n, left);
            sums.forEach((x, k) => { out[k]! += x / n * take; });
            left -= take;
        }
        return out.map((x) => Math.round(x / want * 10) / 10);
    }
}

/** So many snapshots can wait to hear when they were written: ten seconds of them. */
const WAITING = 150;

/** The quickest of something, which a single wrong reading of a clock doesn't move: of the quickest in every QUICKEST ms, the one that
 *  a quarter of them are below. Until there are four of those it is the very quickest. */
const QUICKEST = 2000;
export class Quickest {
    private all: number[] = [];
    private now = Infinity;
    private until = -Infinity;
    private is = Infinity;
    /** `v` came at `at` (ms): how much more it is than the quickest. */
    over(v: number, at: number): number {
        if (at >= this.until) {
            if (this.now < Infinity) this.all.push(this.now);
            this.all.sort((a, b) => a - b);
            this.is = this.all[this.all.length >> 2] ?? Infinity;
            this.now = Infinity;
            this.until = at + QUICKEST;
        }
        this.now = Math.min(this.now, v);
        return Math.max(0, v - (this.all.length < 4 ? Math.min(this.is, this.now) : this.is));
    }
}

/** A connection's snapshots: each is whole only when a later one says how long it took out of the server.
 *  How much longer than the quickest one was on its way needs both clocks, and a clock that jumps or drifts looks like a way that got
 *  longer. But its way out is a part of its way there and back (`Trips`), which the test's clock measures alone: it is never later than
 *  that is longer than the quickest. One that brought nothing back has the longer of those before and after it. */
export class Follow {
    private out = new Quickest();
    private round = new Quickest();
    private last = 0;
    private open = new Map<number, { first: number[]; way: number; most: number; sure: boolean }>();
    /** A snapshot made at `t` (the server's ms) with `steps` came at `at` (ours), `trip` ms there and back (null: not known): how late
     *  those it makes whole were, and their steps. */
    hear(t: number, steps: readonly number[], at: number, trip: number | null): { late: number; steps: number[] }[] {
        const { open } = this, done: { late: number; steps: number[] }[] = [], before = this.last;
        if (trip !== null) this.last = this.round.over(trip, at);
        open.set(t, { first: steps.slice(0, SINCE), way: this.out.over(at - t - steps[SINCE]!, at), most: trip === null ? before : this.last, sure: trip !== null });
        if (open.size > WAITING) open.delete(open.keys().next().value!);
        for (let i = WRITTEN; i + 1 < steps.length; i += 2) {
            const was = open.get(steps[i]!);
            if (!was) continue;
            open.delete(steps[i]!);
            const way = Math.min(was.way, was.sure ? was.most : Math.max(was.most, this.last)), out = Math.min(way, steps[i + 1]!), all = [...was.first, out, way - out];
            done.push({ late: all.reduce((a, b) => a + b, 0), steps: all });
        }
        return done;
    }
}

/** A connection must have this many in one beat for its quickest to say anything: one in a quiet place has five a second, one who stands still hardly any (server/src/snapdue.velt, protocol stateSend.ts). */
export const ENOUGH = 10;

/** A connection's ways there and back (loadSteps.ts SENT). Out and in each need both clocks, so only how their quickest change is
 *  known: two clocks that go apart make one longer and the other as much shorter, a way that gets longer does only the first. */
export class Trips {
    private n = 0;
    private out = Infinity;
    private in = Infinity;
    private first: [out: number, into: number] | null = null;
    /** A snapshot handed over at `handed` (the server's ms) came at `at` (ours) with `echo`: how long there and back (ms). */
    hear(handed: number, echo: readonly number[], at: number): number {
        const out = at - handed, into = echo[READ]! - echo[SENT]!;
        this.n++;
        this.out = Math.min(this.out, out);
        this.in = Math.min(this.in, into);
        return Math.max(0, out + into);
    }
    /** The quickest out and in since the last time, less those of its first beat; null: too few. */
    beat(): [out: number, into: number] | null {
        const { n, out } = this, into = this.in;
        this.n = 0;
        this.out = this.in = Infinity;
        if (n < ENOUGH) return null;
        this.first ??= [out, into];
        return [tenth(out - this.first[0]), tenth(into - this.first[1])];
    }
}

/** The middle one; null: none. */
export function middle(v: readonly number[]): number | null {
    return v.length ? [...v].sort((a, b) => a - b)[v.length >> 1]! : null;
}

/** Mean, not more than in 95 % of the cases, and the longest (ms); -1: none. */
export type Three = [mean: number, most: number, longest: number];
export const tenth = (v: number) => Math.round(v * 10) / 10;
function three(t: Times): Three {
    const s = new Spread(t.n), n = s.count;
    return n ? [tenth(t.sum / n), Math.min(s.at(0.95), tenth(t.max)), tenth(t.max)] : [-1, -1, -1];
}
/** The server during a beat, small enough to be kept with it: per update, and per second where `Sec`. */
export type Beat = {
    n: number; late: Three; work: Three; cpu: Three; waited: Three; writing: Three; news: Three;
    /** there and back to the real players' pages; missing in tests from before it was told */
    real?: Three;
    /** mean on the clock, mean of processor time (-1: unknown), longest on the clock */
    parts: [name: string, clock: number, cpu: number, longest: number][];
    readsSec: number; readCpuSec: number; processSec: number; /** of it, in the system's kernel; missing in tests from before it was told */ systemSec?: number; stealSec: number; costSec: number;
    /** ms a second: ran, and stood ready without a processor */
    threads: [name: string, n: number, runSec: number, readySec: number][];
    workers: number; cores: number; unsent: number; unread: number;
};
export function beatOf(s: Steps): Beat {
    const n = new Spread(s.work.n).count, sec = Math.max(0.001, s.span / 1000), per = (v: number) => (v < 0 ? -1 : tenth(v / sec));
    return {
        n, late: three(s.late), work: three(s.work), cpu: three(s.cpu), waited: three(s.waited), writing: three(s.writing), news: three(s.news), real: three(s.real ?? noTimes()),
        parts: s.parts.map((p: PartTimes) => [p.name, p.clock / Math.max(1, n), p.cpu < 0 ? -1 : p.cpu / Math.max(1, n), p.max].map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)) as Beat['parts'][0]),
        readsSec: per(s.reads), readCpuSec: per(s.readCpu), processSec: per(s.process), systemSec: per(s.system ?? -1), stealSec: per(s.steal), costSec: per(s.cost),
        threads: s.threads.map((t: Threads) => [t.name, t.n, per(t.run), per(t.ready)]), workers: s.workers, cores: s.cores, unsent: s.unsent, unread: s.unread,
    };
}

/** What the latest snapshots waited for. none: they weren't late; unsure: no step has more than half of it, or it isn't known. */
export type Neck = 'still' | 'queue' | 'work' | 'receiver' | 'way' | 'test' | 'none' | 'unsure';
/** Less than this late isn't late (ms, the mean of the latest twentieth). */
export const IN_TIME = 50;

/** A server held back in more than this of its periods, or using more than this of its quota, has no processor left. Both are the
 *  kernel's counts in 41 runs in a container (docs/design/load-test.md, "When the processor is used up"): every run
 *  held back in over 75 % of its periods was 95 ms late or more, and no other was; every one that used over 85 % was 32 ms late or more. */
export const SPENT = { held: 0.75, used: 0.85 } as const;

/** With everybody in: the share of its periods in which the server was held back (-1: it can't see that), the processor time it
 *  used and what it gets (ms a second, -1: unknown). `spent`: it had no more. It may count more than it gets: where it
 *  can't see that it stood still, it takes that time for its own. */
export function processorOf(r: Run): { held: number; used: number; gets: number; spent: boolean } {
    const rows = r.rows.filter((x) => x.at > r.setup.arrive + 10 && x.beat), mean = (v: number[]) => { const k = v.filter((x) => x >= 0); return k.length ? k.reduce((a, b) => a + b, 0) / k.length : -1; };
    const held = mean(rows.map((x) => x.throttled)), used = tenth(mean(rows.map((x) => x.beat!.processSec))), gets = r.cpuLimit > 0 ? tenth(r.cpuLimit * 1000) : -1;
    return { held, used, gets, spent: held > SPENT.held || (gets > 0 && used > SPENT.used * gets) };
}

/** The bottleneck by the run's own figures: `ms` of the `late` ms. `still`: the server got no processor; `queue`: it
 *  had one, but what was to be done waited inside it. A server without a processor is late with everything, also with writing out and
 *  taking what comes in. So with none left that is the bottleneck, `ms` being what is seen inside the server; with only a sign
 *  of it, neither the way nor a receiver is blamed, and `but` says which of them it would have been. */
export function bottleneck(r: Run): { neck: Neck; ms: number; late: number; but?: Neck } {
    const s = r.latestSteps;
    if (!s) return { neck: 'unsure', ms: 0, late: 0 };
    const late = tenth(s.reduce((a, b) => a + b, 0));
    if (late < IN_TIME) return { neck: 'none', ms: 0, late };
    if (r.slow) return { neck: 'test', ms: 0, late };
    if (processorOf(r).spent) return { neck: 'still', ms: tenth(late - s[WAY]!), late };
    const inside = s[STOOD]! + s[WOKE]! + s[OUT]!, sign = stoodStill(r);
    const sum = ([['work', s[WORK]!], ['receiver', s[WAITED]!], ['way', s[WAY]!], [sign ? 'still' : 'queue', inside]] as [Neck, number][]).sort((a, b) => b[1] - a[1])[0]!;
    if (sum[1] <= late / 2) return { neck: 'unsure', ms: tenth(sum[1]), late };
    if (sign && (sum[0] === 'way' || sum[0] === 'receiver')) return { neck: 'unsure', ms: tenth(sum[1]), late, but: sum[0] };
    return { neck: sum[0], ms: tenth(sum[1]), late };
}

/** Whether something says that the server stood still: the kernel's own count, time taken from the
 *  machine, or updates that took much longer on the clock than in processor time. */
export function stoodStill(r: Run): string {
    const rows = r.rows.filter((x) => x.beat && x.beat.n), mean = (f: (b: Beat) => number) => rows.reduce((a, x) => a + f(x.beat!), 0) / Math.max(1, rows.length);
    if (!rows.length) return '';
    if (r.rows.some((x) => x.throttled > 0.2)) return 'kernel';
    if (mean((b) => b.stealSec) > 100) return 'steal';
    const cpu = mean((b) => b.cpu[0]);
    return cpu >= 0 && mean((b) => b.work[0]) > 1.5 * cpu + 1 ? 'clock' : '';
}
