import { expect, it } from 'vitest';
import { A, B, INNEBANDY, lead, newMatch, step } from '@elmhood/sports';
import { NO_PAD } from '@elmhood/gamekit';

function draw() {
    const m = newMatch({ ...INNEBANDY, len: 18, wid: 9 }, 6);
    m.phase = 'play';
    Object.assign(m.ball, { x: -.55, y: 0, owner: 0, h: 0 });
    return m;
}

it('redirects on the first step of possession with pass held', () => {
    const m = draw();
    m.ball.owner = -1;
    const pass = { ...NO_PAD, b: B };
    step(m, [pass], 1 / 60);
    expect(m.ball.owner).toBe(0);
    step(m, [pass], 1 / 60);
    expect(m.events.some(e => e.k === 'pass')).toBe(true);
    expect(m.ball.h).toBe(0);
    expect(Math.hypot(m.ball.vx, m.ball.vy)).toBeGreaterThan(10);
});

it('predicts a drag and lifted release with one button', () => {
    const server = draw(), local = draw();
    // Isolate the release from a press at the centre draw.
    for (const match of [server, local]) for (const p of match.p) if (p.team === 1) p.x = 6;
    local.on[0] = true;
    for (let i = 0; i < 26; i++) {
        const pad = { ...NO_PAD, b: A };
        step(server, [pad], 1 / 60);
        lead(local, 0, pad, 1 / 60);
    }
    expect(server.ball.x - server.p[0]!.x).toBeLessThan(.4);
    step(server, [NO_PAD], 1 / 60);
    lead(local, 0, NO_PAD, 1 / 60);
    expect(server.ball.vh).toBeGreaterThan(4);
    expect(server.ball.vx).toBeCloseTo(local.ball.vx);
    expect(server.ball.vh).toBeCloseTo(local.ball.vh);
});

it('returns a low shot off the boards at playable speed', () => {
    const m = draw();
    Object.assign(m.ball, { owner: -1, x: 0, y: 4.4, vy: 12 });
    step(m, [], 1 / 60);
    expect(m.ball.vy).toBeLessThan(-9);
    expect(m.events.some(e => e.k === 'board')).toBe(true);
});

it('does not replace a released shot with a pass on the same step', () => {
    const m = draw();
    step(m, [{ ...NO_PAD, b: A }], 1 / 60);
    step(m, [{ ...NO_PAD, b: B }], 1 / 60);
    expect(m.events.map(e => e.k)).toEqual(['shot']);
});
