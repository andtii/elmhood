// Rullboll: roll nine balls up the lane, over the hump and into the rings. ← → aims (or let the
// arrow swing), hold A for the power and let go. 10 to 50 for the rings, 100 in a corner hole.
import { clamp, clear, gameOver, hud, NEON, rng, text } from './kit.ts';
import { DT, GW, NO_PAD, type Game, type GameDef, type Pad } from './types.ts';

const LANE_L = 50, LANE_R = 190, START = 300, HUMP = 150, BOARD = 74;
const HOLES: { x: number; y: number; r: number; pts: number }[] = [
    { x: 120, y: BOARD, r: 9, pts: 50 }, { x: 70, y: BOARD - 34, r: 8, pts: 100 }, { x: 170, y: BOARD - 34, r: 8, pts: 100 },
];
const RINGS = [{ r: 22, pts: 40 }, { r: 38, pts: 30 }, { r: 54, pts: 20 }];

type Roll = { x: number; y: number; vx: number; v: number; h: number; vh: number; phase: 'lane' | 'air' | 'board' | 'done'; pts: number; t: number };

export class Rullboll implements Game {
    score = 0;
    over = false;
    left = 9;
    aim = 0;          // -1..1
    swing = 1;
    power = 0;
    charging = false;
    roll: Roll | null = null;
    last = '';
    private r: () => number;
    constructor(seed: number) { this.r = rng(seed); }

    step(pad: Pad, hit: Pad) {
        if (this.over) return;
        void hit;
        if (this.roll) { this.move(this.roll); return; }
        if (pad.left) this.aim -= 1.2 * DT;
        else if (pad.right) this.aim += 1.2 * DT;
        else if (!this.charging) { this.aim += this.swing * 0.5 * DT; if (Math.abs(this.aim) > 0.9) this.swing = -Math.sign(this.aim); }
        this.aim = clamp(this.aim, -1, 1);
        if (pad.a || pad.up) { this.charging = true; this.power = Math.min(1, this.power + 0.8 * DT); }
        else if (this.charging) {
            // the hand isn't perfect
            const p = clamp(this.power + (this.r() - 0.5) * 0.04, 0, 1), a = this.aim + (this.r() - 0.5) * 0.04;
            this.roll = { x: 120, y: START, vx: a * 34, v: 150 + p * 160, h: 0, vh: 0, phase: 'lane', pts: 0, t: 0 };
            this.charging = false; this.power = 0; this.left--;
        }
    }

    private move(b: Roll) {
        b.t += DT;
        if (b.phase === 'lane') {
            b.y -= b.v * DT; b.x += b.vx * DT; b.v -= 40 * DT;
            if (b.x < LANE_L + 6 || b.x > LANE_R - 6) { b.vx = -b.vx * 0.6; b.x = clamp(b.x, LANE_L + 6, LANE_R - 6); }
            if (b.v <= 0) { b.phase = 'done'; b.pts = 0; b.t = 0; return; }
            if (b.y <= HUMP) { b.phase = 'air'; b.vh = b.v * 0.42; }
        } else if (b.phase === 'air') {
            b.y -= b.v * 0.62 * DT; b.x += b.vx * DT; b.vh -= 420 * DT; b.h += b.vh * DT;
            if (b.h <= 0 || b.y < 10) { b.h = 0; b.phase = 'board'; b.v *= 0.25; }
        } else if (b.phase === 'board') {
            b.y -= b.v * DT; b.x += b.vx * 0.3 * DT; b.v -= 120 * DT;
            for (const hole of HOLES) if (Math.hypot(b.x - hole.x, b.y - hole.y) < hole.r) { this.land(b, hole.pts); return; }
            if (b.v <= 0 || b.y < 12) {
                const d = Math.hypot(b.x - 120, b.y - BOARD);
                const ring = RINGS.find((r) => d < r.r);
                this.land(b, ring ? ring.pts : 10);
            }
        } else if (b.t > 0.8) {
            this.roll = null;
            if (this.left <= 0) { this.over = true; }
        }
    }
    private land(b: Roll, pts: number) { b.phase = 'done'; b.pts = pts; b.t = 0; this.score += pts; this.last = `+${pts}`; }

