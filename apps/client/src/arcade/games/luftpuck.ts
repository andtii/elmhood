// Luftpuck: air hockey against the machine. Your mallet is the bottom one (the stick moves it);
// first to seven goals wins.
import { clamp, clear, gameOver, hud, NEON, rng, text } from './kit.ts';
import { DT, GH, GW, NO_PAD, type Game, type GameDef, type Pad } from './types.ts';

const TOP = 26, BOT = GH - 6, L = 8, R = GW - 8, MID = (TOP + BOT) / 2, GOAL = 40;  // half the mouth
const PR = 8, MR = 14, WIN = 7;

type Disc = { x: number; y: number; vx: number; vy: number };

export class Luftpuck implements Game {
    score = 0;
    over = false;
    me: Disc = { x: GW / 2, y: BOT - 40, vx: 0, vy: 0 };
    cpu: Disc = { x: GW / 2, y: TOP + 40, vx: 0, vy: 0 };
    puck: Disc = { x: GW / 2, y: MID, vx: 0, vy: 0 };
    goals = [0, 0];      // ours, the machine's
    wait = 1;            // after a goal
    stuck = 0;
    private r: () => number;
    constructor(seed: number) { this.r = rng(seed); this.face(1); }
    private face(toward: number) { this.puck = { x: GW / 2, y: MID + toward * 30, vx: (this.r() - 0.5) * 20, vy: 0 }; this.wait = 1; }

    step(pad: Pad, hit: Pad) {
        if (this.over) return;
        void hit;
        // our mallet: the stick pushes it, our half only
        const acc = 2400, max = 260;
        this.me.vx += ((pad.right ? 1 : 0) - (pad.left ? 1 : 0)) * acc * DT;
        this.me.vy += ((pad.down ? 1 : 0) - (pad.up ? 1 : 0)) * acc * DT;
        if (!pad.left && !pad.right) this.me.vx *= 0.8;
        if (!pad.up && !pad.down) this.me.vy *= 0.8;
        this.mallet(this.me, max, MID + MR, BOT - MR);
        // the machine: between its goal and the puck, out at it when it's on its side
        const p = this.puck, c = this.cpu;
        const home = { x: GW / 2 + (p.x - GW / 2) * 0.5, y: TOP + 30 };
        const tucked = p.y < MID && (p.y < TOP + MR + 6 || p.x < L + MR || p.x > R - MR);
        const tx = tucked ? GW / 2 + (p.x - GW / 2) * 0.4 : p.y < MID ? p.x : home.x;
        const ty = tucked ? Math.min(MID - MR, p.y + 40) : p.y < MID && p.vy < 60 ? p.y - 6 : home.y;
        const sp = 150 + Math.min(this.goals[0]! * 12, 70);
        c.vx = clamp((tx - c.x) * 8, -sp, sp); c.vy = clamp((ty - c.y) * 8, -sp, sp);
        this.mallet(c, sp, TOP + MR, MID - MR);
        if (this.wait > 0) { this.wait -= DT; return; }
        // a puck caught in a corner for long is put back in the middle, on the side it was on
        const corner = (p.x < L + 24 || p.x > R - 24) && (p.y < TOP + 24 || p.y > BOT - 24);
        this.stuck = corner ? this.stuck + DT : 0;
        if (this.stuck > 1.5) { this.stuck = 0; this.face(p.y > MID ? 1 : -1); return; }
        // the puck, in small steps
        for (let s = 0; s < 3; s++) {
            const dt = DT / 3;
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.vx *= 0.9985; p.vy *= 0.9985;
            if (p.x < L + PR) { p.x = L + PR; p.vx = Math.abs(p.vx) * 0.9; }
            if (p.x > R - PR) { p.x = R - PR; p.vx = -Math.abs(p.vx) * 0.9; }
            const inMouth = Math.abs(p.x - GW / 2) < GOAL;
            if (p.y < TOP + PR && !inMouth) { p.y = TOP + PR; p.vy = Math.abs(p.vy) * 0.9; }
            if (p.y > BOT - PR && !inMouth) { p.y = BOT - PR; p.vy = -Math.abs(p.vy) * 0.9; }
            if (p.y < TOP - PR) { this.goal(0); return; }
            if (p.y > BOT + PR) { this.goal(1); return; }
            for (const m of [this.me, c]) this.hit(m, p);
        }
    }
    private mallet(m: Disc, max: number, y0: number, y1: number) {
        const v = Math.hypot(m.vx, m.vy);
        if (v > max) { m.vx *= max / v; m.vy *= max / v; }
        m.x = clamp(m.x + m.vx * DT, L + MR, R - MR);
        m.y = clamp(m.y + m.vy * DT, y0, y1);
    }
    private hit(m: Disc, p: Disc) {
        const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
        if (d >= PR + MR || d === 0) return;
        const nx = dx / d, ny = dy / d;
        p.x = m.x + nx * (PR + MR); p.y = m.y + ny * (PR + MR);
        // bounce off the mallet as if off a moving wall, keeping some of its speed
        const rvx = p.vx - m.vx, rvy = p.vy - m.vy, dn = rvx * nx + rvy * ny;
        if (dn < 0) { p.vx -= 1.9 * dn * nx; p.vy -= 1.9 * dn * ny; }
        const v = Math.hypot(p.vx, p.vy);
        if (v > 520) { p.vx *= 520 / v; p.vy *= 520 / v; }
        // the puck stays on the table; pinned against a wall, the mallet gives way instead
        const inMouth = Math.abs(p.x - GW / 2) < GOAL;
        p.x = clamp(p.x, L + PR, R - PR);
        if (!inMouth) p.y = clamp(p.y, TOP + PR, BOT - PR);
        const ex = m.x - p.x, ey = m.y - p.y, e = Math.hypot(ex, ey);
        if (e < PR + MR) {
            const k = e > 0 ? (PR + MR) / e : 1;
            m.x = p.x + (e > 0 ? ex * k : 0); m.y = p.y + (e > 0 ? ey * k : -(PR + MR));
            p.vx += (p.x < GW / 2 ? 1 : -1) * 60;
        }
    }
    /** who: 0 we scored (into the top goal), 1 the machine did. */
    private goal(who: number) {
        this.goals[who]!++;
        if (who === 0) this.score += 100;
        if (this.goals[who]! >= WIN) { this.over = true; if (who === 0) this.score += 500; return; }
        this.face(who === 0 ? -1 : 1);
    }

