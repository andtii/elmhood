// What a page draws of a team match (docs/design/game-engine.md): the match's state as the server
// packs it (packages/sports/src/teamPlay.ts) read into a picture, and the engine's View of it, so
// the follower (packages/gamekit/src/follow.ts) can draw the others between two frames and our own
// player ahead. The things it numbers: the players by their place, the ball as BALL.
import type { View } from '@elmhood/gamekit';
import { events, type Phase, type TeamEvent } from '@elmhood/sports';

const PHASES: Phase[] = ['face', 'play', 'goal', 'over'];
/** Numbers in a pack: the match's own, a seat's, a player's (teamPlay.ts). */
const HEAD = 21, SEAT = 2, EACH = 9;
/** The ball's number among the things. */
export const BALL = 1000;

/** One player as it is drawn. */
export type FramePlayer = { x: number; y: number; vx: number; vy: number; face: number; charge: number; stun: boolean };
/** A picture of the match. `ctl` and `on` by seat: whom each steers, and whether a person is there. */
export type Frame = {
    phase: Phase; wait: number; clock: number; ot: boolean; score: [number, number];
    ctl: number[]; on: boolean[];
    ball: { x: number; y: number; h: number; vx: number; vy: number; owner: number; keep: number };
    keepers: [number, number];
    p: FramePlayer[];
};

/** The picture of a pack with `men` players (both sides); null when it isn't one. */
export function readTeam(n: number[], men: number): Frame | null {
    const seats = (n.length - HEAD - men * EACH) / SEAT;
    if (!(seats >= 0 && Math.floor(seats) === seats) || !PHASES[n[0]!]) return null;
    const ctl: number[] = [], on: boolean[] = [];
    for (let s = 0; s < seats; s++) { ctl.push(n[HEAD + s * SEAT]!); on.push(n[HEAD + s * SEAT + 1]! % 2 === 1); }
    const p: FramePlayer[] = [];
    for (let i = 0; i < men; i++) {
        const o = HEAD + seats * SEAT + i * EACH;
        p.push({ x: n[o]!, y: n[o + 1]!, vx: n[o + 2]!, vy: n[o + 3]!, face: n[o + 4]!, charge: n[o + 5]!, stun: n[o + 6]! > 0 });
    }
    return {
        phase: PHASES[n[0]!]!, wait: n[1]!, clock: n[2]!, ot: n[3] === 1, score: [n[4]!, n[5]!], ctl, on,
        ball: { x: n[7]!, y: n[8]!, h: n[9]!, vx: n[10]!, vy: n[11]!, owner: n[13]!, keep: n[15]! },
        keepers: [n[17]!, n[19]!], p,
    };
}

/** What a frame told of, as the HUD and the sounds take it. */
export function happening(k: number, side: number, who: number): TeamEvent | null {
    const name = events()[k] as TeamEvent['k'] | undefined;
    if (!name) return null;
    return { k: name, ...(side >= 0 ? { team: side } : {}), ...(who >= 0 ? { who } : {}) };
}

const turn = (d: number) => { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const far = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay) > 3;

/** The engine's view of a team match with `men` players. */
export function teamView(men: number): View<Frame> {
    const empty = (): Frame => ({
        phase: 'face', wait: 0, clock: 0, ot: false, score: [0, 0], ctl: [], on: [],
        ball: { x: 0, y: 0, h: 0, vx: 0, vy: 0, owner: -1, keep: -1 }, keepers: [0, 0],
        p: Array.from({ length: men }, () => ({ x: 0, y: 0, vx: 0, vy: 0, face: 0, charge: -1, stun: false })),
    });
    return {
        read: (state) => readTeam(state, men) ?? empty(),
        mix: (a, b, k) => {
            const l = (x: number, y: number) => x + (y - x) * k;
            const bj = far(a.ball.x, a.ball.y, b.ball.x, b.ball.y);
            return {
                ...b,
                ball: { ...b.ball, x: bj ? b.ball.x : l(a.ball.x, b.ball.x), y: bj ? b.ball.y : l(a.ball.y, b.ball.y), h: l(a.ball.h, b.ball.h) },
                keepers: [l(a.keepers[0], b.keepers[0]), l(a.keepers[1], b.keepers[1])],
                p: b.p.map((q, i) => {
                    const o = a.p[i];
                    if (!o || far(o.x, o.y, q.x, q.y)) return q;
                    return { ...q, x: l(o.x, q.x), y: l(o.y, q.y), face: o.face + turn(q.face - o.face) * k };
                }),
            };
        },
        on: (f, s) => ({
            ...f,
            ball: f.ball.owner >= 0 || f.ball.keep >= 0 ? f.ball : { ...f.ball, x: f.ball.x + f.ball.vx * s, y: f.ball.y + f.ball.vy * s },
            p: f.p.map((q) => ({ ...q, x: q.x + q.vx * s, y: q.y + q.vy * s })),
        }),
        led: (f, seat) => {
            const i = f.ctl[seat] ?? -1;
            if (i < 0 || !f.on[seat]) return [];
            return f.ball.owner === i ? [i, BALL] : [i];
        },
        take: (to, from, thing) => {
            if (thing === BALL) to.ball = { ...from.ball };
            else if (from.p[thing]) to.p[thing] = { ...from.p[thing]! };
        },
        at: (f, thing) => thing === BALL ? { x: f.ball.x, y: f.ball.y } : { x: f.p[thing]?.x ?? 0, y: f.p[thing]?.y ?? 0 },
        move: (f, thing, dx, dy) => {
            if (thing === BALL) f.ball = { ...f.ball, x: f.ball.x + dx, y: f.ball.y + dy };
            else if (f.p[thing]) f.p[thing] = { ...f.p[thing]!, x: f.p[thing]!.x + dx, y: f.p[thing]!.y + dy };
        },
    };
}
