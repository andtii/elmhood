// The portal's sound (a player's wish: one walks past it among the trees): a deep, slow pulse for who has walked in towards
// it, from the ring on, before its light is much to see. Louder and quicker the nearer, and from the side it is on, so one can go by it. Made on
// the spot, out in the open with the rest of the town's sounds.
import { panOf } from '../ambience/mix.ts';
import { synth } from '../ambience/synth.ts';
import { RING, WOOD } from './place.ts';

/** One pulse's notes: Hz, how long (s), how much of it. The lowest is felt in headphones; a tablet's speakers only have the upper two. */
const NOTES = [[55, 1.1, 1], [110, 1.0, 0.7], [165, 0.8, 0.3]] as const;
const LOUDEST = 0.3;

/** How near `d` metres is: 0 at the ring and outside it, 1 in the portal. */
const near = (d: number) => Math.max(0, 1 - d / RING);
export const loud = (d: number) => LOUDEST * near(d) ** 1.4;
/** From one pulse to the next (s). */
export const between = (d: number) => 2.4 - 1.3 * near(d);

export class Hum {
    private next = 0;
    private last = -9;
    /** How far up in its pulse it is at `now`, 0..1: the light round the portal goes with it (halo.ts). */
    pulse(now: number): number {
        const s = now - this.last;
        return s < 0 ? 0 : s < 0.28 ? s / 0.28 : Math.max(0, 1 - (s - 0.28) / 0.9);
    }
    /** Every frame, `now` by the device's own clock (s): the frames' time is held back on a slow one, and the pulse with it. `here`: they have walked here; who has just jumped there hears no more than they see. */
    tick(now: number, x: number, z: number, yaw: number, here: boolean): void {
        const dx = WOOD.x - x, dz = WOOD.z - z, d = Math.hypot(dx, dz), gain = loud(d);
        if (!here || gain < 0.001) { this.next = 0; return; }
        if (now < this.next) return;
        this.last = now;
        this.next = now + between(d);
        // (close to, it is all round one)
        const { tone } = synth({ tone: 0.28, hiss: 0.1 }, true, panOf(dx, dz, -Math.sin(yaw), -Math.cos(yaw)) * Math.min(1, d / 6));
        for (const [hz, len, part] of NOTES) tone(hz, len, gain * part, 'sine', 0, 0.94);
    }
}
