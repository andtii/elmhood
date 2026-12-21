// Fixed-step rules. x runs across the bridge, y from the far wall towards the player.
import { clamp, clear, gameOver, hud, rng } from './kit.ts';
import { DT, GW, NO_PAD, type Game, type GameDef, type Pad } from './types.ts';
import { tegelCard } from './tegelCard.ts';

export const BW = 27, BH = 13, PAD_Y = 285, R = 4, ROOF = 22;
export const names = ['Porten', 'Tvillingtornen', 'Eldfågeln', 'Kronan', 'Masugnen'];
const walls = [
    ['#..##..#','##.##.##','########','##+##+##','###..###','#......#'],
    ['##....##','###..###','#*#..#*#','###..###','#+####+#','###..###','##....##'],
    ['...##...','#..##..#','##.++.##','##*##*##','.######.','..####..','..#..#..','.#....#.'],
    ['#..##..#','#..**..#','##.##.##','########','.+####+.','.######.','.######.'],
    ['.######.','##*##*##','##....##','##.++.##','##.##.##','##....##','###**###','.######.'],
];
type Ball = { x: number; y: number; vx: number; vy: number };
export type Brick = { x: number; y: number; hp: number; kind: string; colour: string };
export type Burst = { x: number; y: number; colour: string; kind: string; chain: number };
const gold = '#ffb21f', aqua = '#43efcf', cream = '#fff6db';
export const tint = (b: Brick) => b.hp > 1 ? '#747fa1' : b.colour;

export class Tegelkross implements Game {
    score = 0;
    over = false;
    lives = 3;
    level = 1;
    px = GW / 2;
    balls: Ball[] = [];
    bricks: Brick[] = [];
    drops: { x: number; y: number }[] = [];
    stuck = true;
    chain = 0;
    parry = 0;
    cooldown = 0;
    charge = 0;
    fire = 0;
    wide = 0;
    tick = 0;
    notice = '';
    until = 0;
    onBurst?: (e: Burst) => void;
    private random: () => number;
    constructor(seed: number) { this.random = rng(seed); this.wall(); }

    get stage() { return (this.level - 1) % walls.length; }
    get speed() { return Math.min(290, 173 + this.level * 12); }
    get width() { return this.wide ? 78 : 48; }
    get aim() { return .75 * Math.sin(this.tick * .035); }
    private say(s: string) { this.notice = s; this.until = this.tick + 85; }
    private burst(x: number, y: number, colour: string, kind: string) {
        this.onBurst?.({ x, y, colour, kind, chain: this.chain });
    }
    private serve() {
        this.fire = this.chain = this.parry = this.cooldown = 0;
        this.stuck = true;
        this.balls = [{ x: this.px, y: PAD_Y - R, vx: 0, vy: 0 }];
    }
    private wall() {
        this.bricks = [];
        this.drops = [];
        const colours = ['#ea4740','#ff7840','#ffc287','#1ea5a8','#126e91'];
        walls[this.stage]!.forEach((row, i) => {
            const split = Math.floor(this.random() * 8);
            for (let j = 0; j < row.length; j++) {
                let kind = row[j]!;
                if (kind === '.') continue;
                if (kind === '#' && j === split && i % 3 === 1) kind = '*';
                const hp = kind === '#' && (i === 0 || (this.level > 2 && i === 2)) ? 2 : 1;
                const colour = kind === '*' ? gold : kind === '+' ? aqua : colours[(i + this.stage) % colours.length]!;
                this.bricks.push({ x: 5 + j * 29, y: 38 + i * 16, hp, colour, kind });
            }
        });
        // Even a sparse wall always offers a split.
        if (!this.bricks.some(b => b.kind === '*')) {
            Object.assign(this.bricks[12]!, { kind: '*', colour: gold, hp: 1 });
        }
        this.serve();
    }

    step(pad: Pad, hit: Pad) {
        if (this.over) return;
        this.tick++;
        if (this.wide) this.wide--;
        if (this.fire) this.fire--;
        const dir = Number(pad.right) - Number(pad.left);
        this.px = clamp(this.px + dir * 320 * DT, this.width / 2, GW - this.width / 2);
        for (const d of this.drops) {
            d.y += 108 * DT;
            if (Math.abs(d.y - PAD_Y) < 6 && Math.abs(d.x - this.px) <= this.width / 2 + 5) {
                this.wide = 720;
                this.px = clamp(this.px, this.width / 2, GW - this.width / 2);
                this.say('BRED SLÄDE');
                this.burst(d.x, d.y, aqua, 'wide');
                d.y = 330;
            }
        }
        this.drops = this.drops.filter(d => d.y < 315);
        if (this.stuck) {
            const b = this.balls[0]!;
            b.x = this.px;
            if (hit.a || hit.up || pad.up) {
                this.stuck = false;
                this.aimBall(b, this.aim);
                this.burst(b.x, b.y, cream, 'launch');
            }
            return;
        }
        if (this.parry) this.parry--;
        if (this.cooldown) this.cooldown--;
        if (hit.a && !this.cooldown && !this.fire) {
            this.parry = 14;
            this.cooldown = 46;
        }
        if (hit.b && this.charge >= 8 && !this.fire) {
            this.charge = 0;
            this.fire = 205;
            this.say('ELDKLOT');
            this.burst(this.px, PAD_Y, gold, 'fire');
        }
        // Split balls start on the next tick. Travel at most half a radius per substep.
        const count = this.balls.length;
        for (let i = 0; i < count; i++) {
            for (let s = 0; s < 3; s++) this.move(this.balls[i]!, DT / 3);
        }
        this.balls = this.balls.filter(b => b.y < 315);
        if (!this.bricks.length) {
            this.score += 250;
            this.level++;
            this.lives = Math.min(5, this.lives + 1);
            this.wall();
            this.say('MUR RIVEN  +250');
            this.burst(120, 110, gold, 'clear');
        } else if (!this.balls.length) {
            this.lives--;
            this.burst(this.px, PAD_Y, '#ff423d', 'lost');
            if (!this.lives) this.over = true;
            else { this.serve(); this.say('NYTT KLOT'); }
        }
    }

