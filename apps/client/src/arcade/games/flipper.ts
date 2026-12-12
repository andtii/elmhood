// Flipper: one pinball machine, three tables. The ball rolls down a tilted playfield
// (gravity down the screen), off walls, bumpers, slingshots and drop targets; two flippers
// (← and →, or A for the right one) send it back up. Down (or A) pulls the plunger and lets go.
// Three balls. The three top lanes raise the multiplier; each table's target bank has its own
// reward: Ånga! full steam (double points), Möckeln by Night the lighthouse (drained balls come
// back), Platta paket a second ball.
import { clamp, clear, gameOver, hud, NEON, rng, text } from './kit.ts';
import { DT, GH, GW, NO_PAD, type Game, type GameDef, type Pad } from './types.ts';

type V = [number, number];
type Seg = { a: V; b: V; kick?: number };
type Bumper = { x: number; y: number; r: number; lit: number };
type Target = { a: V; b: V; up: boolean; label: string };
type Ball = { x: number; y: number; vx: number; vy: number; lane: boolean };
type Flip = { px: number; py: number; rest: number; up: number; th: number; w: number; side: 1 | -1 };

export type TableDef = {
    id: string;
    title: string;
    colour: string;
    bg: string;
    wall: string;
    bumpers: [number, number, number][];
    targets: [V, V, string][];
    reward: 'steam' | 'lighthouse' | 'multiball';
    rewardWord: string;
    art(g: CanvasRenderingContext2D, t: number): void;
};

const R = 5, G = 340, SUB = 8, FL = 34, FR = 3, E = 0.55;
const LANES: V[] = [[80, 38], [111, 34], [142, 38]];

/** The walls every table has: the cabinet's outline, the plunger lane, the guides to the flippers, the slingshots. */
function frame(): Seg[] {
    const s: Seg[] = [];
    const line = (pts: V[], kick?: number) => { for (let i = 0; i + 1 < pts.length; i++) s.push({ a: pts[i]!, b: pts[i + 1]!, kick }); };
    line([[214, 330], [214, 100]]);
    line([[232, 330], [232, 60], [218, 26], [176, 10], [120, 5], [64, 10], [24, 26], [8, 60], [8, 215], [28, 235], [68, 276]]);
    line([[214, 215], [194, 235], [154, 276]]);
    line([[214, 312], [232, 312]]);
    line([[28, 190], [28, 228], [54, 244]]);
    line([[54, 244], [28, 190]], 260);
    line([[194, 190], [194, 228], [168, 244]]);
    line([[194, 190], [168, 244]], 260);
    return s;
}

function closest(px: number, py: number, a: V, b: V): V {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
    return [a[0] + dx * t, a[1] + dy * t];
}

export class Flipper implements Game {
    score = 0;
    over = false;
    balls: Ball[] = [];
    left = 3;
    mult = 1;
    lanes = [false, false, false];
    bumpers: Bumper[];
    targets: Target[];
    walls = frame();
    flips: Flip[] = [
        { px: 70, py: 280, rest: 0.5, up: -0.45, th: 0.5, w: 0, side: 1 },
        { px: 152, py: 280, rest: Math.PI - 0.5, up: Math.PI + 0.45, th: Math.PI - 0.5, w: 0, side: -1 },
    ];
    charge = 0;
    /** seconds left of the table's reward */
    reward = 0;
    news = '';
    newsT = 0;
    private r: () => number;
    constructor(readonly table: TableDef, seed: number) {
        this.r = rng(seed);
        this.bumpers = table.bumpers.map(([x, y, r]) => ({ x, y, r, lit: 0 }));
        this.targets = table.targets.map(([a, b, label]) => ({ a, b, up: true, label }));
        this.serve();
    }
    private serve() { this.balls.push({ x: 223, y: 312 - R - 0.5, vx: 0, vy: 0, lane: true }); }
    private say(s: string) { this.news = s; this.newsT = 2; }
    private add(n: number) { this.score += n * this.mult * (this.table.reward === 'steam' && this.reward > 0 ? 2 : 1); }

