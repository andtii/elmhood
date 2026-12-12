// The soft "pling" of a lift arriving, through the town's sound bus (ambience/bus.ts), so the menu's
// volume, the ducking and the muffling indoors hold for it. Quiet, and only near the lift.
import { ambienceBus } from '../ambience/bus.ts';

/** Heard up to this far (m). */
export const CHIME_REACH = 18;

/** A ding `dist` metres away. */
export function chime(dist: number) {
    if (dist > CHIME_REACH) return;
    const { ac, outdoors } = ambienceBus();
    if (ac.state !== 'running') return;
    const t = ac.currentTime, peak = 0.035 * (1 - dist / CHIME_REACH) ** 2;
    for (const [f, k] of [[988, 1], [1976, 0.25], [2964, 0.08]] as const) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(peak * k, t + 0.01);
        g.gain.exponentialRampToValueAtTime(1e-4, t + 1.4);
        o.connect(g).connect(outdoors);
        o.start(t);
        o.stop(t + 1.5);
    }
}
