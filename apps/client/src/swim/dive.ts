// Depths are measured down from still water to the figure's feet.
import { DIVE_AT, FLOAT } from './rules.ts';

export const AIR = 28;
const CRUISE = 2.45, CLEAR = 0.15, RATE = 1.65;

/** A tap submerges or returns. Holding the first press takes one deeper. While
 * swimming, look up/down outside a dead band to change depth. */
export class Dive {
    air = AIR;
    down = false;
    depth = FLOAT;

    reset() { this.air = AIR; this.down = false; this.depth = FLOAT; }

    step(depth: number, feet: number, press: boolean, held: boolean, pitch: number, speed: number, home: boolean, dt: number) {
        if (home || depth <= DIVE_AT) this.down = false;
        else if (press) {
            if (this.down) this.down = false;
            else if (feet < 1.55 && this.air >= 1) { this.down = true; this.depth = CRUISE; }
        }
        if (this.down || feet > 1.6) this.air = Math.max(0, this.air - dt);
        else this.air = Math.min(AIR, this.air + dt * 7);
        if (!this.air) this.down = false;
        if (!this.down) return this.depth = FLOAT;
        const tilt = Math.sign(pitch) * Math.max(0, Math.abs(pitch) - 0.2);
        this.depth += (held ? RATE : -tilt * Math.min(speed, RATE)) * dt;
        if (this.depth < 1.65 && tilt > 0) { this.down = false; return this.depth = FLOAT; }
        return this.depth = Math.min(depth - CLEAR, this.depth);
    }
}

/** What the camera, light and ambient sound share. Set by Player, read in the next frame. */
export const immersion = { depth: 0, pool: false };
