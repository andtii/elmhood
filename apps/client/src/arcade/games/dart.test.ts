import { describe, expect, it } from 'vitest';
import { CX, CY, Dart, LEVELS, MODES, RB, RING, scoreAt, spotOf, swayOf, SECTORS } from './dart.ts';
import { NO_PAD, type Pad } from './types.ts';

const A: Pad = { ...NO_PAD, a: true };

/** Steps the game with the same pad for every seated seat for n steps (hits on the first step). */
function run(g: Dart, n: number, pads: (Pad | null)[] = [NO_PAD, null, null, null]) {
    for (let i = 0; i < n; i++) g.stepSeats(pads, pads.map((p) => (p && i === 0 ? p : p ? NO_PAD : null)));
}

/** Holds A for `hold` steps and lets go: one dart, for the seat `seat`. */
function throwOne(g: Dart, seat = 0, hold = 20, seats = 1) {
    const pads = (p: Pad) => [0, 1, 2, 3].map((i) => (i < seats ? (i === seat ? p : NO_PAD) : null));
    for (let i = 0; i < hold; i++) g.stepSeats(pads(A), pads(i === 0 ? A : NO_PAD));
    g.stepSeats(pads(NO_PAD), pads(NO_PAD));
}

describe('the board', () => {
    it('scores the bull, the 25, every number and its double and triple', () => {
        expect(scoreAt(CX, CY).points).toBe(50);
        expect(scoreAt(CX, CY - RB * (RING.bull + RING.outer) / 2).points).toBe(25);
        SECTORS.forEach((n) => {
            const [sx, sy] = spotOf(n, 0.35), [tx, ty] = spotOf(n, (RING.tripleIn + RING.tripleOut) / 2), [dx, dy] = spotOf(n, 0.95);
            expect(scoreAt(sx, sy)).toMatchObject({ points: n, mult: 1 });
            expect(scoreAt(tx, ty)).toMatchObject({ points: 3 * n, label: `T${n}` });
            expect(scoreAt(dx, dy)).toMatchObject({ points: 2 * n, label: `D${n}` });
        });
        expect(scoreAt(CX, CY - RB * 1.05).label).toBe('MISS');
    });
    it('the hand is steadiest a moment after A is held, and shakes held too long', () => {
        expect(swayOf(0)).toBe(1);
        expect(swayOf(0.8)).toBeLessThan(0.6);
        expect(swayOf(3)).toBeGreaterThan(1);
    });
});

describe('a game alone', () => {
    it('starts from the menu with A, and a held A from the menu throws no dart', () => {
        const g = new Dart(1);
        run(g, 30);
        g.stepSeats([A, null, null, null], [A, null, null, null]);
        expect(g.phase).toBe('aim');
        expect(g.players).toHaveLength(1);
        for (let i = 0; i < 40; i++) g.stepSeats([A, null, null, null], [NO_PAD, null, null, null]);
        expect(g.phase).toBe('aim');
        expect(g.players[0]!.darts).toBe(0);
    });
    it('three darts make a turn; Poängjakt counts every point', () => {
        const g = new Dart(2);
        run(g, 30); g.stepSeats([A, null, null, null], [A, null, null, null]); g.stepSeats([NO_PAD, null, null, null], [NO_PAD, null, null, null]);
        run(g, 20);
        let sum = 0;
        for (let d = 0; d < 3; d++) {
            throwOne(g);
            run(g, 25);       // it flies and lands
            sum += g.last!.points;
            run(g, 35);
        }
        expect(g.players[0]!.darts).toBe(3);
        expect(g.players[0]!.score).toBe(sum);
        expect(g.score).toBe(sum);
        expect(g.phase).toBe('turn');
    });
    it('the demo player plays a whole Poängjakt through', () => {
        const g = new Dart(3);
        let prev = NO_PAD;
        for (let i = 0; i < 60 * 60 * 5 && !g.over; i++) {
            const p = g.bot();
            g.step(p, { ...NO_PAD, a: p.a && !prev.a, left: p.left && !prev.left, right: p.right && !prev.right, up: p.up && !prev.up, down: p.down && !prev.down });
            prev = p;
        }
        expect(g.over).toBe(true);
        expect(g.round).toBe(8);
        expect(g.players[0]!.darts).toBe(24);
        expect(g.score).toBeGreaterThan(200);
    });
});

