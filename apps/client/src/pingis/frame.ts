// What a page draws of a pingis match (AGENTS.md section 56): the match as the server packs it
// (packages/sports/src/pingisPlay.ts) read into a picture, and the engine's View of it, so the
// follower (packages/gamekit/src/follow.ts) draws the others a little behind and our own hand ahead.
// The things it numbers: the players by seat, the ball as BALL.
import type { View } from '@elmhood/gamekit';
import { PING_EACH, PING_HEAD } from '@elmhood/sports';

/** The ball's number among the things. */
export const BALL = 1000;

export type PingisPlayer = {
    x: number; y: number; vy: number; end: number; st: number; run: number; q: number; lives: number;
    human: boolean; swing: number;
};
export type PingisFrame = {
    phase: number; wait: number; mode: number; score: [number, number]; held: boolean;
    server: number; turn: number; last: number; part: number; rally: number; shot: number;
    lost: number; why: number; winner: number; finalists: number[];
    ball: { x: number; y: number; h: number; vx: number; vy: number; vh: number; sp: number };
    p: PingisPlayer[];
};

/** The picture of a pack; null when it isn't one. */
export function readPingis(n: number[]): PingisFrame | null {
    const men = (n.length - PING_HEAD) / PING_EACH;
    if (!(men >= 2 && Math.floor(men) === men)) return null;
    const p: PingisPlayer[] = [];
    for (let i = 0; i < men; i++) {
        const o = PING_HEAD + i * PING_EACH;
        p.push({ x: n[o]!, y: n[o + 1]!, vy: n[o + 2]!, end: n[o + 3]!, st: n[o + 4]!, run: n[o + 5]!, q: n[o + 6]!, lives: n[o + 7]!, human: n[o + 10] === 1, swing: n[o + 11]! });
    }
    return {
        phase: n[0]!, wait: n[1]!, mode: n[2]!, score: [n[3]!, n[4]!], held: n[5] === 1, server: n[6]!,
        turn: n[8]!, last: n[9]!, part: n[10]!, rally: n[13]!, shot: n[14]!, lost: n[15]!, why: n[16]!, winner: n[17]!,
        finalists: n[20]! >= 0 && n[21]! >= 0 ? [n[20]!, n[21]!] : [],
        ball: { x: n[26]!, y: n[27]!, h: n[28]!, vx: n[29]!, vy: n[30]!, vh: n[31]!, sp: n[32]! },
        p,
    };
}

const far = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay) > 1.5;

/** The engine's view of a pingis match. */
export function pingisView(men: number): View<PingisFrame> {
    const empty = (): PingisFrame => ({
        phase: 0, wait: 0, mode: 0, score: [0, 0], held: true, server: 0, turn: -1, last: -1, part: 0, rally: 0, shot: 0,
        lost: -1, why: 0, winner: -1, finalists: [],
        ball: { x: 0, y: 0, h: 0.9, vx: 0, vy: 0, vh: 0, sp: 0 },
        p: Array.from({ length: men }, () => ({ x: 0, y: 0, vy: 0, end: 0, st: 0, run: 0, q: 0, lives: 0, human: false, swing: 0 })),
    });
    return {
        read: (state) => readPingis(state) ?? empty(),
        mix: (a, b, k) => {
            const l = (x: number, y: number) => x + (y - x) * k;
            // a ball that jumped (a new serve) or turned (hit, bounced) is drawn where it is now
            const ab = a.ball, bb = b.ball;
            const jump = far(ab.x, ab.y, bb.x, bb.y) || Math.sign(ab.vx) !== Math.sign(bb.vx);
            return {
                ...b,
                ball: jump ? bb : { ...bb, x: l(ab.x, bb.x), y: l(ab.y, bb.y), h: l(ab.h, bb.h) },
                p: b.p.map((q, i) => {
                    const o = a.p[i];
                    if (!o || far(o.x, o.y, q.x, q.y)) return q;
                    return { ...q, x: l(o.x, q.x), y: l(o.y, q.y) };
                }),
            };
        },
        on: (f, s) => {
            const b = f.ball;
            if (f.held) return f;
            const t = Math.min(s, 0.1);
            return { ...f, ball: { ...b, x: b.x + b.vx * t, y: b.y + b.vy * t, h: Math.max(0, b.h + b.vh * t - 4.9 * t * t) } };
        },
        led: (f, seat) => (f.p[seat] && f.p[seat]!.st === 0 ? [seat] : []),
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
