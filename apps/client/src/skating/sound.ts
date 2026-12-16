// The player's skates on the ice: the scrape of each push, and while gliding a faint hiss; a
// hard scrape when stopping. Synthesized (filtered noise), on the soundscape's bus
// (ambience/bus.ts), so the menu's "Omgivning" volume and the ducking hold. Only the player's own.
import { burst } from '../ambience/synth.ts';
import { me } from '../state.ts';

let pushIn = 0, hiss = 0;

/** Called every frame (skating/Rinks.tsx): the pushes and the glide for what the player does now. */
export function skateSounds(dt: number) {
    const v = Math.hypot(me.velocity.x, me.velocity.z), on = me.anim === 'skate';
    if (on && v > 0.8) {
        pushIn -= dt;
        if (pushIn <= 0) {
            // a push about every stride: quicker the faster, never a rattle
            pushIn = Math.max(0.55, 3.2 / v);
            burst(5200 + 200 * v, 0.9, 0.35, 0.012 + 0.003 * v, 0.15);
        }
    } else pushIn = 0;
    // slowing hard on the ice: the blades turned across, one long scrape
    const was = hiss;
    hiss = on ? v : 0;
    if (on && dt > 0 && (was - v) / dt > 9 && was > 3) { burst(3800, 0.7, 0.6, 0.05, 0.05); hiss = 0; }
}