    step(pad: Pad, hit: Pad) {
        if (this.over) return;
        void hit;
        this.newsT = Math.max(0, this.newsT - DT);
        this.reward = Math.max(0, this.reward - DT);
        for (const b of this.bumpers) b.lit = Math.max(0, b.lit - DT);
        // the plunger: hold to pull, let go to launch whatever lies in the lane
        const inLane = this.balls.find((b) => b.lane && b.x > 214 && b.y > 290 && Math.abs(b.vy) < 30);
        const pull = pad.down || pad.a;
        if (inLane && pull) this.charge = Math.min(1, this.charge + DT);
        else if (inLane && this.charge > 0) { inLane.vy = -(480 + 420 * this.charge) - this.r() * 20; this.charge = 0; }
        else if (!inLane) this.charge = 0;
        // the flippers
        const held = [pad.left || pad.b, pad.right || (pad.a && !inLane)];
        this.flips.forEach((f, i) => {
            const to = held[i] ? f.up : f.rest, sp = held[i] ? 20 : 11;
            const d = to - f.th, st = Math.sign(d) * Math.min(Math.abs(d), sp * DT);
            f.w = st / DT; f.th += st;
        });
        for (let s = 0; s < SUB; s++) for (const b of this.balls) this.move(b, DT / SUB);
        const before = this.balls.length;
        this.balls = this.balls.filter((b) => b.y < GH + 12);
        const lost = before - this.balls.length;
        if (lost && this.table.reward === 'lighthouse' && this.reward > 0) { for (let i = 0; i < lost; i++) this.serve(); this.say('FYREN RÄDDAR!'); }
        else if (!this.balls.length) {
            this.left--; this.mult = 1; this.lanes = [false, false, false];
            if (this.left <= 0) { this.over = true; return; }
            this.serve();
        }
    }

    private move(b: Ball, dt: number) {
        b.vy += G * dt;
        const v = Math.hypot(b.vx, b.vy);
        if (v > 950) { b.vx *= 950 / v; b.vy *= 950 / v; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.lane && b.x < 212) b.lane = false;
        for (const w of this.walls) this.seg(b, w.a, w.b, R, E, w.kick ?? 0);
        for (const t of this.targets) if (t.up && this.seg(b, t.a, t.b, R + 1, 0.4, 0)) this.drop(t);
        for (const k of this.bumpers) {
            const dx = b.x - k.x, dy = b.y - k.y, d = Math.hypot(dx, dy);
            if (d < k.r + R && d > 0) {
                const nx = dx / d, ny = dy / d;
                b.x = k.x + nx * (k.r + R); b.y = k.y + ny * (k.r + R);
                const vn = b.vx * nx + b.vy * ny;
                if (vn < 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; }
                b.vx += nx * 230; b.vy += ny * 230;
                if (k.lit < 0.1) this.add(100);
                k.lit = 0.25;
            }
        }
        for (const f of this.flips) this.flip(b, f);
        // the top lanes
        LANES.forEach(([x, y], i) => {
            if (!this.lanes[i] && Math.abs(b.x - x) < 6 && Math.abs(b.y - y) < 6) {
                this.lanes[i] = true; this.add(250);
                if (this.lanes.every(Boolean)) { this.mult = Math.min(5, this.mult + 1); this.lanes = [false, false, false]; this.say(`${this.mult}× MULTIPLIKATOR`); }
            }
        });
    }

    /** Ball against a segment; true when it touched. */
    private seg(b: Ball, a: V, c: V, rad: number, e: number, kick: number): boolean {
        const [qx, qy] = closest(b.x, b.y, a, c);
        const dx = b.x - qx, dy = b.y - qy, d = Math.hypot(dx, dy);
        if (d >= rad || d === 0) return false;
        const nx = dx / d, ny = dy / d;
        b.x = qx + nx * rad; b.y = qy + ny * rad;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
        if (kick && vn < -40) { b.vx += nx * kick; b.vy += ny * kick; this.add(10); }
        return true;
    }

    private flip(b: Ball, f: Flip) {
        const tip: V = [f.px + Math.cos(f.th) * FL, f.py + Math.sin(f.th) * FL];
        const [qx, qy] = closest(b.x, b.y, [f.px, f.py], tip);
        const dx = b.x - qx, dy = b.y - qy, d = Math.hypot(dx, dy), rad = R + FR;
        if (d >= rad || d === 0) return;
        const nx = dx / d, ny = dy / d;
        const sx = -f.w * (qy - f.py), sy = f.w * (qx - f.px);   // the flipper's surface speed there
        b.x = qx + nx * rad; b.y = qy + ny * rad;
        const rx = b.vx - sx, ry = b.vy - sy, vn = rx * nx + ry * ny;
        if (vn < 0) { b.vx = rx - 1.45 * vn * nx + sx; b.vy = ry - 1.45 * vn * ny + sy; }
    }

