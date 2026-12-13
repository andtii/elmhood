// What a badminton game looks like, on the wire (AGENTS.md section 46): the host sends it 20 times
// a second as numbers with commas, the other page draws it a little behind, blending two frames.
import type { BadEvent, Game, Pad, Phase, Shot } from './sim.ts';

export type Frame = {
    phase: Phase; wait: number; score: [number, number]; server: number;
    s: { x: number; y: number; h: number; live: boolean; last: number };
    /** where the shuttle in the air comes down (the ring on the floor) */
    land: { x: number; y: number } | null;
    p: { x: number; y: number; face: number; swing: number; hard: boolean }[];
    events: BadEvent[];
};

const PHASES: Phase[] = ['serve', 'rally', 'point', 'over'];
const SHOTS: Shot[] = ['serve', 'clear', 'smash', 'drop', 'net'];
const WHY = ['in', 'out', 'net', 'serve'] as const;
const r2 = (v: number) => Math.round(v * 100) / 100;

export function frameOf(g: Game): Frame {
    return {
        phase: g.phase, wait: g.wait, score: [g.score[0], g.score[1]], server: g.server,
        s: { x: g.s.x, y: g.s.y, h: g.s.h, live: g.s.live, last: g.s.last },
        land: g.land ? { x: g.land.x, y: g.land.y } : null,
        p: g.p.map((p) => ({ x: p.x, y: p.y, face: p.face, swing: p.swing, hard: p.hard })),
        events: [],
    };
}

function evCode(e: BadEvent): string {
    switch (e.k) {
        case 'hit': return `h${e.side}${SHOTS.indexOf(e.shot)}`;
        case 'swing': return `s${e.side}`;
        case 'net': return 'n';
        case 'land': return `l${e.inside ? 1 : 0}`;
        case 'point': return `p${e.side}${WHY.indexOf(e.why)}`;
        case 'end': return `e${e.side}`;
    }
}
function evOf(c: string): BadEvent | null {
    const a = Number(c[1]), b = Number(c[2]);
    switch (c[0]) {
        case 'h': return SHOTS[b] ? { k: 'hit', side: a, shot: SHOTS[b]! } : null;
        case 's': return { k: 'swing', side: a };
        case 'n': return { k: 'net' };
        case 'l': return { k: 'land', inside: a === 1 };
        case 'p': return WHY[b] ? { k: 'point', side: a, why: WHY[b]! } : null;
        case 'e': return { k: 'end', side: a };
    }
    return null;
}

export function encodeFrame(g: Game, events: BadEvent[]): string {
    const f = frameOf(g);
    const head = [2, PHASES.indexOf(f.phase), r2(f.wait), f.score[0], f.score[1], f.server, r2(f.s.x), r2(f.s.y), r2(f.s.h), f.s.live ? 1 : 0, f.s.last,
        f.land ? 1 : 0, r2(f.land?.x ?? 0), r2(f.land?.y ?? 0)];
    const ps = f.p.flatMap((p) => [r2(p.x), r2(p.y), r2(p.face), r2(p.swing), p.hard ? 1 : 0]);
    return [...head, ...ps].join(',') + '|' + events.map(evCode).join(' ');
}

export function decodeFrame(text: string): Frame | null {
    const [nums, evs = ''] = text.split('|');
    const n = (nums ?? '').split(',').map(Number);
    if (n.length !== 24 || n[0] !== 2 || n.some((v) => !Number.isFinite(v))) return null;
    const phase = PHASES[n[1]!];
    if (!phase) return null;
    const p = [0, 1].map((i) => { const o = 14 + i * 5; return { x: n[o]!, y: n[o + 1]!, face: n[o + 2]!, swing: n[o + 3]!, hard: n[o + 4] === 1 }; });
    return {
        phase, wait: n[2]!, score: [n[3]!, n[4]!], server: n[5]!,
        s: { x: n[6]!, y: n[7]!, h: n[8]!, live: n[9] === 1, last: n[10]! },
        land: n[11] === 1 ? { x: n[12]!, y: n[13]! } : null,
        p, events: evs.split(' ').filter(Boolean).map(evOf).filter((e): e is BadEvent => !!e),
    };
}

/** Between two frames: positions blend, the rest is the newer one's (no blending across a jump of 2 m). */
export function blend(a: Frame, b: Frame, k: number): Frame {
    const l = (x: number, y: number) => (Math.abs(y - x) > 2 ? y : x + (y - x) * k);
    return {
        ...b,
        s: { ...b.s, x: l(a.s.x, b.s.x), y: l(a.s.y, b.s.y), h: l(a.s.h, b.s.h) },
        p: b.p.map((q, i) => { const o = a.p[i] ?? q; return { ...q, x: l(o.x, q.x), y: l(o.y, q.y) }; }),
        events: [],
    };
}

export const encodePad = (p: Pad) => `${r2(p.mx)},${r2(p.my)},${(p.a ? 1 : 0) | (p.b ? 2 : 0)}`;
export function decodePad(s: string): Pad | null {
    const [mx, my, bits] = s.split(',').map(Number);
    if (![mx, my, bits].every((v) => Number.isFinite(v))) return null;
    return { mx: Math.max(-1, Math.min(1, mx!)), my: Math.max(-1, Math.min(1, my!)), a: (bits! & 1) > 0, b: (bits! & 2) > 0 };
}
