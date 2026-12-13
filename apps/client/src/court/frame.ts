// What goes between the two pages of a team match (court.ts on the wire, team.ts the match): the
// host's page sends a frame of everything the court shows 20 times a second; the other page sends
// its pad when it changes. Plain numbers in a comma list, so it stays small (about 400 characters).
import type { Match, Pad, Phase, TeamEvent } from './team.ts';

const PHASES: Phase[] = ['face', 'play', 'goal', 'over'];
const EVENTS: TeamEvent['k'][] = ['shot', 'pass', 'take', 'tackle', 'save', 'post', 'board', 'goal', 'whistle', 'ot', 'end'];

/** One player as the other page draws it. */
export type FramePlayer = { x: number; y: number; face: number; charge: number; stun: boolean };
/** A frame: the match as the other page draws it. */
export type Frame = {
    phase: Phase; wait: number; clock: number; ot: boolean; score: [number, number]; ctl: [number, number];
    ball: { x: number; y: number; h: number; owner: number; keep: number };
    keepers: [number, number];
    p: FramePlayer[];
    events: TeamEvent[];
};

const r2 = (v: number) => Math.round(v * 100) / 100;

/** The match as a frame, with what happened since the last one. */
export function encodeFrame(m: Match, events: TeamEvent[]): string {
    const head = [1, PHASES.indexOf(m.phase), r2(m.wait), r2(m.clock), m.ot ? 1 : 0, m.score[0], m.score[1], m.ctl[0], m.ctl[1],
        r2(m.ball.x), r2(m.ball.y), r2(m.ball.h), m.ball.owner, m.ball.keep, r2(m.k[0].y), r2(m.k[1].y), m.p.length];
    const ps = m.p.flatMap((p) => [r2(p.x), r2(p.y), r2(p.face), p.charge < 0 ? -1 : r2(p.charge), p.stun > 0 ? 1 : 0]);
    const ev = events.slice(0, 12).flatMap((e) => [EVENTS.indexOf(e.k), e.team ?? -1, e.who ?? -1]);
    return [...head, ...ps, ...ev].join(',');
}

/** A frame from the wire, or null when it can't be read. */
export function decodeFrame(s: string): Frame | null {
    if (s.length > 2000) return null;
    const n = s.split(',').map(Number);
    if (n.length < 17 || n.some((v) => !Number.isFinite(v)) || n[0] !== 1) return null;
    const count = n[16]!;
    if (count < 1 || count > 10 || n.length < 17 + count * 5) return null;
    const phase = PHASES[n[1]!];
    if (!phase) return null;
    const p: FramePlayer[] = [];
    for (let i = 0; i < count; i++) {
        const o = 17 + i * 5;
        p.push({ x: n[o]!, y: n[o + 1]!, face: n[o + 2]!, charge: n[o + 3]!, stun: n[o + 4] === 1 });
    }
    const events: TeamEvent[] = [];
    for (let o = 17 + count * 5; o + 2 < n.length; o += 3) {
        const k = EVENTS[n[o]!];
        if (k) events.push({ k, ...(n[o + 1]! >= 0 ? { team: n[o + 1]! } : {}), ...(n[o + 2]! >= 0 ? { who: n[o + 2]! } : {}) });
    }
    return {
        phase, wait: n[2]!, clock: n[3]!, ot: n[4] === 1, score: [n[5]!, n[6]!], ctl: [n[7]!, n[8]!],
        ball: { x: n[9]!, y: n[10]!, h: n[11]!, owner: n[12]!, keep: n[13]! },
        keepers: [n[14]!, n[15]!], p, events,
    };
}

/** A pad on the wire: the stick (to a tenth) and the buttons. */
export function encodePad(p: Pad): string {
    const q = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * 10);
    return `${q(p.mx)},${q(p.my)},${(p.a ? 1 : 0) | (p.b ? 2 : 0) | (p.sprint ? 4 : 0)}`;
}

export function decodePad(s: string): Pad | null {
    const m = /^(-?\d{1,2}),(-?\d{1,2}),(\d)$/.exec(s);
    if (!m) return null;
    const c = (v: string) => Math.max(-1, Math.min(1, Number(v) / 10)), b = Number(m[3]);
    return { mx: c(m[1]!), my: c(m[2]!), a: !!(b & 1), b: !!(b & 2), sprint: !!(b & 4) };
}

/** Two frames blended for drawing between them (`k` 0..1 from `a` to `b`); angles the short way. */
export function blend(a: Frame, b: Frame, k: number): Frame {
    const l = (x: number, y: number) => x + (y - x) * k;
    const la = (x: number, y: number) => { let d = y - x; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return x + d * k; };
    const jump = (x0: number, y0: number, x1: number, y1: number) => Math.hypot(x1 - x0, y1 - y0) > 3;
    const bj = jump(a.ball.x, a.ball.y, b.ball.x, b.ball.y);
    return {
        ...b,
        ball: { ...b.ball, x: bj ? b.ball.x : l(a.ball.x, b.ball.x), y: bj ? b.ball.y : l(a.ball.y, b.ball.y), h: l(a.ball.h, b.ball.h) },
        keepers: [l(a.keepers[0], b.keepers[0]), l(a.keepers[1], b.keepers[1])],
        p: b.p.map((q, i) => {
            const o = a.p[i];
            if (!o || jump(o.x, o.y, q.x, q.y)) return q;
            return { ...q, x: l(o.x, q.x), y: l(o.y, q.y), face: la(o.face, q.face) };
        }),
        events: [],
    };
}

/** The frame a match shows now (the host draws its own match through the same path). */
export function frameOf(m: Match): Frame {
    return decodeFrame(encodeFrame(m, []))!;
}
