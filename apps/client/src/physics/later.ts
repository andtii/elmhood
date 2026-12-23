// What is solid of the land (a tile's colliders, a light cell's, a tile's loose props), made only when
// somebody can touch it. On a train or a bus nobody can: the rider stands on the vehicle's floor,
// and at speed the land beside the line comes and goes without anybody setting foot on it. So
// while the local player rides, a collider asked for is put in a queue instead (`make`), and made:
//
//   - while riding slower than SLOW (a stop coming, standing at one): those within REACH of the
//     vehicle, nearest first, one a step over the frames (slots.ts);
//   - once off: all of them, nearest first, the same way;
//   - at once, the ground under a point where somebody is put down (`ensure`: getting off, thrown
//     off, a jump, a reload, a flight's landing; PlayerBody.place asks);
//   - at any speed, while the camera is outside the vehicle (rideview/), what is within VIEW of it:
//     the camera keeps out of houses and from under decks by their colliders;
//   - first, at any speed, a tile's ground that its hand-made content is to be built on (`ground`:
//     topAt asks the physics), one a step like the rest, so a town of them never comes in a burst.
//
// Other players, cars, animals and the vehicles themselves keep their own colliders as before:
// only the land waits. Not riding, `make` runs at once, as it always did.
import { stepThrough } from '../world/slots.ts';

/** A world box in x and z. */
export type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
type Job = { key: string; box: Box; ground: boolean; run: () => void; first?: boolean };

/** Slower than this (m/s) the vehicle may be about to stop: what is within REACH is made. */
export const SLOW = 6;
/** How far from the rider (m, to the edge of a job's box) the land is made while slow. */
export const REACH = 150;
/** The speed is the way gone over this long (ms of real time). */
const SPEED_WINDOW = 250;
/** How far from the vehicle (m) the land is made at any speed while the camera is outside it (rideview/orbit.ts: at most 70 m out). */
export const VIEW = 80;
/** Ground within this of a point put down on (m) is made at once. */
export const UNDER = 4;

const distance = (b: Box, x: number, z: number) => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));

export class SolidLater {
    private jobs: Job[] = [];
    /** the local player: riding, where, and how fast the vehicle goes (m/s, smoothed) */
    readonly rider = { on: false, x: 0, z: 0, speed: 0, view: false };
    private pumping = false;
    /** who waits for a key's ground (`ground`) */
    private waiting = new Map<string, (() => void)[]>();
    /** made later, in all (for the probe) */
    made = 0;
    /** where the rider was at the start of the speed's window (real time, ms) */
    private from = { t: 0, x: 0, z: 0 };
    /** `pump`: runs the queue over the frames (tests run it by hand); `now`: real time (ms) */
    constructor(private readonly pump: (next: () => boolean) => void = slotPump, private readonly now: () => number = () => performance.now()) {}

    /** Makes it now, or (riding) when it is due: `run` makes the collider(s) of `key` in `box`; `ground`: it is ground one stands on. */
    make(key: string, box: Box, run: () => void, ground = false): void {
        if (!this.rider.on) { run(); return; }
        this.jobs.push({ key, box, ground, run });
    }

    /** Forgets what `key` still waits for (its tile or cell has gone). */
    cancel(key: string): void {
        if (this.jobs.length) this.jobs = this.jobs.filter((j) => j.key !== key);
        this.settle(key);
    }

    /** How many colliders of `key` (all of them: '') wait. */
    pending(key = ''): number {
        let n = 0;
        for (const j of this.jobs) if (!key || j.key === key) n++;
        return n;
    }

    /** Does anything (`ground`: any ground) wait at (x, z)? (A tile's loose props wait for its colliders: props/Props.tsx; what is
     *  put down on the ground waits for that: places/Routine.tsx.) */
    waitsAt(x: number, z: number, ground = false): boolean {
        for (const j of this.jobs) if ((!ground || j.ground) && distance(j.box, x, z) === 0) return true;
        return false;
    }

