// People at a team match by their seats (packages/sports): who steers whom, and one's own player
// moved ahead of the server by the same rules.
import { describe, expect, it } from 'vitest';
import { NO_PAD, type Pad } from '@elmhood/gamekit';
import { A, B, HOCKEY, SPRINT, TeamPlay, lead, newMatch, step, type Match } from '@elmhood/sports';

const rules = { ...HOCKEY, len: 56, wid: 26 }, DT = 1 / 60;
const still: Pad = { ...NO_PAD };
const run = (m: Match, n: number, pads: (Pad | null)[]) => { for (let i = 0; i < n; i++) step(m, pads, DT); };

describe('seats', () => {
    it('somebody leaving, coming back or joining moves nobody else to another player', () => {
        const m = newMatch(rules, 8, 3);
        run(m, 90, [still, still, still, null, null, null, null, null]);
        for (let i = 0; i < 600; i++) {
            const pads: (Pad | null)[] = [still, i % 200 < 100 ? still : null, still, null, i > 300 ? still : null, null, null, null];
            const before = [...m.ctl], on = [...m.on];
            step(m, pads, DT);
            if (m.phase !== 'play') continue;
            // seats 0, 2 and (when there) 4 are side 0's: nobody pressed or passed
            for (const s of [0, 2, 4]) if (on[s]) expect(m.ctl[s], `seat ${s} at ${i}`).toBe(before[s]);
            const steered = m.ctl.filter((_, s) => m.on[s]);
            expect(new Set(steered).size).toBe(steered.length);
        }
    });

    it('one who joins where a player is steered already gets a free one of the same side', () => {
        const m = newMatch(rules, 4, 3);
        run(m, 90, [still, null, null, null]);
        m.ctl[2] = m.ctl[0]!;
        step(m, [still, null, still, null], DT);
        expect(m.ctl[2]).not.toBe(m.ctl[0]);
        expect(m.p[m.ctl[2]!]!.team).toBe(0);
    });

    it('a pack is the match: small, the same again, and refused when it is another', () => {
        const a = new TeamPlay(rules, 2, 5), b = new TeamPlay(rules, 2, 6);
        for (let i = 0; i < 400; i++) a.step([{ mx: 1, my: 0.3, b: i % 50 < 20 ? A : 0 }, null], DT);
        const n = a.pack();
        expect(n.join(',').length).toBeLessThan(520);
        expect(b.unpack(n)).toBe(true);
        expect(b.pack()).toEqual(n);
        expect(b.unpack(n.slice(1))).toBe(false);
        expect(b.unpack(n.map((v, i) => (i === 13 ? 99 : v)))).toBe(false);
        expect(new TeamPlay(rules, 4, 1).unpack(n)).toBe(false);
    });

    it('moves ahead as the server does: skating, a wind-up, the shot', () => {
        const s = new TeamPlay(rules, 2, 5);
        for (let i = 0; i < 90; i++) s.step([still, still], DT);
        const me = s.m.p[s.m.ctl[0]!]!;
        // alone with the puck, the others far off
        for (const p of s.m.p) if (p !== me) Object.assign(p, { x: -24, y: p.team ? 9 : -9 });
        Object.assign(me, { x: -5, y: 0, vx: 0, vy: 0, face: 0, stun: 0 });
        s.m.phase = 'play'; s.m.ball.owner = s.m.ctl[0]!; s.m.ball.keep = -1;
        const p = new TeamPlay(rules, 2, 1);
        s.step([still, still], DT);
        expect(p.unpack(s.pack())).toBe(true);
        const plan = (i: number): Pad => ({ mx: 1, my: i > 20 ? 0.5 : 0, b: (i > 10 && i < 35 ? A : 0) | (i < 10 ? SPRINT : 0) });
        for (let i = 0; i < 40; i++) { s.step([plan(i), still], DT); lead(p.m, 0, plan(i), DT); }
        const there = p.m.p[p.m.ctl[0]!]!;
        expect(Math.hypot(there.x - me.x, there.y - me.y)).toBeLessThan(0.1);
        expect(p.m.ball.owner).toBe(-1);
        expect(s.m.ball.owner).toBe(-1);
        expect(Math.hypot(p.m.ball.x - s.m.ball.x, p.m.ball.y - s.m.ball.y)).toBeLessThan(0.5);
    });

    it('ahead of the server nothing is left to chance, and nobody else moves', () => {
        const s = new TeamPlay(rules, 2, 5);
        for (let i = 0; i < 100; i++) s.step([still, still], DT);
        const n = s.pack(), p = new TeamPlay(rules, 2, 1), out: number[][] = [];
        for (let k = 0; k < 2; k++) { p.unpack(n); for (let i = 0; i < 20; i++) p.lead(0, { mx: 0.4, my: -1, b: i > 5 ? B : 0 }, DT); out.push(p.pack()); }
        expect(out[0]).toEqual(out[1]);
        const q = new TeamPlay(rules, 2, 1); q.unpack(n);
        p.m.p.forEach((o, i) => { if (i !== q.m.ctl[0] && i !== p.m.ctl[0]) expect([o.x, o.y]).toEqual([q.m.p[i]!.x, q.m.p[i]!.y]); });
    });
});
