// Whose buses the town map shows, and the timetables and live feeds it needs for them. Only while the
// map is open (Map.tsx calls `update` from its frames): a town's timetable is fetched the first time
// the map shows the town, and an operator's live feed (Skåne's: op=skane) is asked for only while the
// map shows one of its towns, at most every POLL_MS. The world's own timetable and feed (buses/store.ts)
// serve where they are the same. Pure but for the loaders and the fetch it is given.
import type { BusLive, BusTimetable } from '@elmhood/protocol';
import { busMarks, type BusMark, type BusSource } from '../buses/onMap.ts';
import { liveDelays, type Live, type Prepared } from '../buses/plan.ts';
import type { Bounds } from './view.ts';

/** How often a live feed of the map's own is asked for again (ms), as the world's (store.ts). */
export const POLL_MS = 20000;
/** A timetable that didn't come is asked for again after this long (ms). */
export const RETRY_MS = 30000;
/** The map shows a town's buses when its box is this near the screen (m). */
const MARGIN = 300;

export type MapBusDeps = {
    /** a town's timetable, ready (from the world's store when it has it), else undefined */
    have: (key: string) => Prepared | undefined;
    prepare: (tt: BusTimetable) => Prepared;
    /** the world's live feed and whose it is ('krono' or 'skane') */
    worldFeed: () => { op: string; live: BusLive | null };
    /** asks the game server for an operator's live feed */
    fetchFeed: (op: string) => Promise<BusLive | null>;
};

type Feed = { live: BusLive | null; at: number; asking: boolean };

export class MapBuses {
    private plans = new Map<string, Prepared>();
    private asking = new Set<string>();
    private failed = new Map<string, number>();
    private feeds = new Map<string, Feed>();
    private delays = new Map<string, { plan: Prepared; live: BusLive | null; d: Live }>();
    /** the towns shown at the last update */
    shown: string[] = [];

    /** `sources`: where the timetables are (busSources, onMap.ts) */
    constructor(private towns: BusSource[], private deps: MapBusDeps) {}

    /** The map shows `view` (world bounds) at `now` (ms): fetch what it needs for the towns on it. */
    update(view: Bounds, now: number) {
        this.shown = this.towns.filter((t) => t.maxX > view.minX - MARGIN && t.minX < view.maxX + MARGIN && t.maxZ > view.minZ - MARGIN && t.minZ < view.maxZ + MARGIN).map((t) => t.key);
        for (const key of this.shown) {
            if (this.plans.has(key) || this.asking.has(key)) continue;
            const have = this.deps.have(key);
            if (have) { this.plans.set(key, have); continue; }
            if (now < (this.failed.get(key) ?? -Infinity) + RETRY_MS) continue;
            this.asking.add(key);
            this.towns.find((t) => t.key === key)!.load().then((tt) => { this.plans.set(key, this.deps.prepare(tt)); }, () => { this.failed.set(key, now); })
                .finally(() => this.asking.delete(key));
        }
        // the live feeds of the operators shown that the world doesn't follow now
        const world = this.deps.worldFeed().op;
        for (const op of new Set(this.shown.filter((k) => this.plans.has(k)).map((k) => opOf(this.plans.get(k))))) {
            if (op === world) continue;
            const f = this.feeds.get(op) ?? { live: null, at: -Infinity, asking: false };
            this.feeds.set(op, f);
            if (f.asking || now < f.at + POLL_MS) continue;
            f.asking = true; f.at = now;
            this.deps.fetchFeed(op).then((l) => { f.live = l; }, () => { f.live = null; }).finally(() => { f.asking = false; });
        }
    }

    /** The buses on the road at t in the towns shown: each bus once, from the timetable that has most of its way (a
     *  line's trip is in each town's, cut or laid over, and in the line's own: line.ts). */
    marks(t: number): BusMark[] {
        const best = new Map<string, BusMark>();
        // a line folded from two operators' feeds: the other operator's id of a bus is the line's (`also`)
        const same = new Map<string, string>();
        for (const key of this.shown) for (const tr of this.plans.get(key)?.tt.trips ?? []) for (const a of tr.also ?? []) if (a !== tr.id) same.set(a, tr.id);
        for (const key of this.shown) {
            const plan = this.plans.get(key);
            if (!plan) continue;
            for (const m of busMarks(plan, t, this.delaysOf(key, plan), key)) {
                const bar = m.bus.indexOf('|'), id = m.bus.slice(0, bar);
                if (same.has(id)) m.bus = `${same.get(id)}${m.bus.slice(bar)}`;
                const had = best.get(m.bus);
                if (!had || m.calls > had.calls) best.set(m.bus, m);
            }
        }
        return [...best.values()];
    }

    /** The operators whose feeds the map has asked for itself (for checks). */
    feedsAsked(): string[] {
        return [...this.feeds.keys()];
    }

    private delaysOf(key: string, plan: Prepared): Live {
        const op = opOf(plan), world = this.deps.worldFeed();
        const live = op === world.op ? world.live : this.feeds.get(op)?.live ?? null;
        const had = this.delays.get(key);
        if (had && had.plan === plan && had.live === live) return had.d;
        const d = liveDelays(plan, live, had && had.plan === plan ? had.d : null);
        this.delays.set(key, { plan, live, d });
        return d;
    }
}

/** The operator whose live feed a timetable follows (none: Kronoberg's). */
export const opOf = (p: Prepared | undefined): string => p?.tt.op ?? 'krono';

/** How often the map works the buses out (ms): it glides between, so a frame costs next to nothing. */
export const GLIDE_MS = 220;

/**
 * The buses at any moment, worked out only every `step` ms (`compute` is seenAt's work for every town
 * shown) and glided between: each bus is where it was at the last step, moved on towards where it will
 * be at the next. One that comes at the next step shows from then; one that is gone, no more.
 */
export class BusGlide {
    private a = new Map<string, BusMark>();
    private b = new Map<string, BusMark>();
    private tA = -Infinity;
    constructor(private step = GLIDE_MS) {}

    at(t: number, compute: (t: number) => BusMark[]): BusMark[] {
        const step = this.step;
        if (t < this.tA || t >= this.tA + 2 * step) {
            this.tA = t;
            this.a = byKey(compute(t));
            this.b = byKey(compute(t + step));
        } else if (t >= this.tA + step) {
            this.tA += step;
            this.a = this.b;
            this.b = byKey(compute(this.tA + step));
        }
        const f = (t - this.tA) / step, out: BusMark[] = [];
        for (const [k, a] of this.a) {
            const b = this.b.get(k);
            if (!b) { out.push(a); continue; }
            const dx = a.dx + (b.dx - a.dx) * f, dz = a.dz + (b.dz - a.dz) * f, l = Math.hypot(dx, dz) || 1;
            out.push({ ...a, x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, dx: dx / l, dz: dz / l, standing: f < 0.5 ? a.standing : b.standing, next: f < 0.5 ? a.next : b.next, delay: b.delay, live: b.live });
        }
        return out;
    }

    /** Starts again (the towns shown changed, or the map opened anew). */
    reset() { this.tA = -Infinity; }
}

const byKey = (l: BusMark[]) => new Map(l.map((m) => [`${m.town}|${m.key}`, m]));
