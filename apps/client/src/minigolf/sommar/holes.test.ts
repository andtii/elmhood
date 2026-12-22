import { describe, expect, it } from 'vitest';
import { edges } from '../holes/check.ts';
import { clockOn, moverAt, onLane, shoot, speedOf } from '../sim.ts';
import { solve } from '../solve.ts';
import { address, heightOf, ringsOf } from './floor.ts';
import { LAKE, MILL, MOOSE, RAIL_LENGTH, railAt, SOMMAR, trainAt } from './holes.ts';

const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe('the lake', () => {
    const h = SOMMAR[5]!, { ferry } = LAKE;
    it('lets the ball over on the ferry, and into the water without it', () => {
        expect(shoot(h, 0, 4, 0, 2.2, 0.5).water).toBe(false); expect(shoot(h, 0, 4, 0, 2.2, 0.5).y).toBeGreaterThan(LAKE.over);
        expect(shoot(h, 0, 4, 0, 2.2, ferry.on + 1).water).toBe(true);
    });
    it('takes whoever strikes just as the lamp goes green, with the strength suggested, over', () => {
        const { aim, power } = address(h, ...h.tee);
        for (let t = 0; t < 0.6; t += 0.02) expect(shoot(h, ...h.tee, aim, speedOf(power), t).water, `at ${t}`).toBe(false);
    });
    it('leaves no ball behind on the ferry', () => {
        const rnd = random(9); for (let i = 0; i < 400; i++) { const s = shoot(h, 0, 4, (rnd() - 0.5) * 0.6, 0.5 + rnd() * 3, rnd() * 12); if (!s.water) expect(s.y < LAKE.gap || s.y > LAKE.over, `it lies at ${s.y}`).toBe(true); }
    });
    it('carries the ball to the side on a rocking jetty', () => {
        const a = shoot(h, 0, 3, 0, 1.2, 0).x, b = shoot(h, 0, 3, 0, 1.2, 2).x; expect(a).toBeGreaterThan(0.03); expect(b).toBeLessThan(-0.03);
    });
});

describe('the sawmill', () => {
    const h = SOMMAR[6]!;
    it('stops the ball with a paddle that is down, and lets it in under the wheel between two', () => {
        expect(shoot(h, 0, 1.6, 0, 2.6, 0.4).events[0]!.k).toBe('mover'); expect(shoot(h, 0, 1.6, 0, 2.6, 2.6).events.some((e) => e.k === 'mover')).toBe(false); expect(shoot(h, 0, 1.6, 0, 2.6, 2.6).y).toBeGreaterThan(4);
    });
    it('carries the ball to the right and then to the left', () => {
        expect(shoot(h, 0, 4.2, 0, 1.1, 3).x).toBeGreaterThan(0.1); expect(shoot(h, 0, 5.7, 0, 1.1, 3).x).toBeLessThan(-0.1);
    });
    it('turns its wheel as fast as its paddles sweep the lane', () => { expect((2 * MILL.reach) / MILL.on).toBeCloseTo((2 * Math.PI * MILL.r) / (4 * MILL.period), 1); });
});

describe('the moose', () => {
    const h = SOMMAR[7]!;
    it('sends the ball off to the left and round while it grazes, and lets it straight on with its head up', () => {
        const down = shoot(h, ...h.tee, 0, 3.8, 0), up = shoot(h, ...h.tee, 0, 3.8, MOOSE.on + 0.5);
        expect(Math.min(...down.path.map((p) => p.x))).toBeLessThan(-1.5); expect(down.events.some((e) => e.k === 'mover')).toBe(true);
        expect(Math.min(...up.path.map((p) => p.x))).toBeGreaterThan(-0.1); expect(up.y).toBeGreaterThan(8);
    });
});

describe('the volcano', () => {
    const h = SOMMAR[8]!;
    it('takes the ball down through its crater by the tube whose turn it is, and lets it out by the green', () => {
        const from = (t: number) => { const s = shoot(h, h.cup[0], 3.7, 0, 1.2, t), off = s.events.find((e) => e.k === 'off')!; expect(off.y).toBeGreaterThan(6.8); return off.x; }, xs = [0.1, 3.1, 6.1].map(from);
        expect(new Set(xs.map((x) => x.toFixed(2))).size).toBe(3);
    });
    it('can be climbed in one putt, and never throws the ball off its lane', () => {
        let there = 0; for (let i = 0; i < 40; i++) { const s = shoot(h, ...h.tee, (i % 5 - 2) * 0.02, 5 + (i % 8) * 0.2, i); expect(s.water).toBe(false); if (s.events.some((e) => e.k === 'ride')) there++; } expect(there).toBeGreaterThan(5);
    });
});

