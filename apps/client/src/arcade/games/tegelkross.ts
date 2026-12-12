// Tegelkross: knock the old stall wall down brick by brick. A paddle (left, right), a ball;
// pink bricks take two hits, gold ones split the ball in three. Three balls; a cleared wall
// comes back faster.
import { clamp, clear, gameOver, hud, NEON, rng } from './kit.ts';
import { DT, GH, GW, NO_PAD, type Game, type GameDef, type Pad } from './types.ts';

type Ball = { x: number; y: number; vx: number; vy: number };
type Brick = { x: number; y: number; hp: number; gold: boolean };

const COLS = 8, ROWS = 7, BW = 28, BH = 11, TOP = 40, PAD_Y = GH - 26, PAD_W = 40, R = 3.5;

export class Tegelkross implements Game {
    score = 0;
    over = false;
    lives = 3;
    level = 1;
    px = GW / 2;
    balls: Ball[] = [];
    bricks: Brick[] = [];
    stuck = true;    // the ball rests on the paddle until A
    private r: () => number;
    constructor(seed: number) { this.r = rng(seed); this.wall(); }

    private wall() {
        this.bricks = [];
        for (let row = 0; row < ROWS; row++) for (let c = 0; c < COLS; c++) {
            const gold = this.r() < 0.06;
            this.bricks.push({ x: 4 + c * (BW + 1), y: TOP + row * (BH + 2), hp: !gold && row < 2 ? 2 : 1, gold });
        }
        this.stuck = true;
        this.balls = [{ x: this.px, y: PAD_Y - R - 1, vx: 0, vy: 0 }];
    }
    get speed() { return 150 + this.level * 18; }

    step(pad: Pad, hit: Pad) {
        if (this.over) return;
        const v = 190;
        if (pad.left) this.px -= v * DT;
        if (pad.right) this.px += v * DT;
        this.px = clamp(this.px, PAD_W / 2, GW - PAD_W / 2);
        if (this.stuck) {
            const b = this.balls[0]!;
            b.x = this.px; b.y = PAD_Y - R - 1;
            if (hit.a || hit.up) { this.stuck = false; const a = -Math.PI / 2 + (this.r() - 0.5) * 0.6; b.vx = Math.cos(a) * this.speed; b.vy = Math.sin(a) * this.speed; }
            return;
        }
        for (const b of this.balls) {
            // two half steps so a fast ball doesn't pass through a brick
            for (let s = 0; s < 2; s++) this.move(b, DT / 2);
        }
        this.balls = this.balls.filter((b) => b.y < GH + 10);
        if (!this.balls.length) {
            this.lives--;
            if (this.lives <= 0) { this.over = true; return; }
            this.stuck = true; this.balls = [{ x: this.px, y: PAD_Y - R - 1, vx: 0, vy: 0 }];
        }
        if (!this.bricks.length) { this.level++; this.score += 500; this.wall(); }
    }

    private move(b: Ball, dt: number) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx); }
        if (b.x > GW - R) { b.x = GW - R; b.vx = -Math.abs(b.vx); }
        if (b.y < 20 + R) { b.y = 20 + R; b.vy = Math.abs(b.vy); }
        // the paddle: where it hits says where it goes
        if (b.vy > 0 && b.y + R >= PAD_Y && b.y + R <= PAD_Y + 8 && Math.abs(b.x - this.px) <= PAD_W / 2 + R) {
            const k = clamp((b.x - this.px) / (PAD_W / 2), -1, 1), a = -Math.PI / 2 + k * 1.05, sp = this.speed;
            b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.y = PAD_Y - R;
        }
        for (const br of this.bricks) {
            if (b.x + R < br.x || b.x - R > br.x + BW || b.y + R < br.y || b.y - R > br.y + BH) continue;
            // from the side or from above/below: whichever it is less deep in
            const dx = Math.min(b.x + R - br.x, br.x + BW - (b.x - R)), dy = Math.min(b.y + R - br.y, br.y + BH - (b.y - R));
            if (dx < dy) b.vx = -b.vx; else b.vy = -b.vy;
            br.hp--;
            this.score += br.gold ? 50 : 10;
            if (br.hp <= 0 && br.gold && this.balls.length < 6) {
                for (const a of [-0.5, 0.5]) { const c = Math.cos(a), s = Math.sin(a); this.balls.push({ x: b.x, y: b.y, vx: b.vx * c - b.vy * s, vy: b.vx * s + b.vy * c }); }
            }
            this.bricks = this.bricks.filter((q) => q.hp > 0);
            break;
        }
    }

    bot(): Pad {
        const pad = { ...NO_PAD };
        if (this.stuck) { pad.a = true; return pad; }
        // follow the lowest ball coming down, a little off centre so it goes somewhere
        const b = this.balls.filter((q) => q.vy > 0).sort((p, q) => q.y - p.y)[0] ?? this.balls[0];
        if (!b) return pad;
        const want = b.x + 6;
        if (want < this.px - 4) pad.left = true; else if (want > this.px + 4) pad.right = true;
        return pad;
    }

    draw(g: CanvasRenderingContext2D, t: number) {
        clear(g, '#0a0612');
        // the mortar behind: old brick, dark
        g.fillStyle = '#160c14';
        for (let y = 24; y < GH; y += 10) for (let x = (y / 10) % 2 ? 0 : -10; x < GW; x += 20) g.fillRect(x + 1, y + 1, 18, 8);
        for (const br of this.bricks) {
            g.fillStyle = br.gold ? NEON.amber : br.hp > 1 ? NEON.pink : [NEON.violet, NEON.cyan, NEON.green][Math.floor((br.y - TOP) / (BH + 2)) % 3]!;
            g.fillRect(br.x, br.y, BW, BH);
            g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(br.x, br.y, BW, 2);
        }
        g.fillStyle = NEON.white;
        g.fillRect(this.px - PAD_W / 2, PAD_Y, PAD_W, 6);
        g.fillStyle = NEON.cyan; g.fillRect(this.px - PAD_W / 2, PAD_Y + 6, PAD_W, 2);
        g.fillStyle = NEON.amber;
        for (const b of this.balls) { g.beginPath(); g.arc(b.x, b.y, R, 0, Math.PI * 2); g.fill(); }
        hud(g, this.score, `vägg ${this.level} · ${'●'.repeat(Math.max(0, this.lives))}`, NEON.pink);
        if (this.over) gameOver(g, this.score, t);
    }
}

export const TEGELKROSS: GameDef = {
    id: 'tegelkross', title: 'Tegelkross', tag: '1P', colour: NEON.pink,
    blurb: 'Riv stallväggen, sten för sten',
    howto: '← → racket · A släpp bollen · guldstenar delar bollen',
    make: (seed) => new Tegelkross(seed),
};