    /** The next one to make now: none while riding fast (but within VIEW with the camera outside); the nearest within REACH while slow; the nearest of all once off. */
    next(): Job | null {
        const r = this.rider;
        if (!this.jobs.length) return null;
        for (const j of this.jobs) if (j.first) return j;
        const fast = r.on && r.speed >= SLOW;
        if (fast && !r.view) return null;
        let best: Job | null = null, bd = fast ? VIEW : r.on ? REACH : Infinity;
        for (const j of this.jobs) {
            const d = distance(j.box, r.x, r.z);
            if (d <= bd && (!best || d < bd)) { best = j; bd = d; }
        }
        return best;
    }

    /** Makes the next one due (false when there is none). */
    step(): boolean {
        const j = this.next();
        if (!j) return false;
        this.jobs.splice(this.jobs.indexOf(j), 1);
        this.run(j);
        if (j.first) this.settle(j.key);
        return true;
    }

    /** The ground under (x, z) (within UNDER), now: somebody is put down there. */
    ensure(x: number, z: number): void {
        if (!this.jobs.length) return;
        this.runWhere((j) => j.ground && distance(j.box, x, z) <= UNDER);
    }

    /** Resolves once all the ground of `key` is made: first in the queue, one a step (a tile's hand-made content is built on it). */
    ground(key: string): Promise<void> {
        let any = false;
        for (const j of this.jobs) if (j.key === key && j.ground) { j.first = true; any = true; }
        if (!any) return Promise.resolve();
        return new Promise((done) => {
            this.waiting.set(key, [...(this.waiting.get(key) ?? []), done]);
            this.kick();
        });
    }

    /** Lets those waiting for `key`'s ground go on, once none of it waits (or it is gone). */
    private settle(key: string) {
        const w = this.waiting.get(key);
        if (!w || this.jobs.some((j) => j.key === key && j.first)) return;
        this.waiting.delete(key);
        for (const done of w) done();
    }

    /** Makes one. One that can't be made costs only itself: thrown out of here it would stop the queue for good, and all land after it stay soft. */
    private run(j: Job) {
        this.made++;
        try { j.run(); } catch (e) { console.error(`solid ${j.key}:`, e); }
    }

    private runWhere(pick: (j: Job) => boolean) {
        const now = this.jobs.filter(pick);
        if (!now.length) return;
        this.jobs = this.jobs.filter((j) => !now.includes(j));
        for (const j of now) this.run(j);
        for (const j of now) if (j.first) this.settle(j.key);
    }

    /** Each tick, from the player (player/Player.tsx): riding or not, where (the vehicle's speed is measured from it), and whether the camera is outside the vehicle. Off the vehicle, the ground under the player is made at once. */
    ride(on: boolean, x: number, z: number, view = false): void {
        const r = this.rider, t = this.now(), f = this.from;
        r.view = view;
        // by real time, over a quarter of a second: the vehicle goes by the clock, and a slow device's
        // frames (fewer ticks than the time they took) must not make it look faster
        if (!on || !r.on) { r.speed = 0; f.t = t; f.x = x; f.z = z; }
        else if (t - f.t >= SPEED_WINDOW) { r.speed = Math.hypot(x - f.x, z - f.z) / ((t - f.t) / 1000); f.t = t; f.x = x; f.z = z; }
        r.on = on; r.x = x; r.z = z;
        if (!this.jobs.length) return;
        if (!on) this.ensure(x, z);
        this.kick();
    }

    /** Starts making what is due over the frames, unless that runs already. */
    private kick() {
        if (this.pumping || !this.next()) return;
        this.pumping = true;
        this.pump(() => { const more = this.step(); if (!more) this.pumping = false; return more; });
    }
}

/** Runs `next` a step at a time in the frames' slots until it says there is no more. */
function slotPump(next: () => boolean) {
    let done = false;
    void stepThrough({ next: () => { done = !next(); return { done, value: undefined }; } } as Iterator<unknown, unknown, undefined>, () => done);
}

/** The game's one queue. */
export const solidLater = new SolidLater();