describe('modes', () => {
    it('301: going below 0 is too much, the turn ends and what was left stays', () => {
        const g = new Dart(4);
        g.mode = '301'; g.begin();
        const p = g.players[0]!;
        p.score = 10; p.start = 10;
        // a dart in the 20 (single): too much
        (g as unknown as { land(p: unknown): void }).land.call(Object.assign(g, { sx: spotOf(20, 0.35)[0], sy: spotOf(20, 0.35)[1] }), p);
        expect(p.score).toBe(10);
        expect(g.word).toBe('FÖR MYCKET!');
    });
    it('Jorden runt: the number aimed at moves on, a triple by three', () => {
        const g = new Dart(5);
        g.mode = 'runt'; g.begin();
        const p = g.players[0]!;
        const land = (n: number, r: number) => { const [x, y] = spotOf(n, r); g.sx = x; g.sy = y; (g as unknown as { land(p: unknown): void }).land(p); };
        land(1, 0.35); expect(p.score).toBe(2);
        land(5, 0.35); expect(p.score).toBe(2);
        land(2, 0.6); expect(p.score).toBe(5);
    });
    it('the machine throws with the player when asked for, and plays its own turn', () => {
        const g = new Dart(6);
        g.cpu = true; g.begin();
        expect(g.players.map((q) => q.seat)).toEqual([0, -1]);
        g.cur = 1;
        (g as unknown as { startDart(t: boolean): void }).startDart(true);
        run(g, 60 * 6, [NO_PAD, null, null, null]);
        expect(g.players[1]!.darts).toBeGreaterThan(0);
    });
});

describe('more than one at the board', () => {
    it('everyone seated when it starts plays, in turn; a guest sees what the host packs', () => {
        const host = new Dart(7);
        const seats = [NO_PAD, NO_PAD, null, NO_PAD];
        run(host, 30, seats);
        host.stepSeats([A, NO_PAD, null, NO_PAD], [A, NO_PAD, null, NO_PAD]);
        expect(host.players.map((q) => q.seat)).toEqual([0, 1, 3]);
        // the first player throws three darts; then it is the second's turn
        run(host, 20, seats);
        for (let d = 0; d < 3; d++) { throwOne(host, 0, 20, 4); run(host, 60, seats); }
        run(host, 90, seats);
        expect(host.cur).toBe(1);
        // only the player whose turn it is moves the sight
        const ax = host.ax;
        run(host, 30, [{ ...NO_PAD, left: true }, NO_PAD, null, NO_PAD]);
        expect(host.ax).toBe(ax);
        run(host, 30, [NO_PAD, { ...NO_PAD, left: true }, null, NO_PAD]);
        expect(host.ax).toBeLessThan(ax);
        const guest = new Dart(99);
        guest.view = 1;
        guest.unpack(host.pack());
        expect(guest.players.map((q) => q.score)).toEqual(host.players.map((q) => q.score));
        expect(guest.cur).toBe(1);
        expect(guest.ax).toBeCloseTo(host.ax, 0);
    });
    it('a player who gets up has the machine throw for them', () => {
        const g = new Dart(8);
        run(g, 30, [NO_PAD, NO_PAD, null, null]);
        g.stepSeats([A, NO_PAD, null, null], [A, NO_PAD, null, null]);
        g.cur = 1;
        (g as unknown as { startDart(t: boolean): void }).startDart(true);
        run(g, 60 * 6, [NO_PAD, null, null, null]);
        expect(g.players[1]!.away).toBe(true);
        expect(g.players[1]!.darts).toBeGreaterThan(0);
    });
    it('a player who gets up and comes back scores nothing on the top list', () => {
        const g = new Dart(10);
        run(g, 30, [NO_PAD, NO_PAD, null, null]);
        g.stepSeats([A, NO_PAD, null, null], [A, NO_PAD, null, null]);
        g.cur = 1;
        (g as unknown as { startDart(t: boolean): void }).startDart(true);
        run(g, 60 * 6, [NO_PAD, null, null, null]);
        expect(g.players[1]!.helped).toBe(true);
        expect(g.players[0]!.helped).toBe(false);
        g.players[1]!.score = 100;
        expect(g.scoreOf(1)).toBe(0);
        const guest = new Dart(98);
        guest.view = 1;
        guest.unpack(g.pack());
        expect(guest.scoreOf(1)).toBe(0);
        expect(guest.players[1]!.score).toBe(100);
    });
});