    private drop(t: Target) {
        t.up = false; this.add(500);
        if (this.targets.some((x) => x.up)) return;
        for (const x of this.targets) x.up = true;
        this.add(2000);
        this.say(this.table.rewardWord);
        if (this.table.reward === 'multiball') { this.serve(); const n = this.balls[this.balls.length - 1]!; n.vy = -850; }
        else this.reward = this.table.reward === 'steam' ? 20 : 25;
    }

    bot(): Pad {
        const pad = { ...NO_PAD };
        if (this.balls.some((b) => b.lane && b.x > 214 && b.y > 290)) { pad.down = this.charge < 0.8; return pad; }
        for (const b of this.balls) {
            if (b.y < 248 || b.y > 300 || b.vy < -80) continue;
            if (b.x < 104 && b.x > 60) pad.left = true;
            if (b.x > 118 && b.x < 162) pad.right = true;
        }
        return pad;
    }

    draw(g: CanvasRenderingContext2D, t: number) {
        const tb = this.table;
        clear(g, tb.bg);
        tb.art(g, t);
        g.lineCap = 'round';
        // top lanes
        LANES.forEach(([x, y], i) => { g.fillStyle = this.lanes[i] ? NEON.amber : '#3a3242'; g.beginPath(); g.arc(x, y + 10, 3, 0, Math.PI * 2); g.fill(); });
        // walls, slingshots
        for (const w of this.walls) {
            g.strokeStyle = w.kick ? NEON.pink : tb.wall; g.lineWidth = w.kick ? 3 : 2.5;
            g.beginPath(); g.moveTo(w.a[0], w.a[1]); g.lineTo(w.b[0], w.b[1]); g.stroke();
        }
        // targets
        for (const x of this.targets) {
            g.strokeStyle = x.up ? NEON.amber : '#4a3a20'; g.lineWidth = 4;
            g.beginPath(); g.moveTo(x.a[0], x.a[1]); g.lineTo(x.b[0], x.b[1]); g.stroke();
            if (x.up) text(g, x.label, (x.a[0] + x.b[0]) / 2 + (x.a[0] === x.b[0] ? (x.a[0] < GW / 2 ? 8 : -8) : 0), (x.a[1] + x.b[1]) / 2 + (x.a[1] === x.b[1] ? 9 : 0), 8, NEON.amber);
        }
        // bumpers
        for (const k of this.bumpers) {
            g.fillStyle = k.lit > 0 ? NEON.white : tb.colour;
            g.beginPath(); g.arc(k.x, k.y, k.r, 0, Math.PI * 2); g.fill();
            g.fillStyle = tb.bg; g.beginPath(); g.arc(k.x, k.y, k.r * 0.55, 0, Math.PI * 2); g.fill();
            g.fillStyle = k.lit > 0 ? tb.colour : NEON.white; g.beginPath(); g.arc(k.x, k.y, k.r * 0.25, 0, Math.PI * 2); g.fill();
        }
        // flippers
        for (const f of this.flips) {
            g.strokeStyle = NEON.white; g.lineWidth = FR * 2 + 1;
            g.beginPath(); g.moveTo(f.px, f.py); g.lineTo(f.px + Math.cos(f.th) * FL, f.py + Math.sin(f.th) * FL); g.stroke();
        }
        // the plunger
        g.fillStyle = NEON.pink; g.fillRect(219, 312 + this.charge * 6, 8, 6);
        for (const b of this.balls) {
            g.fillStyle = '#d8dce8'; g.beginPath(); g.arc(b.x, b.y, R, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#ffffff'; g.beginPath(); g.arc(b.x - 1.5, b.y - 1.5, 1.6, 0, Math.PI * 2); g.fill();
        }
        if (this.reward > 0) text(g, `${tb.rewardWord} ${Math.ceil(this.reward)}`, 111, 300, 9, NEON.amber);
        if (this.newsT > 0) text(g, this.news, 111, 200, 13, NEON.amber);
        hud(g, this.score, `${'●'.repeat(this.left)} ${this.mult}×`, tb.colour);
        if (this.over) gameOver(g, this.score, t);
    }
}

// The three tables.

const ANGA: TableDef = {
    id: 'anga', title: 'Ånga!', colour: NEON.orange, bg: '#140b08', wall: '#c87a3a',
    bumpers: [[80, 92, 13], [142, 92, 13], [111, 136, 14]],
    targets: [[[12, 100], [12, 118], 'Å'], [[12, 122], [12, 140], 'N'], [[12, 144], [12, 162], 'G'], [[12, 166], [12, 184], 'A']],
    reward: 'steam', rewardWord: 'FULL ÅNGA',
    art(g, t) {
        // the roundhouse's turntable and a locomotive's wheels
        g.strokeStyle = '#3a2216'; g.lineWidth = 2;
        g.beginPath(); g.arc(111, 116, 58, 0, Math.PI * 2); g.stroke();
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + t * 0.2; g.beginPath(); g.moveTo(111, 116); g.lineTo(111 + Math.cos(a) * 58, 116 + Math.sin(a) * 58); g.stroke(); }
        g.fillStyle = '#2a1810'; for (const x of [70, 111, 152]) { g.beginPath(); g.arc(x, 226, 14, 0, Math.PI * 2); g.fill(); }
        text(g, 'ÅNGA!', 111, 186, 18, '#5a3020');
    },
};

