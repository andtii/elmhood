import { describe, expect, it } from 'vitest';
import type { Hole, Shape } from './course.ts';
import { docked, heightOf, moverAt, onLane, shoot, speedOf, V_MAX } from './sim.ts';
import { solve } from './solve.ts';
import { setup } from './putting.ts';
import { LAKE, RAIL_LENGTH, railAt, SOMMAR, trainAt } from './holes.ts';

const lane = (land: Shape[], more: Partial<Hole> = {}): Hole => ({ n: 0, name: 't', theme: 't', par: 2, rings: [[[-0.5, 0], [0.5, 0], [0.5, 9], [-0.5, 9]]], land, tee: [0, 0.5], cup: [0.3, 8.8], line: [[0, 0.5], [0, 8]], ...more });
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe('the ball on hilly ground', () => {
    const rise = lane([{ k: 'rise', from: [0, 2], to: [0, 4], h: 0.3 }]);
    it('gets up a slope only fast enough, and rolls back down it otherwise', () => {
        expect(shoot(rise, 0, 0.5, 0, 1.8, 0).y).toBeLessThan(2.3);
        expect(shoot(rise, 0, 0.5, 0, 3.6, 0).y).toBeGreaterThan(4);
    });
    it('goes further downhill than on level ground', () => {
        const down = lane([{ k: 'rise', from: [0, 1], to: [0, 3], h: -0.15 }]);
        expect(shoot(down, 0, 0.5, 0, 1.8, 0).y).toBeGreaterThan(shoot(lane([]), 0, 0.5, 0, 1.8, 0).y + 1);
    });
    it('neither wins nor loses speed over a back it rolls over, but for the felt', () => {
        const v = 2.4, over = shoot(lane([{ k: 'ridge', from: [0, 1], to: [0, 4], h: 0.1 }]), 0, 0.5, 0, v, 0), level = shoot(lane([]), 0, 0.5, 0, v, 0);
        expect(Math.abs(over.y - level.y)).toBeLessThan(0.1);
    });
    it('flies over a sharp crest when it is fast, and hugs it when it is slow', () => {
        const crest = lane([{ k: 'ridge', from: [0, 1.5], to: [0, 2.5], h: 0.12 }]);
        expect(shoot(crest, 0, 0.5, 0, 5, 0).path.some((p) => (p.up ?? 0) > 0.03)).toBe(true);
        expect(shoot(crest, 0, 0.5, 0, 1.75, 0).path.every((p) => (p.up ?? 0) < 0.01)).toBe(true);
    });
    it('falls off a ledge as long as gravity says, bounces, and lies on the ground below', () => {
        const h = lane([{ k: 'ledge', y: 2, h: 0.4 }]), s = shoot(h, 0, 0.5, 0, 2.5, 0);
        const off = s.path.find((p) => p.y > 2)!, down = s.events.find((e) => e.k === 'land')!;
        expect(down.t - off.t).toBeGreaterThan(0.24); expect(down.t - off.t).toBeLessThan(0.32);   // √(2 · 0.4 / 9.81) = 0.286 s
        expect(s.y).toBeGreaterThan(2.3); expect(s.path.at(-1)!.up ?? 0).toBeLessThan(0.002);
        expect(s.path.every((p) => (p.up ?? 0) >= 0)).toBe(true);
    });
    it('cannot get up a ledge: it bounces off it', () => {
        const h = lane([{ k: 'ledge', y: 2, h: 0.4 }]);
        for (const v of [1, 3, V_MAX]) { const s = shoot(h, 0, 5, Math.PI, v, 0); expect(s.y).toBeGreaterThan(2); }
    });
    it('is led towards the middle by a trough', () => {
        const t = shoot(lane([{ k: 'trough', x: 0, w: 0.5, y0: 0, y1: 9, h: 0.05 }]), 0.3, 1.2, 0, 2.2, 0);
        expect(Math.abs(t.x)).toBeLessThan(0.28);
    });
});

describe('the lake', () => {
    const h = SOMMAR[5]!, { ferry } = LAKE;
    it('lets the ball over on the ferry, and into the water without it', () => {
        expect(shoot(h, 0, 4, 0, 2.2, 0.5).water).toBe(false); expect(shoot(h, 0, 4, 0, 2.2, 0.5).y).toBeGreaterThan(LAKE.over);
        expect(shoot(h, 0, 4, 0, 2.2, ferry.on + 1).water).toBe(true);
    });
    it('leaves no ball behind on the ferry', () => {
        const rnd = random(9); for (let i = 0; i < 400; i++) { const s = shoot(h, 0, 4, (rnd() - 0.5) * 0.6, 0.5 + rnd() * 3, rnd() * 12); if (!s.water) expect(s.y < LAKE.gap || s.y > LAKE.over, `it lies at ${s.y}`).toBe(true); }
    });
    it('carries the ball to the side on a rocking jetty', () => {
        const a = shoot(h, 0, 3, 0, 1.2, 0).x, b = shoot(h, 0, 3, 0, 1.2, 2).x; expect(a).toBeGreaterThan(0.03); expect(b).toBeLessThan(-0.03);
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
            for (const r of h.rings) for (const [x, y] of r) { expect(Math.abs(x)).toBeLessThan(10); expect(y).toBeGreaterThanOrEqual(-1.9); expect(y).toBeLessThan(19.9); }
        });
        it('keeps every ball on the lane and lets it come to rest', () => {
            const rnd = random(5);
            for (let i = 0; i < 250; i++) {
                const s = shoot(h, h.tee[0], h.tee[1], rnd() * 2 * Math.PI, speedOf(rnd()), rnd() * 60);
                if (!s.water) expect(onLane(h, s.x, s.y)).toBe(true);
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
                let [x, y] = h.tee, n = 0, t = rnd() * 100, holed = false;
                while (!holed && n < 7) {
                    while (h.movers?.some((m) => (m.look === 'boom' || m.look === 'doors' || m.look === 'flower') && (moverAt(m, t) || moverAt(m, t + 2.5)))) t += 0.5;
                    while (h.zones?.some((z) => z.k === 'water' && z.ferry && !(docked(z.ferry, t) && docked(z.ferry, t + 2.5)))) t += 0.5;
                    const { aim, power } = setup(h, x, y), s = shoot(h, x, y, aim + bell() * 0.08, speedOf(Math.min(1, power * (1.05 + bell() * 0.25))), t);
                    n++; t += s.time + 2; if (s.water) n++; else { x = s.x; y = s.y; } holed = s.holed;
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
            let [x, y] = h.tee, strokes = 0, holed = false;
            // whoever only presses the button, whenever; a splash doesn't count, for that is a matter of when
            for (let k = 0; k < 40 && strokes < 10 && !holed; k++) { const s = setup(h, x, y), shot = shoot(h, x, y, s.aim, speedOf(s.power), 24 * ((r * 0.618 + k * 0.377) % 1)); if (shot.water) continue; strokes++; x = shot.x; y = shot.y; holed = shot.holed; }
            expect(holed).toBe(true);
        }
    });
});
