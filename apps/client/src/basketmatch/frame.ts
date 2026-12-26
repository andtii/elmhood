// The basketball match as the engine's follower draws it (packages/gamekit/src/follow.ts): the others
// between two frames, our own player ahead, and the ball with them while it is ours or on its way from us.
import type { View } from '@elmhood/gamekit';
import { basketball as K } from '@elmhood/sports';

type M = K.Basketball;
/** The ball among the things the follower moves: over the floor, and its height as a thing of its own. */
export const BALL = 100, LIFT = 101;
const turn = (d: number) => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;
const far = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay) > 3;

export const view: View<M> = {
    read(n) {
        const m = new K.Basketball(28, 15, 1);
        m.unpack(n);
        return m;
    },
    mix(a, b, k) {
        const m = view.read(b.pack()), l = (x: number, y: number) => x + (y - x) * k;
        m.p.forEach((q, i) => {
            const o = a.p[i]!;
            if (far(o.x, o.y, q.x, q.y)) return;
            q.x = l(o.x, q.x); q.y = l(o.y, q.y); q.h = l(o.h, q.h);
            q.face = o.face + turn(q.face - o.face) * k;
            if (o.charge >= 0 && q.charge >= 0) q.charge = l(o.charge, q.charge);
        });
        const p = a.ball, q = m.ball;
        if (far(p.x, p.y, q.x, q.y)) return m;
        q.x = l(p.x, q.x); q.y = l(p.y, q.y);
        const holder = q.owner >= 0 && q.owner === p.owner ? m.p[q.owner]! : null;
        if (holder && holder.charge < 0 && holder.act === K.FEET && p.beat !== q.beat) {
            // dribbled: along the bounce, or the ball would never get all the way down to the floor
            q.beat = l(p.beat, q.beat + (q.beat < p.beat ? 1 : 0)) % 1;
            q.h = K.bounced(q.beat) + holder.h;
        } else q.h = l(p.h, q.h);
        return m;
    },
    on(a, s) {
        const m = view.read(a.pack()), b = m.ball;
        for (const q of m.p) { q.x += q.vx * s; q.y += q.vy * s; }
        if (m.phase === K.PLAYING) { b.x += b.vx * s; b.y += b.vy * s; }
        if (b.owner < 0 && b.h > .2) b.h = Math.max(.12, b.h + b.vh * s - 4.9 * s * s);
        return m;
    },
    led(m, seat) {
        const i = m.ctl[seat] ?? -1;
        if (i < 0 || !m.on[seat]) return [];
        return m.ball.owner === i || (m.ball.owner < 0 && m.ball.by === seat) ? [i, BALL, LIFT] : [i];
    },
    at: (m, i) => (i === BALL ? { x: m.ball.x, y: m.ball.y } : i === LIFT ? { x: m.ball.h, y: 0 } : { x: m.p[i]!.x, y: m.p[i]!.y }),
    take(to, from, i) {
        if (i === BALL) { const h = to.ball.h; to.ball = { ...from.ball, h }; }
        else if (i === LIFT) to.ball.h = from.ball.h;
        else to.p[i] = { ...from.p[i]! };
    },
    move(m, i, dx, dy) {
        if (i === BALL) { m.ball.x += dx; m.ball.y += dy; }
        else if (i === LIFT) m.ball.h = Math.max(.1, m.ball.h + dx);
        else { m.p[i]!.x += dx; m.p[i]!.y += dy; }
    },
};