const MOCKELN: TableDef = {
    id: 'mockeln', title: 'Möckeln by Night', colour: NEON.violet, bg: '#060818', wall: '#4a6cff',
    bumpers: [[70, 124, 12], [152, 124, 12], [111, 82, 16]],
    targets: [[[210, 104], [210, 122], 'S'], [[210, 126], [210, 144], 'J'], [[210, 148], [210, 166], 'Ö'], [[210, 170], [210, 188], 'N']],
    reward: 'lighthouse', rewardWord: 'FYREN',
    art(g, t) {
        // stars, a moon on the lake, waves
        g.fillStyle = '#c8d0ff';
        for (let i = 0; i < 26; i++) { const x = (i * 83) % 200 + 12, y = (i * 47) % 150 + 20; if ((i + Math.floor(t * 3)) % 7) g.fillRect(x, y, 1, 1); }
        g.strokeStyle = '#1a2450'; g.lineWidth = 2;
        for (let y = 170; y < 270; y += 14) { g.beginPath(); for (let x = 12; x < 210; x += 6) g.lineTo(x, y + Math.sin(x * 0.12 + t * 2 + y) * 2); g.stroke(); }
        text(g, 'MÖCKELN', 111, 160, 15, '#28307a');
    },
};

const PLATTA: TableDef = {
    id: 'platta', title: 'Platta paket', colour: NEON.amber, bg: '#071224', wall: '#2f6fd8',
    bumpers: [[62, 104, 11], [111, 96, 11], [160, 104, 11], [111, 148, 12]],
    targets: [[[66, 58], [86, 58], '1'], [[90, 58], [110, 58], '2'], [[114, 58], [134, 58], '3'], [[138, 58], [158, 58], '4']],
    reward: 'multiball', rewardWord: 'EXTRA PAKET',
    art(g) {
        // flat boxes stacked, an allen key
        g.fillStyle = '#0e2246';
        for (let i = 0; i < 5; i++) g.fillRect(36 + i * 6, 170 + i * 9, 150 - i * 12, 7);
        g.strokeStyle = '#173060'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(150, 236); g.lineTo(176, 236); g.lineTo(176, 222); g.stroke();
        text(g, 'PLATTA PAKET', 111, 160, 12, '#1b3a78');
    },
};

export const TABLES: Record<string, TableDef> = { anga: ANGA, mockeln: MOCKELN, platta: PLATTA };

const def = (t: TableDef, blurb: string): GameDef => ({
    id: t.id, title: t.title, tag: 'FLIPPER', colour: t.colour, blurb,
    howto: '← vänster flipper · → / A höger flipper · ↓ / A håll in och släpp: kula',
    make: (seed) => new Flipper(t, seed),
});
export const FLIPPERS: GameDef[] = [
    def(ANGA, 'Lokstallets eget flipperbord: fäll ÅNGA för dubbla poäng'),
    def(MOCKELN, 'Natt över sjön: fäll SJÖN så tänds fyren och räddar kulorna'),
    def(PLATTA, 'Fäll 1-2-3-4 och få ett extra paket på bordet'),
];
