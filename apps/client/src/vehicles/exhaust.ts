// What comes out of cars' exhausts on a cold day: puffs that rise, spread and thin out behind them
// (world/puffs.ts); nothing when it is warm.
import { Puffs } from '../world/puffs.ts';

/** Seen when the air is colder than this (°C), within this distance (m). */
export const COLD = 4, SEEN = 45;
/** A car's puffs, how long one lasts (ms), and how wide it is (m). */
const PUFFS = 6, LASTS = 1500, WIDE = 0.55;

export class Exhaust extends Puffs {
    constructor() { super('exhaust', 40 * PUFFS); }
    /** A car whose exhaust is at (x, y, z), heading `yaw` at `v` m/s, at time `t` (ms): the faster, the sooner its puffs are gone. */
    add(x: number, y: number, z: number, yaw: number, v: number, t: number, id: number) {
        if (this.n + PUFFS > this.most) return;
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw), thin = 0.75 / (1 + v * 0.15);
        for (let i = 0; i < PUFFS; i++) {
            const turn = t / LASTS + id * 0.37 + i / PUFFS, age = turn - Math.floor(turn), k = Math.floor(turn) * 7 + i + id;
            // left behind, and the sooner gone the faster the car: a wisp, not a row of balls
            const back = age * (0.6 + (LASTS / 1000) * v / (1 + v * 0.4)), side = Math.sin(k * 2.4) * 0.22 * age;
            this.put(x - fx * back - fz * side, y + age * (0.25 + 0.25 * Math.abs(Math.sin(k))), z - fz * back + fx * side, WIDE, thin * Math.min(1, age * 8) * (1 - age));
        }
    }
}
