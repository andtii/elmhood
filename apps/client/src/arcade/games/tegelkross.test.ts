import { expect, it } from 'vitest';
import { BH, BW, PAD_Y, R, Tegelkross } from './tegelkross.ts';
import { NO_PAD } from './types.ts';

function play() {
    const g = new Tegelkross(42);
    g.step(NO_PAD, { ...NO_PAD, a: true });
    return g;
}

function strike(g: Tegelkross, kind: string) {
    const b = g.bricks.find(stone => stone.kind === kind)!;
    g.balls = [{ x: b.x + BW/2, y: b.y + BH + R + .1, vx: 0, vy: -g.speed }];
    g.step(NO_PAD, NO_PAD);
}

it('splits gold, losing a life only after the last ball falls', () => {
    const g = play();
    g.bricks = g.bricks.filter(b => b.kind === '*' || b.y === 38);
    strike(g,'*');
    expect(g.balls).toHaveLength(3);
    g.balls[0]!.y = 330;
    g.step(NO_PAD, NO_PAD);
    expect(g.lives).toBe(3);
    for (const b of g.balls) b.y = 330;
    g.step(NO_PAD, NO_PAD);
    expect(g.lives).toBe(2);
    expect(g.stuck).toBe(true);
});

it('catches a widening pickup and returns to normal width', () => {
    const g = play();
    g.bricks = g.bricks.filter(b => b.kind === '+' || b.y === 38);
    strike(g,'+');
    expect(g.drops).toHaveLength(1);
    Object.assign(g.drops[0]!, { x: g.px, y: PAD_Y - 5 });
    g.step(NO_PAD, NO_PAD);
    expect(g.width).toBe(78);
    g.wide = 1;
    g.step(NO_PAD, NO_PAD);
    expect(g.width).toBe(48);
});

it('a full charge pierces armour without reflecting or recharging', () => {
    const g = play();
    g.charge = 8;
    g.step(NO_PAD,{ ...NO_PAD, b: true });
    g.bricks = g.bricks.filter(b => b.hp === 2);
    const n = g.bricks.length;
    strike(g,'#');
    expect(g.bricks.length).toBe(n - 1);
    expect(g.balls[0]!.vy).toBeLessThan(0);
    expect(g.charge).toBe(0);
});

it('rebuilds each wall with a fresh serve, a bounded speed and at most five lives', () => {
    const g = play();
    const seen = new Set<number>();
    for (let i=0;i<20;i++) {
        seen.add(g.stage);
        expect(g.bricks.some(b => b.kind === '*')).toBe(true);
        g.stuck = false;
        g.bricks = [{x: 80,y: 60,hp: 1,colour: '#fff',kind: '#'}];
        strike(g,'#');
        expect(g.stuck).toBe(true);
        expect(g.level).toBe(i+2);
    }
    expect(seen.size).toBe(5);
    expect(g.lives).toBe(5);
    expect(g.speed).toBe(290);
});

it('rewards a timed return once, with a cooldown between attempts', () => {
    const g = play();
    g.balls = [{ x: g.px, y: PAD_Y-R-1, vx: 0, vy: g.speed }];
    g.step(NO_PAD,{ ...NO_PAD, a: true });
    expect(g.charge).toBe(2);
    expect(g.balls[0]!.vy).toBeLessThan(0);
    g.step(NO_PAD,{ ...NO_PAD, a: true });
    expect(g.parry).toBe(0);
});
