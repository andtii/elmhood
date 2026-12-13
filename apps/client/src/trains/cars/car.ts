// What a car's model says of itself besides its geometry.
import type { BufferGeometry } from 'three';
import type { Door } from './shapes.ts';

export type CarModel = {
    /** near and far (build.ts) */
    geo: BufferGeometry;
    /** over the couplers (m) */
    len: number;
    /** x of the pivots the car hangs on: the bogie in front and the one behind (for an articulated car, under its joints) */
    front: number; rear: number;
    /** has a cab looking along +x */
    cab: boolean;
    /** its doorways, the same on both sides */
    doors: Door[];
    /** half its width at the doors */
    width: number;
    /** what is solid of it */
    box: { x0: number; x1: number; y0: number; y1: number };
};
