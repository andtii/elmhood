import { clamp, gameOver, hud } from './kit.ts';
import { card, cups, rollCard } from './rollCard.ts';
import { DT, NO_PAD, type Game, type GameDef, type Pad } from './types.ts';

// Distances in centimetres. s runs away from the player, h is the bottom of the ball.
export const lip = 205, radius = 6, slope = .2;
export const floor = (s: number) => s < lip ? .0075 * Math.max(0, s - 165) ** 2 : 12 + slope * (s - lip);
export const balls = 9;
const gravity = 600, baseSpeed = 155, speedRange = 225, incline = .6;
export const aimSlope = (aim: number) => aim * .215;
// The ball descends onto the inclined deck after 2 * (incline - slope) * v / gravity.
export function powerAt(s: number) {
    return (Math.sqrt((s - lip) * gravity / (2 * (incline - slope))) - baseSpeed) / speedRange;
}
const targets = [0, 3, 1, 4, 2, 5, 3, 4, 6];
type Cue = 'roll' | 'jump' | 'knock' | 'win' | 'double' | 'miss';

function launch(aim: number, power: number) {
    const v = baseSpeed + power * speedRange;
    return { x: 0, s: 0, h: 0, vx: aimSlope(aim) * v, v, vh: 0, age: 0, done: 0, points: 0, cup: -1 };
}
export class Rullboll implements Game {
    waitForRelease = false;
    score = 0;
    streak = 0;
    get bonus() { return Math.min(4, this.streak) * 25; }
    over = false;
    history: number[] = [];
    aim = 0;
    power = 0;
    charging = false;
    private direction = 1;
    roll: ReturnType<typeof launch> | null = null;
    sound?: (cue: Cue) => void;
    get lit() { return targets[this.history.length - (this.roll?.done ? 1 : 0)] ?? -1; }

    step(p: Pad, hit: Pad) {
        if (this.over) return;
        if (this.waitForRelease) {
            if (p.a || p.up) return;
            this.waitForRelease = false;
        }
        const b = this.roll;
        if (b) {
            if (b.done) {
                b.done += DT;
                if (b.done >= 1.15) {
                    this.roll = null;
                    this.over = this.history.length === balls;
                }
            } else for (let i = 0; i < 4 && !b.done; i++) this.move(b, DT / 4);
            return;
        }
        if (hit.b) this.aim = 0;
        this.aim = clamp(this.aim + (+p.right - +p.left) * DT * (this.charging ? .65 : 1.25), -1, 1);
        if (p.a || p.up) {
            this.charging = true;
            this.power = clamp(this.power + this.direction * DT * .82, 0, 1);
            if (this.power === 1 || !this.power) this.direction *= -1;
        } else if (this.charging) {
            this.roll = launch(this.aim, this.power);
            this.charging = false;
            this.direction = 1;
            this.power = 0;
            this.sound?.('roll');
        }
    }

    private move(b: ReturnType<typeof launch>, dt: number) {
        b.age += dt;
        const before = b.s;
        b.s += b.v * dt;
        b.x += b.vx * dt;
        if (Math.abs(b.x) > 70 - radius) {
            b.x = Math.sign(b.x) * (70 - radius);
            b.vx *= -.65;
            this.sound?.('knock');
        }
        if (before < lip && b.v > 0) {
            b.h = floor(b.s);
            if (b.s >= lip) {
                b.vh = b.v * incline;
                this.sound?.('jump');
            }
            return;
        }
        b.vh -= gravity * dt;
        b.h += b.vh * dt;
        if (b.s > 382) {
            b.s = 382;
            b.v *= -.38;
            this.sound?.('knock');
        }
        if (b.s < lip || b.age > 5) return this.finish(b, -1);
        const height = b.h - floor(b.s);
        if (height > 6) return;
        for (const [i, cup] of cups.entries()) {
            const dx = b.x - cup.x, ds = b.s - cup.s, d = Math.hypot(dx, ds);
            if (d < cup.r - radius * .65 && b.vh <= slope * b.v) return this.finish(b, i);
            // A glancing impact with the raised outside wall deflects a rolling ball.
            const approach = (dx * b.vx + ds * b.v) / d;
            if (height < 4 && d >= cup.r && d < cup.r + radius && approach < 0) {
                b.vx -= 1.5 * approach * dx / d;
                b.v -= 1.5 * approach * ds / d;
                if (approach < -35) this.sound?.('knock');
            }
        }
        if (height <= 0) {
            const impact = slope * b.v - b.vh;
            b.h = floor(b.s);
            if (impact > 25) {
                b.v *= .6;
                b.vx *= .7;
                this.sound?.('knock');
            } else b.v -= gravity * slope * dt;
            b.vh = b.v * slope + Math.max(0, impact) * .24;
        }
    }

    private finish(b: ReturnType<typeof launch>, i: number) {
        const double = i === this.lit;
        b.cup = i;
        const value = cups[i]?.value ?? 10;
        b.points = double ? value * 2 + this.bonus : value;
        this.streak = double ? this.streak + 1 : 0;
        this.score += b.points;
        this.history.push(b.points);
        b.done = DT;
        this.sound?.(double ? 'double' : i < 0 ? 'miss' : 'win');
    }

    bot(): Pad {
        if (this.roll) return NO_PAD;
        const c = cups[this.lit]!;
        const delta = c.x / (aimSlope(1) * c.s) - this.aim;
        return { ...NO_PAD, right: delta > .012, left: delta < -.012,
            a: Math.abs(delta) <= .012 && this.power < powerAt(c.s) };
    }

    draw(g: CanvasRenderingContext2D, t: number) {
        card(g, this.lit);
        const b = this.roll;
        g.fillStyle = '#fff5cb';
        g.beginPath();
        g.arc(120 + (b?.x ?? this.aim * 52), b ? b.s >= lip ? 410 - b.s : 305 - b.s * 100 / lip : 300, radius, 0, 7);
        g.fill();
        g.fillRect(10, 300, 14, -110 * this.power);
        hud(g, this.score, 'Bollar ' + (balls - this.history.length));
        if (this.over) gameOver(g, this.score, t, 'SLUT');
    }
}
export const RULLBOLL: GameDef = {
    ...rollCard, howto: '← → sikta · håll mellanslag / A · släpp vid ★ · Z / B centrera · C kamera', padHow: (k) => `${k.go} siktar · håll ${k.a} · släpp vid ★ · ${k.b} centrerar · ${k.view} kamera`,
    make: () => new Rullboll(),
};