describe('a player who does nothing', () => {
    it('a game started and left alone puts nothing on the top list, though the board counts the darts', () => {
        for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
            const g = new Dart(seed);
            run(g, 30);
            g.stepSeats([A, null, null, null], [A, null, null, null]);
            let steps = 0;
            while (!g.over && steps < 60 * 60 * 15) { g.stepSeats([NO_PAD, null, null, null], [NO_PAD, null, null, null]); steps++; }
            expect(g.over).toBe(true);
            expect(g.players[0]!.darts).toBe(24);
            expect(g.players[0]!.score).toBeGreaterThan(0);
            expect(g.scoreOf(0)).toBe(0);
            expect(g.score).toBe(0);
        }
    });
    it('the others wait 15 s once: an idle player stays idle until they touch something', () => {
        const g = new Dart(11);
        run(g, 30, [NO_PAD, NO_PAD, null, null]);
        g.stepSeats([A, NO_PAD, null, null], [A, NO_PAD, null, null]);
        g.stepSeats([NO_PAD, NO_PAD, null, null], [NO_PAD, NO_PAD, null, null]);
        // seat 0 does nothing: its three darts take 15 s and a few, not 45
        let steps = 0;
        while (g.cur === 0 && steps < 60 * 60) { g.stepSeats([NO_PAD, NO_PAD, null, null], [NO_PAD, NO_PAD, null, null]); steps++; }
        expect(g.cur).toBe(1);
        expect(steps / 60).toBeLessThan(15 + 3 * 2.5);
        // seat 1 throws its own three darts
        for (let d = 0; d < 3; d++) { throwOne(g, 1, 20, 2); run(g, 60, [NO_PAD, NO_PAD, null, null]); }
        run(g, 90, [NO_PAD, NO_PAD, null, null]);
        expect(g.cur).toBe(0);
        // still idle: the machine throws for seat 0 at once, without another 15 s
        steps = 0;
        while (g.cur === 0 && steps < 60 * 60) { g.stepSeats([NO_PAD, NO_PAD, null, null], [NO_PAD, NO_PAD, null, null]); steps++; }
        expect(steps / 60).toBeLessThan(3 * 2.5);
        expect(g.players[0]!.helped).toBe(true);
        expect(g.players[1]!.helped).toBe(false);
        // touching something makes it theirs again: the machine no longer throws
        expect(g.cur).toBe(1);
        run(g, 20, [NO_PAD, NO_PAD, null, null]);
        for (let d = 0; d < 3; d++) { throwOne(g, 1, 20, 2); run(g, 60, [NO_PAD, NO_PAD, null, null]); }
        run(g, 90, [NO_PAD, NO_PAD, null, null]);
        expect(g.cur).toBe(0);
        const darts = g.players[0]!.darts;
        g.stepSeats([{ ...NO_PAD, left: true }, NO_PAD, null, null], [{ ...NO_PAD, left: true }, NO_PAD, null, null]);
        run(g, 60 * 5, [NO_PAD, NO_PAD, null, null]);
        expect(g.players[0]!.darts).toBe(darts);
    });
});

