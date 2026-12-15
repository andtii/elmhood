import { describe, expect, it } from 'vitest';
import { Follower, NO_PAD, Table } from '@elmhood/gamekit';
import { A, INNEBANDY, TEAM_GAMES, TeamPlay, sized } from '@elmhood/sports';
import { BALL, readTeam, teamView } from './frame.ts';

const def = TEAM_GAMES.find((d) => d.kind === 'innebandy')!;

describe('a team match as the page draws it', () => {
    it('reads what the server packs', () => {
        const p = new TeamPlay(sized(INNEBANDY, 18, 9), 2, 5);
        p.m.score = [3, 1];
        p.m.p[2]!.x = 4.25;
        const f = readTeam(p.pack(), 6)!;
        expect(f.score).toEqual([3, 1]);
        expect(f.p.length).toBe(6);
        expect(f.p[2]!.x).toBe(4.25);
        expect(f.ctl).toEqual(p.m.ctl);
        expect(readTeam([1, 2, 3], 6)).toBeNull();
    });
    it('moves our own player ahead and the ball with it', () => {
        const p = new TeamPlay(sized(INNEBANDY, 18, 9), 2, 5);
        const v = teamView(6), f = v.read(p.pack());
        f.on[0] = true;
        f.ball.owner = f.ctl[0]!;
        expect(v.led(f, 0)).toEqual([f.ctl[0], BALL]);
        f.on[0] = false;
        expect(v.led(f, 0)).toEqual([]);
    });
    it('follows a match the server plays: our player goes where we steer before the server says so', () => {
        const t = new Table(def, [18, 9], 3);
        t.sit(0, 7, true);
        const fol = new Follower(def, teamView(6), [18, 9]);
        let now = 0;
        // past the face-off
        for (let i = 0; i < 120; i++) t.step();
        t.pad(0, 1, 0, 0, 0);
        fol.press(NO_PAD, now);
        const raw = () => { const n = t.frame().split(',').map(Number); const seats = n[1]!, at = 2 + seats * 2; return { tick: n[0]!, pads: [{ n: n[2]!, held: n[3]! }, { n: n[4]!, held: n[5]! }], state: n.slice(at + 1, at + 1 + n[at]!), told: [] }; };
        for (let i = 0; i < 4; i++) { t.step(); t.step(); now += 33; fol.take(raw(), now); }
        const before = fol.shown(0, now)!;
        const mine = before.ctl[0]!;
        // right, now: the server hasn't heard yet
        const n = fol.press({ mx: 1, my: 0, b: 0 }, now);
        now += 100;
        const ahead = fol.shown(0, now)!;
        expect(ahead.p[mine]!.x).toBeGreaterThan(before.p[mine]!.x + 0.05);
        expect(ahead.p[mine]!.vx).toBeGreaterThan(1.5);
        // the server takes the pad: its frames say the same in the end
        t.pad(0, n, 1, 0, 0);
        for (let i = 0; i < 30; i++) { t.step(); t.step(); now += 33; fol.take(raw(), now); }
        const server = readTeam(raw().state, 6)!;
        const shown = fol.shown(0, now)!;
        expect(Math.abs(shown.p[mine]!.x - server.p[mine]!.x)).toBeLessThan(0.5);
        void A;
    });
});
