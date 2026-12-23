// The feet of somebody who cycles, on their pedals: a player's (model.ts) and the townsfolk's (townsfolk/company.ts).
import { Vector3, type Bone, type BufferGeometry } from 'three';
import { pedals } from '../world/cycle.ts';
import { FB } from '../kuller/figure.ts';
import { legTo, type Limbs } from '../kuller/limbs.ts';

/** Where the cranks turn (y, z), and how long they are (m). */
export const CRANK_Y = 0.3, CRANK_Z = 0.05, CRANK = 0.15;
/** How high the rider's figure sits over the ground, and how far back (m). */
export const SADDLE = 0.4, BACK = 0.16;
/** How far to the side the feet are on the pedals, and half a pedal's height (m). */
const SIDE = 0.115, TREAD = 0.012;
const SIDES = [[1, FB.legR], [-1, FB.legL]] as const;
const foot = new Vector3();

let cranks: BufferGeometry | null = null;
/** The cranks with their pedals, one shape for all: turned by −turn round their middle. Never dispose it. */
export const crankGeo = () => cranks ??= pedals(CRANK);

/** The cranks turned so far (radians); `rest` 1: standing still, the left foot on the ground beside. `limbs` draws the thighs; `size`: the bicycle's (a child's is smaller). */
export function onPedals(bones: Bone[], limbs: Limbs, turn: number, rest: number, size = 1) {
    const body = bones[FB.body]!;
    for (const [e, bone] of SIDES) {
        const down = e < 0 ? rest : 0;
        foot.set(e * SIDE, CRANK_Y + e * CRANK * Math.cos(turn) + TREAD, CRANK_Z - e * CRANK * Math.sin(turn));
        foot.x += (-0.3 - foot.x) * down; foot.y += (0.02 - foot.y) * down; foot.z += (0.02 - foot.z) * down;
        foot.y -= SADDLE; foot.z -= BACK;
        legTo(bones[bone]!, body.position.y, body.position.z, foot.multiplyScalar(size), limbs.k);
    }
    limbs.update();
}