function landAt(g: Dart, number: number, radius = .35) {
    [g.sx, g.sy] = spotOf(number, radius);
    g.phase = 'fly'; g.t = .31;
    run(g, 1);
}
describe('extra games at the same board', () => {
    it('a quick guest tap between packets throws just once', () => {
        const g = new Dart(98);
        g.seated[1] = true;
        g.begin();
        g.cur = 1;
        const pads = [NO_PAD, NO_PAD, null, null];
        run(g, 20, pads);
        g.stepSeats(pads, [NO_PAD, A, null, null]);
        run(g, 65, pads);
        expect(g.players[1]!.darts).toBe(1);
        expect(g.stuck).toHaveLength(1);
    });

    it('501 restores the entire turn on a single finish or one left, and accepts a double or bull', () => {
        for (const [left, number, radius, score] of [[20, 20, .35, 40], [21, 20, .35, 41], [20, 10, .95, 0], [50, 25, 0, 0]] as const) {
            const g = new Dart(6);
            g.mode = '501'; g.begin();
            const p = g.players[0]!;
            expect(p.score).toBe(501);
            p.start = p.score = left + 20;
            landAt(g, 20);
            run(g, 32);
            landAt(g, number, radius);
            expect(p.score).toBe(score);
            run(g, 120);
            expect(g.over).toBe(score === 0);
            expect(g.scoreOf(0)).toBe(0);
        }
    });

    it('Halvera counts only the target, halves once on three misses, and ends after bull', () => {
        const g = new Dart(7);
        g.mode = 'halve'; g.begin();
        const p = g.players[0]!;
        for (const [i, number] of [15, 20, 20, 20, 20, 20, 20, 20, 20].entries()) {
            landAt(g, number, i === 6 ? .95 : .35);
            run(g, i === 2 || i === 5 ? 120 : 33);
        }
        // 40 + 15, then 27, then one double 20
        expect(p.score).toBe(67);
        g.round = 9;
        run(g, 90);
        expect(g.over).toBe(true);
        expect(g.scoreOf(0)).toBe(0);
    });

    it('all four seats play a complete match in every mode and agree on the result', () => {
        for (const mode of MODES) {
            const g = new Dart(98), guest = new Dart(12);
            g.seated.fill(true); g.cpu = true; g.mode = mode; g.begin();
            const pads = [NO_PAD, NO_PAD, NO_PAD, NO_PAD];
            for (let i = 0; i < 60000 && !g.over; i++) g.stepSeats(pads, pads);
            expect(g.over).toBe(true);
            expect(g.players).toHaveLength(4);
            expect(g.players.every(p => p.darts > 0)).toBe(true);
            guest.unpack(g.pack());
            expect(guest.mode).toBe(mode);
            expect(guest.winners).toEqual(g.winners);
            expect(guest.players.map(p => p.score)).toEqual(g.players.map(p => p.score));
        }
    });
});

describe('difficulty', () => {
    it('defaults to Club, lets only the host change it, and sends the choice to guests', () => {
        const host = new Dart(5), guest = new Dart(6);
        expect(host.level).toBe('Club');
        const right = { ...NO_PAD, right: true };
        run(host, 1, [{ ...NO_PAD, down: true }, NO_PAD]);
        run(host, 1, [NO_PAD, right]);
        expect(host.level).toBe('Club');
        run(host, 1, [right, NO_PAD]);
        guest.unpack(host.pack());
        expect(guest.level).toBe('Pro');
        run(host, 1, [A, NO_PAD]);
        run(host, 1, [right, NO_PAD]);
        guest.unpack(host.pack());
        expect(guest.rings).toEqual(host.rings);
        expect(guest.level).toBe('Pro');
        expect(guest.players).toHaveLength(2);
    });

    it('shortens the release window and increases visible sway without changing the controls', () => {
        const g = new Dart(1);
        const widths = [], radii = [];
        for (const level of LEVELS) {
            g.level = level;
            g.held = g.settings.steady;
            expect(g.release).toBe('steady');
            radii.push(g.swayRadius);
            widths.push(Math.round(1000 * (g.settings.shake - g.held)));
            g.held = g.settings.shake;
            expect(g.release).toBe('late');
        }
        expect(widths).toEqual([750, 400, 200]);
        expect(radii[0]).toBeLessThan(radii[1]!);
        expect(radii[1]).toBeLessThan(radii[2]!);
    });

    it('scores narrower doubles and triples and aims the computer at the actual ring', () => {
        const g = new Dart(5);
        g.mode = '501'; g.begin();
        const p = g.players[0]!;
        for (const level of LEVELS) {
            g.level = level;
            p.score = 40;
            expect(scoreAt(...g.target(p), g.rings).label).toBe('D20');
            expect(g.pressure).toBe(level === 'Pro');
            p.score = 41;
            expect(g.pressure).toBe(false);
            expect(scoreAt(...spotOf(20, .92), g.rings).mult).toBe(level === 'Casual' ? 2 : 1);
            expect(scoreAt(...spotOf(20, .575), g.rings).mult).toBe(level === 'Pro' ? 1 : 3);
            p.score = 501;
            expect(scoreAt(...g.target(p), g.rings).label).toBe('T20');
        }
    });
});
