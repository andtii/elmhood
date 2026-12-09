// The local player's hands: R (or the touch button) picks up the nearest carriable prop in front,
// carries it in front of the chest, and R again throws it where the camera looks (carry.ts has
// the rules). The prop stays a dynamic body we own on the network (sync.ts: picking it up is a
// touch, so it is claimed and streamed like a kicked ball): walls still stop it, and everyone
// sees it carried and thrown. While held it is in the "held" collision group (groups.ts), so it
// doesn't bump into its carrier or count as something the player walked into.
import { props, hooks, type Prop } from './registry.ts';
import { pickTarget, holdPoint, carryVelocity, slipped, throwVelocity, carriable, type Near } from './carry.ts';
import { HELD_GROUPS, DEFAULT_GROUPS } from '../groups.ts';
import { count } from '../debug.ts';

type V3 = { x: number; y: number; z: number };

/** Ticks between looking for something to pick up (only while the hands are empty). */
const SCAN_EVERY = 6;

export class Hands {
    /** what is carried */
    held: Prop | null = null;
    /** what R would pick up now (-1: nothing in reach) */
    near = -1;
    private pressed = false;
    private scanIn = 0;
    private readonly nearPool: Near[] = [];
    private readonly hold: V3 = { x: 0, y: 0, z: 0 };
    private readonly v: V3 = { x: 0, y: 0, z: 0 };
    private readonly w: V3 = { x: 0, y: 0, z: 0 };

    /** Pick up, or throw what is held (applied at the next tick). */
    press() { this.pressed = true; }

    /**
     * One tick, after the player moved: feet at `at`, its velocity `vel`, facing `yaw`, camera
     * `pitch`; `now` is sim time (s); `mine(p)` says the prop is ours to move on the network;
     * `busy` (flying, frozen) empties the hands.
     */
    tick(at: V3, vel: V3, yaw: number, pitch: number, dt: number, now: number, mine: (p: Prop) => boolean, busy: boolean) {
        const pressed = this.pressed;
        this.pressed = false;
        let p = this.held;
        if (p && !props.has(p.id)) { this.held = p = null; } // its tile unloaded: the body is gone
        if (p && (!mine(p) || busy)) { this.release(p); count('carryLost'); p = null; }
        if (p) {
            const b = p.body, t = b.translation();
            holdPoint(at, yaw, this.hold);
            if (slipped(t, this.hold)) { this.release(p); count('carryLost'); return; }
            if (pressed) {
                this.release(p);
                throwVelocity(p.kind, yaw, pitch, vel, this.v);
                b.setLinvel(this.v, true);
                p.kickedAt = now; // the kick cooldown: running after it doesn't kick it at once
                count('throw');
                return;
            }
            carryVelocity(t, this.hold, dt, this.v);
            b.setLinvel(this.v, true);
            const w = b.angvel();
            this.w.x = w.x * 0.8; this.w.y = w.y * 0.8; this.w.z = w.z * 0.8;
            b.setAngvel(this.w, true);
            return;
        }
        if (busy) { this.near = -1; return; }
        if (--this.scanIn <= 0 || pressed) {
            this.scanIn = SCAN_EVERY;
            let n = 0;
            for (const q of props.values()) {
                if (!carriable(q.kind)) continue;
                const it = this.nearPool[n] ??= { id: 0, kind: q.kind, x: 0, y: 0, z: 0 };
                it.id = q.id; it.kind = q.kind; it.x = q.curr[0]; it.y = q.curr[1]; it.z = q.curr[2];
                n++;
            }
            this.near = pickTarget(at, yaw, this.nearPool, n);
        }
        if (pressed && this.near >= 0) {
            const q = props.get(this.near);
            if (!q) return;
            hooks.touched?.(q); // ours now (claimed on the network, simulated here)
            q.held = true;
            q.collider.setCollisionGroups(HELD_GROUPS);
            q.body.setGravityScale(0, true);
            q.body.wakeUp();
            q.fresh = 0;
            q.slowFor = 0;
            this.held = q;
            this.near = -1;
            count('pickUp');
        }
    }

    /** Let go: a normal loose body again. */
    release(p: Prop) {
        p.held = false;
        p.collider.setCollisionGroups(DEFAULT_GROUPS);
        p.body.setGravityScale(1, true);
        p.body.wakeUp();
        if (this.held === p) this.held = null;
    }
}

/** The local player's hands (Player.tsx ticks them; the touch button presses them). */
export const hands = new Hands();
