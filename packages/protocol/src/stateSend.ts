// When a player's page sends its state: when the last one no longer says where they are and what they do, and now and
// then all the same. Reading a state costs the server far more than what is in it (docs/design/load-test.md). Shared by the
// page (net/net.ts) and a load test's players (packages/load), so a test sends as a page does. (Not for the server: angle.ts.)
import { sameAboard } from './aboard.ts';
import { wrapAngle } from './angle.ts';
import type { EntityState } from './messages.ts';
import { sameState } from './playerState.ts';

/** On the move one is sent at least this often (ms; a little under three ticks, as a timer comes early too), standing still at least this often. */
export const MOVING_EVERY = 190, STILL_EVERY = 2000;
/** Farther from where the last one's speed takes them (m), or turned more (radians), or with a speed that differs more (m/s): at once. */
export const OFF_LINE = 0.05, TURNED = 0.1, OTHER_SPEED = 0.5;

/** Nothing sent for so long (ms): something is, whatever it is. */
export const STALE = 5000;

const moves = (s: EntityState) => s.vx !== 0 || s.vy !== 0 || s.vz !== 0;

export class StateSends {
    private last: EntityState | null = null;
    private at = 0;

    /** Whether `s`, what they are at `now` (ms), is to be sent. */
    due(s: EntityState, now: number): boolean {
        const l = this.last, ms = now - this.at, dt = ms / 1000;
        if (!l || moves(s) !== moves(l) || ms >= (moves(s) ? MOVING_EVERY : STILL_EVERY)) return true;
        // what they do, whether they speak, a seat, a place in a train: whatever isn't a number that runs on by itself
        if (!sameState({ ...s, x: l.x, y: l.y, z: l.z, yaw: l.yaw, vx: l.vx, vy: l.vy, vz: l.vz }, l) || !sameAboard(s.aboard ?? null, l.aboard ?? null)) return true;
        return Math.hypot(s.x - l.x - l.vx * dt, s.y - l.y - l.vy * dt, s.z - l.z - l.vz * dt) > OFF_LINE
            || Math.abs(wrapAngle(s.yaw - l.yaw)) > TURNED || Math.hypot(s.vx - l.vx, s.vy - l.vy, s.vz - l.vz) > OTHER_SPEED;
    }

    /** Whether the server has anything but just this: it is sent before whatever goes by where they are (getting on a bicycle, a find). */
    behind(s: EntityState): boolean {
        return this.last !== null && (!sameState(s, this.last) || !sameAboard(s.aboard ?? null, this.last.aboard ?? null));
    }

    /** The server knows where we are. */
    get told(): boolean { return this.last !== null; }

    sent(s: EntityState, now: number) { this.last = s; this.at = now; }

    /** What the server has of us, when nothing has told it for so long that it may think us gone (limits.ts, LINE_DEAD_MS); null: no need. For
     *  when our place isn't to be told: it hears the last one again. */
    stale(now: number): EntityState | null { return this.last && now - this.at >= STALE ? this.last : null; }

    /** A new connection has heard nothing. */
    clear() { this.last = null; }
}
