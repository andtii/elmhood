// How an animal follows its owner (pure, tested). It walks in the owner's own footsteps, a little
// behind and beside: so it needs no way of its own, finds through doors and up stairs, and every page
// that sees the owner works out much the same walk by itself. Nothing of it is sent.
import { wrapAngle } from '@elmhood/protocol';

/** The owner now: feet, which way they face, how fast they go (m/s). */
export type Owner = {
    x: number; y: number; z: number; yaw: number; speed: number;
    /** in a game, a bus, a train, in the air...: the animal waits where it is */
    away: boolean;
    /** the emote they do now, or '' */
    emote: string;
};

/** A footstep every this (m), and so far back the owner's way is remembered: farther off the animal has lost them. */
const STEP = 0.3, TRAIL = 40;
/** A longer step than this in one picture is a jump, not a walk (m). */
const JUMP = 12;
/** Straight up or down from it by this (m): the owner took a lift. */
const FLOOR = 3;
/** How far behind it goes and stands (m along the way), and how far to the left. */
export const BEHIND = 1.3, BY = 0.75, SIDE = 0.5;
/** As fast as it runs (m/s): a bicycle's top speed and a little. */
export const FASTEST = 13;
/** The owner has stood so long when it sits down (s). */
const SITS = 1.2;
/** How long it is glad for an emote at least (s). */
const GLAD = 1.4;

type Crumb = { x: number; y: number; z: number; s: number };

export class Follow {
    x = 0; y = 0; z = 0; yaw = 0;
    /** m/s, and how steep its way is (rad, + up) */
    v = 0; slope = 0;
    /** 0..1: sitting; grown to its size after it came */
    sit = 0; grown = 1;
    /** seconds into being glad (-1: not), and whether it shakes its head instead */
    glad = -1; no = false;
    /** its head's turn to the owner (rad) */
    look = 0;
    /** strides so far */
    gait = 0;
    /** there is one to see */
    here = false;

    private way: Crumb[] = [];
    private s = 0;
    private dx = 0; private dz = -1;
    private still = 0;
    private lost = true;
    private emote = '';
    private p: Crumb = { x: 0, y: 0, z: 0, s: 0 };
    private q: Crumb = { x: 0, y: 0, z: 0, s: 0 };

    /** `ground`: the terrain's height, for the step to the side on a slope. */
    update(dt: number, o: Owner, ground: (x: number, z: number) => number | null) {
        const last = this.way[this.way.length - 1];
        let step = last ? Math.hypot(o.x - last.x, o.z - last.z) : 0;
        if (!last || step > JUMP) {
            this.way.length = 0;
            this.way.push({ x: o.x, y: o.y, z: o.z, s: 0 });
            this.s = 0; this.lost = true; step = 0;
        } else if (step >= STEP) {
            this.way.push({ x: o.x, y: o.y, z: o.z, s: last.s + step });
            step = 0;
        }
        const head = this.way[this.way.length - 1]!.s + step;
        while (this.way.length > 1 && this.way[1]!.s < head - TRAIL) this.way.shift();
        if (this.s < this.way[0]!.s || (head - this.s < BEHIND * 2 && Math.abs(o.y - this.y) > FLOOR)) this.lost = true;
        if (this.lost && !o.away) this.come(o, head);
        if (!this.here) return;

        const standing = o.away || o.speed < 0.2;
        const gap = this.lost ? 0 : head - this.s, want = standing ? BY : BEHIND;
        const to = o.away || gap <= want ? 0 : Math.min(FASTEST, o.speed + (gap - want) * 2.4);
        this.v += (to - this.v) * Math.min(1, dt * 7);
        if (to === 0 && this.v < 0.05) this.v = 0;
        if (!this.lost && this.v > 0) {
            this.s = Math.min(this.s + this.v * dt, head);
            this.at(this.s - 0.4, o, this.p); this.at(this.s + 0.4, o, this.q);
            const wx = this.q.x - this.p.x, wz = this.q.z - this.p.z, l = Math.hypot(wx, wz);
            if (l > 0.1) {
                const k = Math.min(1, dt * 7);
                this.dx += (wx / l - this.dx) * k; this.dz += (wz / l - this.dz) * k;
                const steep = Math.max(-0.6, Math.min(0.6, Math.atan2(this.q.y - this.p.y, l)));
                this.slope += (steep - this.slope) * k;
            }
            this.at(this.s, o, this.p);
            this.stand(this.p.x, this.p.y, this.p.z, ground);
        }
        this.still = standing && this.v < 0.15 ? this.still + dt : 0;
        // it goes the way it faces; beside an owner who stands it turns the way they look, and then sits
        if (this.v > 0.15) this.yaw += wrapAngle(Math.atan2(-this.dx, -this.dz) - this.yaw) * Math.min(1, dt * 9);
        else if (!o.away && this.still < SITS) this.yaw += wrapAngle(o.yaw - this.yaw) * Math.min(1, dt * 3);
        const lookTo = this.v < 0.3 && !this.lost ? Math.max(-1, Math.min(1, wrapAngle(Math.atan2(this.x - o.x, this.z - o.z) - this.yaw))) : 0;
        this.look += (lookTo - this.look) * Math.min(1, dt * 5);

        if (o.emote !== this.emote) {
            this.emote = o.emote;
            if (o.emote && !this.lost && gap < 6) { this.glad = 0; this.no = o.emote === 'fart'; }
        }
        if (this.glad >= 0) { this.glad += dt; if ((!o.emote || o.away) && this.glad > GLAD) this.glad = -1; }
        const sits = this.still > SITS && (this.glad < 0 || this.no) ? 1 : 0;
        this.sit += (sits - this.sit) * Math.min(1, dt * 6);
        this.grown = Math.min(1, this.grown + dt * 3);
        this.gait += dt * this.v;
    }

    /** It turns up beside the owner: the first time as if it had always been there. */
    private come(o: Owner, head: number) {
        this.grown = this.here ? 0 : 1;
        this.here = true; this.lost = false;
        this.s = head; this.v = 0; this.sit = 0; this.still = 0; this.slope = 0; this.glad = -1;
        this.yaw = o.yaw; this.dx = -Math.sin(o.yaw); this.dz = -Math.cos(o.yaw);
        this.stand(o.x, o.y, o.z, () => null);
    }

    /** Beside (x, z) of the way, as high as the ground is there. */
    private stand(x: number, y: number, z: number, ground: (x: number, z: number) => number | null) {
        const l = Math.hypot(this.dx, this.dz) || 1;
        this.x = x + (this.dz / l) * SIDE; this.z = z - (this.dx / l) * SIDE; this.y = y;
        const a = ground(x, z), b = ground(this.x, this.z);
        // (only on the ground itself: a floor or a bridge is level)
        if (a !== null && b !== null && Math.abs(y - a) < 0.35) this.y += Math.max(-0.35, Math.min(0.35, b - a));
    }

    /** The owner's way at `s` metres. */
    private at(s: number, o: Owner, out: Crumb) {
        const w = this.way;
        let i = w.length - 1;
        while (i > 0 && w[i]!.s > s) i--;
        const a = w[i]!, b = w[i + 1], ex = b ?? o, l = b ? b.s - a.s : Math.hypot(o.x - a.x, o.z - a.z);
        const u = l > 1e-3 ? Math.max(0, Math.min(1, (s - a.s) / l)) : 0;
        out.x = a.x + (ex.x - a.x) * u; out.y = a.y + (ex.y - a.y) * u; out.z = a.z + (ex.z - a.z) * u; out.s = s;
    }
}