    private aimBall(b: Ball, a: number) {
        b.vx = Math.sin(a) * this.speed;
        b.vy = -Math.cos(a) * this.speed;
    }

    private move(b: Ball, dt: number) {
        const oldY = b.y;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < R || b.x > GW - R) {
            b.x = clamp(b.x, R, GW - R);
            b.vx *= -1;
            this.burst(b.x, b.y, aqua, 'rail');
        }
        if (b.y < ROOF + R) { b.y = ROOF + R; b.vy = Math.abs(b.vy); }
        if (oldY <= PAD_Y - R && b.y >= PAD_Y - R && Math.abs(b.x - this.px) <= this.width / 2 + R) {
            const k = clamp((b.x - this.px) / (this.width / 2), -1, 1);
            // A centred return homes in on the last few stones.
            const target = this.bricks.length <= 3 && Math.abs(k) < .5 && this.bricks[0];
            const angle = target ? Math.atan2(target.x + BW / 2 - b.x, b.y - target.y - BH / 2) : k * 1.08;
            this.aimBall(b, !target && Math.abs(angle) < .06 ? .09 : angle);
            b.y = PAD_Y - R;
            this.chain = 0;
            if (this.parry && !this.fire) {
                this.parry = 0;
                this.charge = Math.min(8, this.charge + 2);
                this.say('PERFEKT  +2 ◆');
                this.burst(b.x, b.y, aqua, 'perfect');
            } else this.burst(b.x, b.y, cream, 'catch');
        }
        for (const br of this.bricks) {
            const x = b.x - br.x - BW / 2, y = b.y - br.y - BH / 2;
            const dx = BW / 2 + R - Math.abs(x), dy = BH / 2 + R - Math.abs(y);
            if (dx <= 0 || dy <= 0) continue;
            if (!this.fire) {
                if (dx < dy) { b.x += Math.sign(x) * dx; b.vx = Math.sign(x) * Math.abs(b.vx); }
                else { b.y += Math.sign(y) * dy; b.vy = Math.sign(y) * Math.abs(b.vy); }
            }
            const colour = tint(br);
            br.hp -= this.fire ? 2 : 1;
            this.chain++;
            this.score += 10 + Math.min(5, this.chain - 1) * 2;
            if (!this.fire) this.charge = Math.min(8, this.charge + 1);
            const cx = br.x + BW / 2, cy = br.y + BH / 2;
            this.burst(cx, cy, colour, br.hp > 0 ? 'crack' : br.kind);
            if (br.hp <= 0) {
                this.bricks.splice(this.bricks.indexOf(br), 1);
                if (br.kind === '+') this.drops.push({ x: cx, y: cy });
                if (br.kind === '*') {
                    this.say('FLERKLOT');
                    for (const delta of [-.51, .51]) {
                        if (this.balls.length >= 5) break;
                        const copy = { ...b };
                        this.aimBall(copy, clamp(Math.atan2(b.vx, Math.abs(b.vy)) + delta, -1.12, 1.12));
                        if (b.vy > 0) copy.vy *= -1;
                        this.balls.push(copy);
                    }
                }
            }
            break;
        }
    }

    bot(): Pad {
        const pad = { ...NO_PAD };
        if (this.stuck) { pad.up = true; return pad; }
        pad.b = this.charge === 8;
        let b = this.balls[0];
        for (const q of this.balls) {
            if (q.vy > 0 && (!b || b.vy <= 0 || q.y > b.y)) b = q;
        }
        if (b) {
            const want = b.x + Math.sin(this.tick * .04) * 10;
            pad.left = want < this.px - 3;
            pad.right = want > this.px + 3;
        }
        return pad;
    }

    // WebGL unavailable.
    draw(g: CanvasRenderingContext2D, t: number) {
        clear(g, '#13283e');
        for (const br of this.bricks) {
            g.fillStyle = tint(br); g.fillRect(br.x, br.y, BW, BH);
            if (br.kind !== '#') { g.fillStyle = '#13283e'; g.fillText(br.kind, br.x + 10, br.y + 10); }
        }
        g.fillStyle = aqua;
        for (const d of this.drops) g.fillRect(d.x - 6, d.y - 3, 12, 6);
        g.fillRect(this.px - this.width / 2, PAD_Y, this.width, 7);
        g.fillStyle = this.fire ? gold : cream;
        for (const b of this.balls) { g.beginPath(); g.arc(b.x, b.y, R, 0, 7); g.fill(); }
        hud(g, this.score, '●'.repeat(this.lives) + '  B ' + this.charge + '/8', gold);
        if (this.over) gameOver(g, this.score, t);
    }
}

export const TEGELKROSS: GameDef = { ...tegelCard, make: seed => new Tegelkross(seed) };
