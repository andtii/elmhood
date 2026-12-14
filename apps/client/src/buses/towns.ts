// Whose buses the client shows: Älmhult's (town/buses.json, key '') or, near a town of the region
// with buses of its own (town/areas/<key>/buses.json), that town's. A town's timetable is fetched only
// near it, by the one rule for every kind of town data (nearTown, world/stream/towns.ts), so a player
// in Älmhult never downloads another town's; the town ridden in is kept until the ride ends. Pure but
// for the loaders it is given (store.ts gives it the real ones).
import type { BusTimetable } from '@elmhood/protocol';
import { nearTown, type TownBox } from '../world/stream/towns.ts';

/** A town's timetable that didn't come is asked for again after this long. */
export const RETRY_MS = 30000;

export type TimetableLoader = () => Promise<{ default: unknown }>;

export class BusTowns<P> {
    /** the timetables there are, by town key ('': Älmhult's): null while on their way */
    readonly plans = new Map<string, P | null>();
    /** whose buses are shown */
    area = '';
    /** a failed fetch is asked for again no sooner than this (ms on `now`) */
    private retry = new Map<string, number>();
    /** each timetable as it came, and what is laid over it (relay) */
    private raw = new Map<string, BusTimetable>();
    private over: (key: string, tt: BusTimetable) => BusTimetable = (_k, tt) => tt;

    constructor(
        private towns: TownBox[],
        /** a town's timetable, or undefined when it has none */
        private fileOf: (key: string) => TimetableLoader | undefined,
        private prepare: (tt: BusTimetable) => P,
        /** the shown plan changed, or came */
        private changed: () => void = () => {},
        private now: () => number = () => Date.now(),
    ) {}

    /** Starts fetching the timetable of `key` (Älmhult's at the start). A failed one is asked for again the next time. */
    load(key: string, load: TimetableLoader): Promise<void> {
        this.plans.set(key, null);
        return load().then((m) => {
            if (!this.plans.has(key)) return;           // let go while it came
            this.raw.set(key, m.default as BusTimetable);
            this.plans.set(key, this.prepare(this.over(key, m.default as BusTimetable)));
            if (key === this.area) this.changed();
        }, () => { this.plans.delete(key); this.retry.set(key, this.now() + RETRY_MS); });
    }

    /** What is laid over the towns' timetables changed (the line between the towns came, line.ts): each one there is
     *  is made again with it. */
    relay(over: (key: string, tt: BusTimetable) => BusTimetable) {
        this.over = over;
        for (const [key, tt] of this.raw) if (this.plans.get(key)) this.plans.set(key, this.prepare(over(key, tt)));
        this.changed();
    }

    /** The player is at (x, z); `hold`: they ride a bus, whose town stays until they are off. */
    follow(x: number, z: number, hold = false) {
        if (hold) return;
        const key = nearTown(this.towns, (k) => this.fileOf(k) !== undefined, x, z, this.area);
        const file = key ? this.fileOf(key) : undefined;
        if (file && !this.plans.has(key) && this.now() >= (this.retry.get(key) ?? 0)) void this.load(key, file);
        if (key === this.area) return;
        this.area = key;
        for (const k of [...this.plans.keys()]) if (k !== '' && k !== key) { this.plans.delete(k); this.raw.delete(k); }
        this.changed();
    }

    /** The plan of the buses shown (null: still on its way). */
    plan(): P | null {
        return this.plans.get(this.area) ?? null;
    }
}