    bot(): Pad {
        const pad = { ...NO_PAD }, p = this.puck, m = this.me;
        // get behind the puck (below it) and push it up
        // tucked in a corner or along the wall: back off and let it bounce out
        if (p.y > MID && (p.y > BOT - MR - 6 || p.x < L + MR || p.x > R - MR)) {
            const rx = GW / 2 + (p.x - GW / 2) * 0.4, ry = Math.max(MID + MR, p.y - 40);
            if (rx < m.x - 4) pad.left = true; else if (rx > m.x + 4) pad.right = true;
            if (ry < m.y - 4) pad.up = true; else if (ry > m.y + 4) pad.down = true;
            return pad;
        }
        const tx = p.y > MID ? clamp(p.x + (p.x - GW / 2) * 0.15, L + 24, R - 24) : GW / 2, ty = p.y > MID ? Math.min(p.y + 12, BOT - MR) : BOT - 40;
        if (tx < m.x - 4) pad.left = true; else if (tx > m.x + 4) pad.right = true;
        if (ty < m.y - 4) pad.up = true; else if (ty > m.y + 4) pad.down = true;
        return pad;
    }

    draw(g: CanvasRenderingContext2D, t: number) {
        clear(g, '#05060c');
        g.fillStyle = '#0e1a26'; g.fillRect(L, TOP, R - L, BOT - TOP);
        // the air holes
        g.fillStyle = '#16283a';
        for (let y = TOP + 8; y < BOT; y += 12) for (let x = L + 8; x < R; x += 12) g.fillRect(x, y, 1.5, 1.5);
        g.strokeStyle = NEON.cyan; g.lineWidth = 2; g.strokeRect(L, TOP, R - L, BOT - TOP);
        g.strokeStyle = NEON.pink; g.beginPath(); g.moveTo(L, MID); g.lineTo(R, MID); g.stroke();
        g.beginPath(); g.arc(GW / 2, MID, 30, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#05060c'; g.fillRect(GW / 2 - GOAL, TOP - 3, GOAL * 2, 5); g.fillRect(GW / 2 - GOAL, BOT - 2, GOAL * 2, 5);
        const disc = (d: Disc, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(d.x, d.y, r, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(d.x, d.y, r * 0.45, 0, Math.PI * 2); g.fill(); };
        disc(this.cpu, MR, NEON.orange);
        disc(this.me, MR, NEON.green);
        disc(this.puck, PR, NEON.white);
        text(g, String(this.goals[1]), R - 12, MID - 16, 16, NEON.orange);
        text(g, String(this.goals[0]), R - 12, MID + 16, 16, NEON.green);
        hud(g, this.score, `först till ${WIN}`, NEON.green);
        if (this.over) gameOver(g, this.score, t, this.goals[0]! >= WIN ? 'DU VANN!' : 'MASKINEN VANN');
    }
}

export const LUFTPUCK: GameDef = {
    id: 'luftpuck', title: 'Luftpuck', tag: '2P', colour: NEON.green,
    blurb: 'Airhockey mot maskinen, först till sju',
    howto: '← → ↑ ↓ flytta klubban · skjut pucken i det övre målet',
    make: (seed) => new Luftpuck(seed),
};
