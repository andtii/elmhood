// A figure on a swing, ours and the others': it hangs where the chains have it and leans with them. Nothing is sent of it: the seat they say
// they sit on names the swing, and where they are says how far out it is. On a seesaw or a spring horse it is where that has it now, by the
// clock (toys.ts); on a slide it leans as the slide does.
import type { Group } from 'three';
import { heightAt } from '../world/terrain.ts';
import { serverNow } from '../net/clock.ts';
import { goingOf } from './toyRide.ts';
import { sitsOn, slideLean, toyOf } from './toys.ts';
import { hung, placeOf } from './places.ts';
import { FEET, along, outOf } from './swing.ts';

/** How far out each swing is now that somebody is on, for the drawing (Swings.tsx), with the way they look; and when it was said (ms). */
export const swung = new Map<string, { a: number; yaw: number; at: number }>();

/** Puts figure `g`, whose feet were put at its place, on the swing `seat` names. False: it names none. */
function onSwing(g: Group, seat: string | undefined, yaw: number, now: number): boolean {
    const p = placeOf(seat);
    if (!p) return false;
    const had = swung.get(p.key), y = heightAt(p.fx, p.fz);
    if (y == null) return false;
    // (looking round doesn't turn them on it)
    const h = hung(p, y, had && now - had.at < 500 ? had.yaw : yaw), a = outOf(h, g.position);
    // (off it in a leap, or not on it yet)
    if (Math.abs(Math.hypot(g.position.x - h.x, g.position.y - h.y, g.position.z - h.z) - FEET) > 0.3) return false;
    const f = along(h, a, FEET);
    g.position.set(f.x, f.y, f.z);
    g.rotation.set(a, h.yaw, 0, 'YXZ');
    swung.set(p.key, { a, yaw: h.yaw, at: now });
    return true;
}

/** Puts figure `g`, doing `anim`, on whatever of a playground's the seat `seat` names. */
export function onToy(g: Group, seat: string | undefined, yaw: number, anim: string) {
    if (!seat || anim !== 'sit' || onSwing(g, seat, yaw, performance.now())) return;
    const on = toyOf(seat);
    if (!on) return;
    const { toy, seat: s } = on, p = g.position;
    let lean = 0;
    if (toy.kind === 'slide') lean = slideLean(toy, p.x, p.z);
    else {
        const y = heightAt(toy.x, toy.z);
        // (not on it yet, or off it)
        if (y == null || Math.hypot(p.x - toy.x, p.z - toy.z) > 2.2) return;
        const q = sitsOn(toy, s, y, goingOf(toy).tilt(serverNow()));
        p.set(q.x, q.y, q.z);
        lean = q.lean;
    }
    g.rotation.set(lean, s.yaw, 0, 'YXZ');
}
