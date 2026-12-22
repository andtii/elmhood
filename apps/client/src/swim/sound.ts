// The water's sounds round a swimmer: a splash, a stroke, coming up again. On the soundscape's bus.
import { burst } from '../ambience/synth.ts';

/** `hard`: how fast one hit the water (m/s); `near` 0..1. */
export function splashSound(hard: number, near = 1) {
    const k = Math.min(1, hard / 7) * near;
    if (k < 0.03) return;
    burst(900, 0.5, 0.35 + 0.5 * k, 0.04 + 0.16 * k, 0.04);
    burst(3200, 0.6, 0.6 + 0.5 * k, 0.02 + 0.06 * k, 0.12);
}
export const strokeSound = (near = 1) => burst(1100, 0.7, 0.45, 0.028 * near, 0.35);
