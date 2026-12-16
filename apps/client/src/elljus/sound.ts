// The player out of breath on a lit track: a breath in and a louder one out, faster the harder
// they go and slowing for a while after they stop; on skis the swish of each kick and the poles'
// click. Synthesized (filtered noise), on the soundscape's bus (ambience/bus.ts), so the menu's
// "Omgivning" volume and the ducking hold. Only the player's own breath: quiet, close.
import { burst } from '../ambience/synth.ts';
import { me } from '../state.ts';

let effort = 0, breathIn = 0, inhale = true, strideIn = 0;

/** Called every frame (elljus/Elljus.tsx): the breaths and strides for what the player does now. */
export function trackSounds(dt: number) {
    const a = me.anim, on = a === 'jog' || a === 'ski';
    const v = Math.hypot(me.velocity.x, me.velocity.z);
    // how hard: up while going, down slowly after
    const want = on ? Math.min(1, 0.35 + v / 7) : 0;
    effort += (want - effort) * Math.min(1, dt * (want > effort ? 0.35 : 0.12));
    if (effort > 0.08) {
        breathIn -= dt;
        if (breathIn <= 0) {
            // about 40 breaths a minute easy, 70 hard; out is the louder, lower one
            const every = 1.5 - 0.65 * effort;
            breathIn = every / 2 * (inhale ? 0.85 : 1.15);
            if (inhale) burst(1500 + 300 * effort, 1.4, every * 0.4, 0.035 * effort, 0.6);
            else burst(950 + 250 * effort, 1.1, every * 0.5, 0.06 * effort, 0.2);
            inhale = !inhale;
        }
    } else { breathIn = 0; inhale = true; }
    // on skis: a swish and a pole's click for every kick
    if (a === 'ski' && v > 1) {
        strideIn -= dt;
        if (strideIn <= 0) {
            strideIn = Math.max(0.45, 2.6 / v);
            burst(2600, 0.6, 0.45, 0.03, 0.3);
            burst(4200, 6, 0.05, 0.018, 0.1);
        }
    } else strideIn = 0;
}