describe('the summer course', () => {
    it('has its train on the rails where the ball meets it', () => {
        const h = SOMMAR[0]!, train = h.movers!.find((m) => m.look === 'train')!, bars = h.movers!.filter((m) => m.look === 'boom');
        let seen = 0;
        for (let t = 0; t < 48; t += 0.05) {
            const c = moverAt(train, t), r = railAt(trainAt(t));
            if (!c) { expect(Math.abs(r.x) < 1.6 && r.y === 5, `at ${t} the train is on the lane unseen by the ball`).toBe(false); continue; }
            seen++;
            expect(r.x).toBeCloseTo((c[0]! + c[2]!) / 2, 1); expect(r.y).toBeCloseTo(c[1]!, 6);
            // over the lane only behind the bars
            if (c[0]! < 0.7 && c[2]! > -0.7) for (const b of bars) expect(moverAt(b, t), `bars at ${t}`).not.toBeNull();
        }
        expect(seen).toBeGreaterThan(20);
        const a = railAt(RAIL_LENGTH - 1e-6), b = railAt(0); expect(a.x).toBeCloseTo(b.x, 4); expect(a.y).toBeCloseTo(b.y, 4);
    });

    for (const h of SOMMAR) describe(`hole ${h.n}, ${h.name}`, () => {
        it('lies within what the server takes, tee and cup on it, no slope too steep to stand a ball at the tee', () => {
            for (const p of [h.tee, h.cup]) expect(onLane(h, ...p)).toBe(true);
            for (const r of ringsOf(h)) for (const [x, y] of r) { expect(Math.abs(x)).toBeLessThan(10); expect(y).toBeGreaterThanOrEqual(-1.9); expect(y).toBeLessThan(19.9); }
        });
        it('has its floors open into each other', () => expect(edges(h)).toEqual([]));
        it('keeps every ball on the lane and lets it come to rest', () => {
            const rnd = random(5);
            for (let i = 0; i < 250; i++) {
                const s = shoot(h, h.tee[0], h.tee[1], rnd() * 2 * Math.PI, speedOf(rnd()), rnd() * 60);
                if (!s.water) expect(onLane(h, s.x, s.y, s.s)).toBe(true);
                expect(s.time).toBeLessThan(30);
                expect(Number.isFinite(heightOf(h, s.x, s.y))).toBe(true);
            }
        });
        it('can be played through within par', () => { expect(solve(h, 8, h.par)).not.toBeNull(); }, 60000);
        // a child of eight: aims within some five degrees, hits up to a quarter too hard or too soft, waits for the bars
        it('is easy enough for a child', () => {
            const rnd = random(77), rounds = 200; let sum = 0, up = 0;
            const bell = () => rnd() + rnd() + rnd() - 1.5;
            for (let i = 0; i < rounds; i++) {
                let [x, y] = h.tee, lies = 0, n = 0, t = rnd() * 100, holed = false;
                while (!holed && n < 7) {
                    while (h.movers?.some((m) => (m.look === 'boom' || m.look === 'doors' || m.look === 'flower') && (moverAt(m, t) || moverAt(m, t + 2.5)) || (m.look === 'paddle' && y < MILL.y && [0.5, 1, 1.5].some((d) => moverAt(m, t + d))))) t += 0.25;
                    while (h.decks!.some((d) => !(clockOn(d.clock, t) && clockOn(d.clock, t + 2.5)))) t += 0.5;
                    const { aim, power } = address(h, x, y, lies), s = shoot(h, x, y, aim + bell() * 0.08, speedOf(Math.min(1, power * (1.05 + bell() * 0.25))), t, lies);
                    n++; t += s.time + 2; if (s.water) n++; else { x = s.x; y = s.y; lies = s.s; } holed = s.holed;
                }
                sum += n; if (!holed) up++;
            }
            console.log(`hole ${h.n}: a child needs ${(sum / rounds).toFixed(2)} strokes, picks the ball up ${((up / rounds) * 100).toFixed(1)} % of the time`);
            expect(sum / rounds).toBeLessThan(h.par + 1.8); expect(up / rounds).toBeLessThan(0.03);
        });
    });
});

describe('the strength the game suggests', () => {
    it.each(SOMMAR.map((h, i) => [i + 1, h] as const))('never leaves the ball below a slope for ever, hole %i', (_, h) => {
        for (let r = 0; r < 60; r++) {
            let [x, y] = h.tee, lies = 0, strokes = 0, holed = false;
            // whoever only presses the button, whenever; a splash doesn't count, for that is a matter of when
            for (let k = 0; k < 40 && strokes < 10 && !holed; k++) { const s = address(h, x, y, lies), shot = shoot(h, x, y, s.aim, speedOf(s.power), 24 * ((r * 0.618 + k * 0.377) % 1), lies); if (shot.water) continue; strokes++; x = shot.x; y = shot.y; lies = shot.s; holed = shot.holed; }
            expect(holed).toBe(true);
        }
    });
    it.each(SOMMAR.map((h, i) => [i + 1, h] as const))('leaves something to add on the tee: nobody gets a hole in one by the button alone, hole %i', (_, h) => {
        let aces = 0; for (let i = 0; i < 48; i++) { const s = address(h, ...h.tee); if (shoot(h, ...h.tee, s.aim, speedOf(s.power), i * 0.5).holed) aces++; }
        console.log(`hole ${h.n}: ${aces} of 48 by the button alone`);
        expect(aces).toBeLessThan(5);
    });
});