    bot(): Pad {
        const pad = { ...NO_PAD };
        if (this.roll) return pad;
        // a fair demo player: wait for the arrow to come by the middle, then a good shove
        if (this.charging) { pad.a = this.power < 0.62; return pad; }
        if (Math.abs(this.aim) < 0.06) pad.a = true;
        return pad;
    }

    draw(g: CanvasRenderingContext2D, t: number) {
        clear(g, '#0a0710');
        // the lane
        g.fillStyle = '#3a2214'; g.fillRect(LANE_L, HUMP, LANE_R - LANE_L, START + 20 - HUMP);
        g.strokeStyle = '#5a3420'; g.lineWidth = 1;
        for (let x = LANE_L + 10; x < LANE_R; x += 10) { g.beginPath(); g.moveTo(x, HUMP); g.lineTo(x, START + 20); g.stroke(); }
        g.fillStyle = NEON.pink; g.fillRect(LANE_L, HUMP - 4, LANE_R - LANE_L, 4);
        // the board: rings and holes
        g.fillStyle = '#120c1c'; g.fillRect(LANE_L - 10, 0, LANE_R - LANE_L + 20, HUMP - 4);
        const ringCol = [NEON.cyan, NEON.violet, NEON.pink];
        for (let i = RINGS.length - 1; i >= 0; i--) {
            g.strokeStyle = ringCol[i]!; g.lineWidth = 3;
            g.beginPath(); g.arc(120, BOARD, RINGS[i]!.r, 0, Math.PI * 2); g.stroke();
            text(g, String(RINGS[i]!.pts), 120, BOARD + RINGS[i]!.r - 7, 8, ringCol[i]!);
        }
        for (const h of HOLES) {
            g.fillStyle = '#000'; g.beginPath(); g.arc(h.x, h.y, h.r, 0, Math.PI * 2); g.fill();
            g.strokeStyle = h.pts === 100 ? NEON.amber : NEON.green; g.lineWidth = 2; g.stroke();
            text(g, String(h.pts), h.x, h.y - h.r - 6, 8, h.pts === 100 ? NEON.amber : NEON.green);
        }
        // the aim
        if (!this.roll) {
            const ax = 120 + this.aim * 50;
            g.strokeStyle = NEON.amber; g.lineWidth = 2;
            g.beginPath(); g.moveTo(120, START); g.lineTo(ax, START - 60); g.stroke();
            g.fillStyle = '#2a2438'; g.fillRect(20, 200, 10, 100);
            g.fillStyle = this.power > 0.85 ? NEON.pink : NEON.green; g.fillRect(20, 300 - this.power * 100, 10, this.power * 100);
            g.fillStyle = '#c8b090'; g.beginPath(); g.arc(120, START, 7, 0, Math.PI * 2); g.fill();
        }
        const b = this.roll;
        if (b && b.phase !== 'done') {
            const s = 7 * (1 + b.h / 60) * (b.y < HUMP ? 0.8 : 1);
            if (b.h > 0) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(b.x, b.y, 6, 0, Math.PI * 2); g.fill(); }
            g.fillStyle = '#c8b090'; g.beginPath(); g.arc(b.x, b.y - b.h * 0.6, s, 0, Math.PI * 2); g.fill();
        }
        if (b && b.phase === 'done') text(g, b.pts ? `+${b.pts}` : 'MISS', 120, 190, 22, b.pts >= 50 ? NEON.amber : NEON.white);
        hud(g, this.score, `bollar ${this.left}`, NEON.amber);
        if (this.over) gameOver(g, this.score, t, 'SLUT');
    }
}

export const RULLBOLL: GameDef = {
    id: 'rullboll', title: 'Rullboll', tag: '1P', colour: NEON.cyan,
    blurb: 'Nio bollar upp över puckeln och ner i ringarna',
    howto: '← → sikta · håll A för kraft, släpp för att rulla',
    make: (seed) => new Rullboll(seed),
};
