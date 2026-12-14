// What is solid of the land (a tile's colliders, a light cell's, a tile's loose props), made only when
// somebody can touch it. On a train or a bus nobody can: the rider stands on the vehicle's floor,
// and at speed the land beside the line comes and goes without anybody setting foot on it. So
// while the local player rides, a collider asked for is put in a queue instead (`make`), and made:
//
//   - while riding slower than SLOW (a stop coming, standing at one): those within REACH of the
//     vehicle, nearest first, one a step over the frames (slots.ts);
//   - once off: all of them, nearest first, the same way;
//   - at once, the ground under a point where somebody is put down (`ensure`: getting off, thrown
//     off, a jump, a reload, a flight's landing; PlayerBody.place asks), and before a tile's
//     hand-made content is built on its ground (`ensureKey`: topAt asks the physics).
//
// Other players, cars, animals and the vehicles themselves keep their own colliders as before:
// only the land waits. Not riding, `make` runs at once, as it always did.
import { stepThrough } from '../world/slots.ts';

/** A world box in x and z. */
export type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
type Job = { key: string; box: Box; ground: boolean; run: () => void };

/** Slower than this (m/s) the vehicle may be about to stop: what is within REACH is made. */
export const SLOW = 6;
/** How far from the rider (m, to the edge of a job's box) the land is made while slow. */
export const REACH = 150;
/** Ground within this of a point put down on (m) is made at once. */
export const UNDER = 4;

const distance = (b: Box, x: number, z: number) => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));

export class SolidLater {
    private jobs: Job[] = [];
    /** the local player: riding, where, and how fast the vehicle goes (m/s, smoothed) */
    readonly rider = { on: false, x: 0, z: 0, speed: 0 };
    private pumping = false;
    /** made later, in all (for the probe) */
    made = 0;
    /** `run` (the step that runs the queue over the frames); tests run it by hand */
    constructor(private readonly pump: (next: () => boolean) => void = slotPump) {}

    /** Makes it now, or (riding) when it is due: `run` makes the collider(s) of `key` in `box`; `ground`: it is ground one stands on. */
    make(key: string, box: Box, run: () => void, ground = false): void {
        if (!this.rider.on) { run(); return; }
        this.jobs.push({ key, box, ground, run });
    }

    /** Forgets what `key` still waits for (its tile or cell has gone). */
    cancel(key: string): void {
        if (this.jobs.length) this.jobs = this.jobs.filter((j) => j.key !== key);
    }

    /** How many colliders of `key` (all of them: '') wait. */
    pending(key = ''): number {
        let n = 0;
        for (const j of this.jobs) if (!key || j.key === key) n++;
        return n;
    }

    /** Does anything wait at (x, z)? (A tile's loose props wait for its colliders: props/Props.tsx.) */
    waitsAt(x: number, z: number): boolean {
        for (const j of this.jobs) if (distance(j.box, x, z) === 0) return true;
        return false;
    }

    /** The next one to make now: none while riding fast; the nearest within REACH while slow; the nearest of all once off. */
    next(): Job | null {
        const r = this.rider;
        if (!this.jobs.length || (r.on && r.speed >= SLOW)) return null;
        let best: Job | null = null, bd = r.on ? REACH : Infinity;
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
        this.made++;
        j.run();
        return true;
    }

    /** The ground under (x, z) (within UNDER), now: somebody is put down there. */
    ensure(x: number, z: number): void {
        if (!this.jobs.length) return;
        this.runWhere((j) => j.ground && distance(j.box, x, z) <= UNDER);
    }

    /** All the ground of `key`, now (a tile's hand-made content is built on it). */
    ensureKey(key: string): void {
        if (!this.jobs.length) return;
        this.runWhere((j) => j.ground && j.key === key);
    }

    private runWhere(pick: (j: Job) => boolean) {
        const now = this.jobs.filter(pick);
        if (!now.length) return;
        this.jobs = this.jobs.filter((j) => !now.includes(j));
        for (const j of now) { this.made++; j.run(); }
    }

    /** Each tick, from the player (player/Player.tsx): riding or not, where. Off the vehicle, the ground under the player is made at once. */
    ride(on: boolean, x: number, z: number, dt: number): void {
        const r = this.rider;
        if (on && r.on && dt > 0) r.speed += (Math.hypot(x - r.x, z - r.z) / dt - r.speed) * Math.min(1, dt * 4);
        else r.speed = 0;
        r.on = on; r.x = x; r.z = z;
        if (!this.jobs.length) return;
        if (!on) this.ensure(x, z);
        if (!this.pumping && this.next()) {
            this.pumping = true;
            this.pump(() => { const more = this.step(); if (!more) this.pumping = false; return more; });
        }
    }
}

/** Runs `next` a step at a time in the frames' slots until it says there is no more. */
function slotPump(next: () => boolean) {
    let done = false;
    void stepThrough({ next: () => { done = !next(); return { done, value: undefined }; } } as Iterator<unknown, unknown, undefined>, () => done);
}

/** The game's one queue. */
export const solidLater = new SolidLater();
