import { describe, expect, it } from 'vitest';
import { HOCKEY, INNEBANDY, newMatch, step, type Match, type TeamRules } from '@elmhood/sports';
import { NO_PAD, type Pad } from '@elmhood/gamekit';

const rules: TeamRules = { ...HOCKEY, len: 56, wid: 26 };
const DT = 1 / 60;

function run(m: Match, s: number, pads: (Pad | null)[] = [null, null]) {
    const ev: string[] = [];
    for (let t = 0; t < s * 60 && m.phase !== 'over'; t++) {
        step(m, pads, DT);
        for (const e of m.events) ev.push(e.k);
    }
    return ev;
}

/** Our steered player of a match with one person, the face-off over. */
function skater(r: TeamRules) {
    const m = newMatch(r, 2, 5);
    run(m, 1.4);
    const pl = m.p[m.ctl[0]]!;
    // away from everybody, still, on the ice
    Object.assign(pl, { x: -15, y: 9, vx: 0, vy: 0 });
    for (const q of m.p) if (q !== pl) Object.assign(q, { x: 20, y: -10 });
    // the other side's keeper holds the puck all along, so nobody takes it and we keep our player
    m.ball.owner = -1; m.ball.keep = 1; m.k[1].hold = 1e9;
    return { m, pl };
}

describe('ice hockey', () => {
    it('the computer against itself scores and finishes on a full rink', () => {
        const m = newMatch({ ...rules, seconds: 150, overtime: 30 }, 2, 9);
        const ev = run(m, 500);
        expect(m.phase).toBe('over');
        expect(ev.filter((e) => e === 'goal').length).toBeGreaterThan(0);
        expect(ev).toContain('pass');
        expect(ev).toContain('save');
    });

    it('a skater gets up to speed slowly, and glides on when let go', () => {
        const { m, pl } = skater(rules);
        const go: Pad = { ...NO_PAD, mx: 1 };
        for (let i = 0; i < 18; i++) step(m, [go, null], DT);
        expect(Math.hypot(pl.vx, pl.vy)).toBeLessThan(rules.speed * 0.5);   // 0.3 s: not yet at speed
        for (let i = 0; i < 60; i++) step(m, [go, null], DT);
        const top = Math.hypot(pl.vx, pl.vy);
        expect(top).toBeGreaterThan(rules.speed * 0.95);
        for (let i = 0; i < 30; i++) step(m, [NO_PAD, null], DT);
        // half a second let go: still going at most of the speed
        expect(Math.hypot(pl.vx, pl.vy)).toBeGreaterThan(top * 0.8);
    });

    it('stops faster against the way it goes than by gliding', () => {
        const a = skater(rules), b = skater(rules);
        for (const s of [a, b]) Object.assign(s.pl, { vx: 7, vy: 0 });
        for (let i = 0; i < 30; i++) { step(a.m, [{ ...NO_PAD, mx: -1 }, null], DT); step(b.m, [NO_PAD, null], DT); }
        expect(a.pl.vx).toBeLessThan(b.pl.vx - 4);
    });

    it('on foot a player let go stops at once, as before', () => {
        const { m, pl } = skater({ ...INNEBANDY, len: 18, wid: 9 });
        Object.assign(pl, { x: 0, y: 0, vx: 5, vy: 0 });
        for (let i = 0; i < 20; i++) step(m, [NO_PAD, null], DT);
        expect(Math.hypot(pl.vx, pl.vy)).toBeLessThan(0.5);
    });

    it('a puck slides far: a pass along the ice keeps going', () => {
        const m = newMatch(rules, 2, 2);
        run(m, 1.4);
        for (const q of m.p) Object.assign(q, { x: 25, y: 12, vx: 0, vy: 0 });
        Object.assign(m.ball, { owner: -1, keep: -1, x: -20, y: 0, h: 0, vh: 0, vx: 10, vy: 0 });
        for (let i = 0; i < 60; i++) step(m, [null, null], DT);
        expect(m.ball.vx).toBeGreaterThan(9);
    });
});
