// How football's players move beyond running (kuller/animate.ts): winding up and kicking, sliding in, leaning into it,
// cheering and hanging their heads; and the goalkeeper's dive. What a frame doesn't tell (a slide, a dive) is seen in
// how suddenly somebody moves (pure, tested). Football's figures turn first and lean then, so a lean is their own.
import type { Bone, Group } from 'three';
import type { TeamRules } from '@elmhood/sports';
import { FB } from '../kuller/figure.ts';
import type { FramePlayer } from './frame.ts';

type Body = { group: Group; bones: readonly Bone[] };
type Ball = { x: number; y: number; vx: number; vy: number; owner: number };

/** Seconds a slide is seen; the jump in speed (m/s) no running gives, which is one. */
const SLIDE = 0.42, JUMP = 2.7;

export class Moves {
    private v: { x: number; y: number; slide: number }[] = [];
    private lean = [0, 0];
    /** Whether player `i` threw itself into a slide just now (`on`: the ball is in play). */
    slides(i: number, p: FramePlayer, on: boolean, dt: number): boolean {
        const o = (this.v[i] ??= { x: p.vx, y: p.vy, slide: 0 });
        o.slide = Math.max(0, o.slide - dt);
        const jump = Math.hypot(p.vx - o.x, p.vy - o.y), faster = Math.hypot(p.vx, p.vy) > Math.hypot(o.x, o.y) + 1.2;
        o.x = p.vx; o.y = p.vy;
        if (!on || p.stun || jump < JUMP || !faster || o.slide > 0) return false;
        o.slide = SLIDE;
        return true;
    }
    /** How far into a slide player `i` is, 0..1..0. */
    slide(i: number): number { return Math.sin(Math.PI * Math.min(1, (this.v[i]?.slide ?? 0) / SLIDE)); }
    /** How far over keeper `t` leans, −1..1 (across the pitch): fast down, slowly up. */
    dive(t: number, on: boolean, way: number, dt: number): number {
        const was = this.lean[t]!, want = on ? way : 0;
        return (this.lean[t] = was + (want - was) * Math.min(1, dt * (on ? 13 : 4.5)));
    }
}

/** Whether a keeper at `gx`, moving at `vy`, is throwing itself at a shot rather than walking. */
export const diving = (b: Ball, vy: number, gx: number) => Math.abs(vy) > 3 && Math.abs(vy) < 12 && b.owner < 0 && Math.abs(b.x - gx) < 14 && b.vx * Math.sign(gx) > -4;

/** How exciting it is, 0..1: how near a goal the ball is, more so in front of it than out in a corner. */
export function stirring(b: Ball, r: TeamRules): number {
    const d = Math.hypot(r.len / 2 - Math.abs(b.x), b.y * 0.7);
    return Math.min(1, Math.max(0, (15 - d) / 12)) * (b.owner < 0 && Math.hypot(b.vx, b.vy) > 14 ? 1 : 0.8);
}

export type Doing = { kick: number; slide: number; /** 1 its side has scored, −1 the other has */ joy: number; clock: number; calm: boolean };

export function posePlayer(q: Body, p: FramePlayer, d: Doing) {
    const g = q.group, L = q.bones[FB.legL]!, R = q.bones[FB.legR]!, hl = q.bones[FB.handL]!, hr = q.bones[FB.handR]!;
    const wind = Math.max(0, p.charge), v = Math.min(1, Math.hypot(p.vx, p.vy) / 8);
    g.rotation.order = 'YXZ';
    // back over the ball as one winds up, over it as one hits it, forward as one runs
    g.rotation.x = p.stun ? 0.4 : wind * 0.2 - d.kick * 0.22 - v * 0.13;
    g.rotation.z = -wind * 0.1;
    R.rotation.x += d.kick * 1.45 - wind * 0.95;
    hl.position.x -= (wind + d.kick) * 0.17; hl.position.y += wind * 0.2;
    hr.position.z += wind * 0.16;
    if (d.slide > 0.01) {
        // down on one hip, a leg ahead
        g.rotation.x += d.slide * 0.95; g.position.y -= d.slide * 0.1;
        R.rotation.x += d.slide * 0.75; L.rotation.x += d.slide * 0.2;
        hl.position.y += d.slide * 0.15; hr.position.z += d.slide * 0.22;
    }
    if (d.joy > 0) {
        const hop = d.calm ? 0 : Math.abs(Math.sin(d.clock * 7.5));
        g.position.y += hop * 0.3; g.rotation.x *= 0.3;
        for (const [h, s] of [[hl, -1], [hr, 1]] as const) { h.position.y += 0.78 + hop * 0.1; h.position.x += s * 0.05; }
    } else if (d.joy < 0) { g.rotation.x = -0.16; hl.position.y -= 0.05; hr.position.y -= 0.05; }
}

/** The keeper of goal `t`: ready with its hands out, or stretched out to the side it dives (`lean`, across the pitch). */
export function poseKeeper(q: Body, lean: number, t: number, calm: boolean) {
    const g = q.group, k = Math.abs(lean), own = lean * (t ? -1 : 1), hl = q.bones[FB.handL]!, hr = q.bones[FB.handR]!;
    g.rotation.order = 'YXZ';
    g.rotation.x = -0.1 * (1 - k);
    g.rotation.z = calm ? 0 : -own * 1.2;
    g.position.y = calm ? 0 : 0.34 * k;
    for (const [h, s] of [[hl, -1], [hr, 1]] as const) {
        h.position.x += s * (0.1 * (1 - k) - 0.12 * k); h.position.z -= 0.14; h.position.y += 0.12 + (calm ? 0.2 : 0.92) * k;
    }
    for (const [l, s] of [[FB.legL, -1], [FB.legR, 1]] as const) q.bones[l]!.rotation.x += s * 0.35 * k;
}
