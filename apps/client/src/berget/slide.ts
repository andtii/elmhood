// The avalanche: through the arch at the top of Lavinsidan the snow above breaks loose, and one rides for the
// arch below. It comes slowly at first, so a fall or two may be had, and faster the further ahead one is: it is
// always there behind one. Pure
// and in fixed steps; a slide is a few numbers.
import { over, type Gate } from './race.ts';
import { offRun, RUNS, slideX } from './terrain.ts';

const RUN = RUNS.find((r) => r.x === slideX)!;
const gate = (z: number): Gate => ({ x: slideX(z), z, yaw: Math.atan2(slideX(z + 6) - slideX(z - 6), 12), w: 17 });
export const SLIDE_FROM = gate(712), SLIDE_TO = gate(1290);
/** It starts so far above the arch (m), gathers speed (m/s²) to `slow` (m/s) and then little by little to `fast`;
 *  half as wide as this, and one is out of its way so far beside the run. */
export const SLIDE = { above: 62, gather: 2.6, slow: 10.5, fast: 14, over: 42, /** m/s more for each m one is further ahead than `near`, at most `most` */ more: 0.2, near: 30, most: 15, half: 34, aside: 75 };

/** `z`: how far down its front has come; `v`: how fast; `on`: after somebody, or running out. */
export type Slide = { z: number; v: number; t: number; on: boolean };
export type SlideEvent = { type: 'start' } | { type: 'caught' } | { type: 'aside' } | { type: 'finish'; lead: number };
/** How far behind one its front is (m along the run). */
export const lead = (s: Slide, z: number) => (z - s.z) * 1.1;

export function runSlide(s: Slide | null, x0: number, z0: number, x1: number, z1: number, dt: number, out: SlideEvent[]): Slide | null {
    if (!s?.on && over(SLIDE_FROM, x0, z0, x1, z1) > 0) { out.push({ type: 'start' }); return { z: SLIDE_FROM.z - SLIDE.above, v: 3, t: 0, on: true }; }
    if (!s) return null;
    s.t += dt;
    const top = SLIDE.slow + (SLIDE.fast - SLIDE.slow) * Math.min(1, s.t / SLIDE.over) + Math.min(SLIDE.most, SLIDE.more * Math.max(0, lead(s, z1) - SLIDE.near));
    s.v = s.on ? Math.min(top, s.v + SLIDE.gather * dt) : Math.max(0, s.v - 5 * dt);
    const lean = (slideX(s.z + 3) - slideX(s.z - 3)) / 6; s.z += (s.v * dt) / Math.sqrt(1.17 + lean * lean);
    if (!s.on) return s.v > 0 ? s : null;
    if (over(SLIDE_TO, x0, z0, x1, z1) || z1 > SLIDE_TO.z + 30) { out.push({ type: 'finish', lead: Math.max(0, lead(s, z1)) }); s.on = false; }
    else if (offRun(RUN, x1, z1) > (s.z > z1 ? SLIDE.half + 6 : SLIDE.aside) || z1 < SLIDE_FROM.z - 45) { out.push({ type: 'aside' }); s.on = false; }
    else if (s.z > z1) { out.push({ type: 'caught' }); s.on = false; }
    return s;
}
