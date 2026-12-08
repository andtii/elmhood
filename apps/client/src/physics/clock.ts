// The simulation clock: advances by exactly one fixed step per physics tick, and follows the
// shared server clock (trains, deer) without jumping: small drift is eased out, a large gap
// (tab in the background, a clock correction) snaps.

/** Beyond this gap (ms) between sim time and server time the clock snaps instead of easing. */
export const SNAP_MS = 500;
/** Fraction of the remaining drift removed per tick. */
const EASE = 0.05;

export class SimClock {
    /** Sim time (server-clock ms) of the latest tick, and of the one before it. */
    t = NaN;
    prev = NaN;
    /** Set by the tick that snapped: anything keyed to the clock should teleport, not move. */
    snapped = true;

    /** Advance one step of `stepMs`, following `now` (server ms). Returns true when it snapped. */
    tick(stepMs: number, now: number): boolean {
        const next = this.t + stepMs;
        const err = now - next;
        if (!Number.isFinite(next) || Math.abs(err) > SNAP_MS) {
            this.t = now;
            this.prev = now - stepMs;
            this.snapped = true;
            return true;
        }
        this.prev = this.t;
        this.t = next + err * EASE;
        this.snapped = false;
        return false;
    }

    /** The time the rendered frame shows: between the last two ticks, `alpha` of the way. */
    renderTime(alpha: number): number {
        return this.prev + (this.t - this.prev) * Math.max(0, Math.min(1, alpha));
    }
}
