// What vehicles leave in the air behind them, all in one draw of puffs (world/puffs.ts): what comes out of the cars' exhausts on a cold
// day, the water their wheels throw up from a wet road, and the snow that whirls behind them on a white one. Nothing when it is warm and dry.
// All from the time, the speed and a number of the vehicle's own: nothing is kept, and everybody sees the same.
import type { Matrix4 } from 'three';
import { pastLens } from '../world/breath.ts';
import { Puffs } from '../world/puffs.ts';

/** Seen when the air is colder than this (°C), within this distance (m). */
export const COLD = 4, SEEN = 45;
/** A car's puffs, how long one lasts (ms), and how wide it is (m). */
const PUFFS = 6, LASTS = 1500, WIDE = 0.55;

/** Behind a vehicle: so many puffs, from its rear wheels in turn, each there so long (ms). They lie close enough to run together. */
const SPRAY = 18, SPRAY_LASTS = 750, SNOW_LASTS = 1100;
/** From this speed (m/s) something comes off the road, and from that all that can. */
const FROM = 5, ALL = 16;

/** How much a vehicle at `v` m/s throws up of a road so wet and so white (0..1 each): water where it is wet and bare, snow where the snow lies on it too. */
export function thrownUp(v: number, wet: number, snow: number): { water: number; snow: number } {
    const k = Math.min(1, Math.max(0, (v - FROM) / (ALL - FROM))), white = Math.min(1, Math.max(0, (snow - 0.3) / 0.35));
    return { water: k * Math.min(1, Math.max(0, wet - 0.25) / 0.5) * (1 - white), snow: k * white };
}

export class Exhaust extends Puffs {
    constructor() { super('exhaust', 40 * PUFFS + 24 * SPRAY); }
    /** What the rear wheels throw up of a vehicle at `m` (−z ahead), its rear axle at `axle` and its wheels `side` out from its middle: `much` water or `snow` (thrownUp), `size` times a car's; the eye at `eye`. */
    wheels(m: Matrix4, axle: number, side: number, v: number, t: number, id: number, much: { water: number; snow: number }, size: number, eye: { x: number; y: number; z: number }) {
        const snowy = much.snow > much.water, dense = snowy ? much.snow * 2 : much.water * 0.7, lasts = snowy ? SNOW_LASTS : SPRAY_LASTS;
        if (dense < 0.02 || this.n + SPRAY > this.most) return;
        const e = m.elements;
        for (let i = 0; i < SPRAY; i++) {
            // each where the wheel was when it left it, carried along a little
            const turn = t / lasts + id * 0.37 + i / SPRAY, age = turn - Math.floor(turn), k = Math.floor(turn) * 5 + i * 3 + id % 97, s = i % 2 ? 1 : -1;
            const back = axle + 0.25 * size + age * (lasts / 1000) * v * (0.62 + 0.05 * Math.sin(k * 3.1)), out = s * side * (1 - 0.5 * age) + Math.sin(k * 2.4) * (0.05 + 0.5 * age) * size;
            const up = (0.16 + (snowy ? 1 : 0.5) * Math.sqrt(age) * (0.7 + 0.3 * Math.sin(k * 1.7))) * size;
            const x = e[0]! * out + e[4]! * up + e[8]! * back + e[12]!, y = e[1]! * out + e[5]! * up + e[9]! * back + e[13]!, z = e[2]! * out + e[6]! * up + e[10]! * back + e[14]!;
            const thin = dense * Math.min(1, age * 7) * (1 - age) * pastLens(Math.hypot(x - eye.x, y - eye.y, z - eye.z));
            if (thin > 0.01) this.put(x, y, z, (0.9 + (snowy ? 2.6 : 2) * Math.sqrt(age)) * size, thin);
        }
    }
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

/** The town's: the cars and the buses add to it, Thrown.tsx draws it. */
export const thrown = new Exhaust();
