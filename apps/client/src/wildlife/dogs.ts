// The dogs the townsfolk walk (townsfolk/company.ts): what one does as its walker goes on or stands (pure, tested), and drawing them all,
// a draw call for each part, as the dogs that follow a player are (pets/drawn.ts).
import { Color, Matrix4, type Group } from 'three';
import type { Doing } from '../pets/models.ts';
import { Drawn } from '../pets/drawn.ts';
import { newLungs, type Lungs } from '../world/breath.ts';

/** It sits down when they have stood so long (s): before a street or a crossing, for a chat. */
const SITS = 9;
/** How long it has its nose to the ground, and up again, when they stand (s). */
const NOSE = 2.6, UP = 1.3;

export type Dog = Doing & { low: number; t: number; still: number; readonly size: number; readonly tint: Color; readonly lungs: Lungs };
const COATS = ['#8a5a3b', '#e2c9a0', '#3a322e', '#c98b4a', '#d9d4cc'];
/** The dog of resident `seed`. */
export const newDog = (seed: number): Dog => ({
    v: 0, gait: (seed % 10) / 10, sit: 0, glad: -1, no: false, look: 0, low: 0, t: seed % 7, still: 0,
    size: 0.75 + ((seed >> 3) % 5) * 0.12, tint: new Color(COATS[seed % COATS.length]), lungs: newLungs((seed % 13) / 13),
});

/** `dt` s on, its walker going at `speed`. */
export function dogGoes(d: Dog, dt: number, speed: number) {
    d.v += (speed - d.v) * Math.min(1, dt * 6);
    if (d.v < 0.01) d.v = 0;
    d.gait += (d.v * dt) / d.size;
    d.t += dt;
    d.still = speed > 0 ? 0 : d.still + dt;
    const sits = d.still > SITS, nose = !sits && d.still > 0.25 && (d.still - 0.25) % (NOSE + UP) < NOSE;
    const to = (v: number, goal: number, k: number) => v + (goal - v) * Math.min(1, dt * k);
    d.sit = to(d.sit, sits ? 1 : 0, speed > 0 ? 8 : 4);
    d.low = to(d.low, nose ? 1 : 0, speed > 0 ? 8 : 5);
    // the nose goes from side to side over the ground; up, it looks round; on its way, where it goes
    d.look = to(d.look, nose ? 0.45 * Math.sin(d.t * 3.1) : speed > 0 ? 0.12 * Math.sin(d.t * 0.9) : 0.7 * Math.sin(d.t * 0.8), 6);
}

export class Dogs extends Drawn {
    private readonly base = new Matrix4();
    constructor(root: Group, room: number) { super('dog', root, room); }
    /** One standing at (x, z) beside its walker, who is at `m`; `d` m from the player, `dt` s since the last picture. */
    walks(dog: Dog, m: Matrix4, x: number, z: number, d: number, dt: number) {
        const k = dog.size;
        this.push(dog, this.base.makeScale(k, k, k).setPosition(x, 0, z).premultiply(m), dog.t * 0.7, dog.tint, dog.lungs, d, dt);
    }
}
