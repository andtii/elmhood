// Whose buses the client shows: Älmhult's (town/buses.json, key '') or, near a town of the region
// with buses of its own (town/areas/<key>/buses.json), that town's. A town's timetable is fetched only
// near it, by the one rule for every kind of town data (nearTown, world/stream/towns.ts), so a player
// in Älmhult never downloads another town's; the town ridden in is kept until the ride ends. Pure but
// for the loaders it is given (store.ts gives it the real ones).
import type { BusTimetable } from '@elmhood/protocol';
import { areaKey, boxDistance, nearTown, NEARER, type TownBox } from '../world/stream/towns.ts';

/** A town's timetable that didn't come is asked for again after this long. */
export const RETRY_MS = 30000;

export type TimetableLoader = () => Promise<{ default: unknown }>;

/** Files on their way at the same time: `done` once, when the last of them has come or failed and something came. */
export class Together {
    private out = 0;
    private came = false;
    constructor(private done: () => void) {}
    /** `file` is on its way (what it does when it comes or fails is done by then). */
    add(file: Promise<unknown>): void {
        this.out++;
        const end = () => { if (--this.out === 0 && this.came) { this.came = false; this.done(); } };
        file.then(() => { this.came = true; end(); }, end);
    }
}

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
        /** the lines between the towns (line.ts LINE_TOWNS): each one's towns ('' Älmhult) */
        private lines: string[][] = [],
    ) {}

    /** Out there (no town within REACH), inside the box round a line's towns: the nearest of its towns with buses, so a
     *  player at a stop between the towns sees that line's buses (the current one while none is NEARER nearer). */
    private outThere(x: number, z: number): string | null {
        const box = (k: string) => this.towns.find((t) => (k === '' ? t.name === 'Älmhult' : areaKey(t.name) === k));
        let best: string | null = null, bestD = Infinity, curD = Infinity;
        for (const keys of this.lines) {
            const boxes = keys.map(box);
            if (boxes.some((b) => !b)) continue;
            const minX = Math.min(...boxes.map((b) => b!.minX)), maxX = Math.max(...boxes.map((b) => b!.maxX));
            const minZ = Math.min(...boxes.map((b) => b!.minZ)), maxZ = Math.max(...boxes.map((b) => b!.maxZ));
            if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
            keys.forEach((k, i) => {
                if (k !== '' && !this.fileOf(k)) return;
                const d = boxDistance(boxes[i]!, x, z);
                if (k === this.area) curD = Math.min(curD, d);
                if (d < bestD) { best = k; bestD = d; }
            });
        }
        return best !== null && curD < Infinity && !(bestD + NEARER < curD) ? this.area : best;
    }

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
        let key = nearTown(this.towns, (k) => this.fileOf(k) !== undefined, x, z, this.area);
        if (key === '') key = this.outThere(x, z) ?? '';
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
