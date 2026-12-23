// Flipper: one pinball machine, three tables. The ball rolls down a tilted playfield
// (gravity down the screen), off walls, bumpers, slingshots and drop targets; two flippers
// (← and →, or A for the right one) send it back up. Down (or A) pulls the plunger and lets go.
// Three balls. The three top lanes raise the multiplier; each table's target bank has its own
// reward: Ånga! full steam (double points), Möckeln by Night the lighthouse (drained balls come
// back), Platta paket a second ball.
import { clamp, rng } from './kit.ts';
import { DT, GH, NO_PAD, type Game, type GameDef, type Pad } from './types.ts';
import { LAYOUTS, type TableLayout } from './tables.ts';
import { RAMPS } from './ramp.ts';
import { drawTable } from './pinball.ts';
import { locomotive, lake, parcel } from './pinballArt.ts';

type V = [number, number];
type Seg = { a: V; b: V; kick?: number };
type Bumper = { x: number; y: number; r: number; lit: number };
type Target = { a: V; b: V; up: boolean; label: string };
export type Ball = { rail?: number; h?: number; x: number; y: number; vx: number; vy: number; lane: boolean };
type Flip = { px: number; py: number; rest: number; up: number; th: number; w: number; side: 1 | -1 };

export type TableDef = TableLayout & { art(g: CanvasRenderingContext2D): void };

export const R = 5, FL = 34, FR = 3;
const G = 340, SUB = 8, E = 0.55;
export const LANES: V[] = [[80, 38], [111, 34], [142, 38]];

/** The walls every table has: the cabinet's outline, the plunger lane, the guides to the flippers, the slingshots. */
function frame(): Seg[] {
    const s: Seg[] = [];
    const line = (pts: V[], kick?: number) => { for (let i = 0; i + 1 < pts.length; i++) s.push({ a: pts[i]!, b: pts[i + 1]!, kick }); };
    line([[214, 330], [214, 100]]);
    line([[232, 330], [232, 60], [218, 26], [176, 10], [120, 5], [64, 10], [24, 26], [8, 60], [8, 215], [28, 235], [68, 276]]);
    line([[214, 215], [194, 235], [154, 276]]);
    line([[214, 312], [232, 312]]);
    line([[28, 190], [34, 221], [54, 244]]);
    line([[54, 244], [28, 190]], 260);
    line([[194, 190], [188, 221], [168, 244]]);
    line([[194, 190], [168, 244]], 260);
    return s;
}

function closest(px: number, py: number, a: V, b: V): V {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
    return [a[0] + dx * t, a[1] + dy * t];
}

export type PinballHit = 'flip' | 'launch' | 'pop' | 'bell' | 'target' | 'bonus' | 'drain';

export class Flipper implements Game {
    onHit?: (hit: PinballHit) => void;
    onImpact?: (x: number, y: number, points: number) => void;
    readonly ramp;
    readonly island;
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
    bankReset = 0;
    pressure = 0;
    buoys = new Set<Bumper>();
    order = 0;

    get mission() {
        switch (this.table.route) {
            case 'express': return this.pressure === 3 ? 'BRON • EXPRESS' : 'TRYCK ' + this.pressure + ' / 3';
            case 'harbor': return this.buoys.size === 3 ? 'TRÄFFA FYREN' : 'BOJAR ' + this.buoys.size + ' / 3';
            case 'dispatch': return this.order < 0 ? 'FÄLL RESTEN' : 'PAKET ' + (this.order + 1) + ' / 4';
        }
    }
    news = '';
    newsT = 0;
    private r: () => number;
    constructor(readonly table: TableDef, seed: number) {
        this.r = rng(seed);
        this.ramp = RAMPS[table.route];
        this.island = { x: table.route === 'express' ? 45 : 182, y: 68, r: 15, lit: 0 };
        this.bumpers = table.bumpers.map(([x, y, r]) => ({ x, y, r, lit: 0 }));
        this.bumpers.push(this.island);
        this.targets = table.targets.map(([a, b, label]) => ({ a, b, up: true, label }));
        this.serve();
    }
    private serve() { this.balls.push({ x: 223, y: 312 - R - 0.5, vx: 0, vy: 0, lane: true }); }
    private say(s: string) { this.onHit?.('bonus'); this.news = s; this.newsT = 2; }
    private add(n: number, x: number, y: number) {
        const points = n * this.mult * (this.table.reward === 'steam' && this.reward > 0 ? 2 : 1);
        this.score += points;
        this.onImpact?.(x, y, points);
    }

    step(pad: Pad, hit: Pad) {
        if (this.over) return;
        // Lane change lets the player line up the remaining top lights mid-flight.
        if (hit.left !== hit.right) {
            if (hit.left) this.lanes.push(this.lanes.shift()!);
            else this.lanes.unshift(this.lanes.pop()!);
        }
        if (this.bankReset > 0) {
            this.bankReset -= DT;
            if (this.bankReset <= 0) for (const target of this.targets) target.up = true;
        }
        this.newsT = Math.max(0, this.newsT - DT);
        this.reward = Math.max(0, this.reward - DT);
        for (const b of this.bumpers) b.lit = Math.max(0, b.lit - DT);
        // the plunger: hold to pull, let go to launch whatever lies in the lane
        const inLane = this.balls.find((b) => b.lane && b.x > 214 && b.y > 290 && Math.abs(b.vy) < 30);
        const pull = pad.down || pad.a;
        if (inLane && pull) this.charge = Math.min(1, this.charge + DT);
        else if (inLane && this.charge > 0) { this.onHit?.('launch'); inLane.vy = -(480 + 420 * this.charge) - this.r() * 20; this.charge = 0; }
        else if (!inLane) this.charge = 0;
        // the flippers
        const held = [pad.left || pad.b, pad.right || (pad.a && !inLane)];
        this.flips.forEach((f, i) => {
            const to = held[i] ? f.up : f.rest, sp = held[i] ? 20 : 11;
            const d = to - f.th, st = Math.sign(d) * Math.min(Math.abs(d), sp * DT);
            if (held[i] && f.w * f.side >= 0 && Math.abs(d) > .01) this.onHit?.('flip');
            f.w = st / DT;
        });
        // Sweep the bats along with the ball so a fast tip cannot jump past it.
        for (let s = 0; s < SUB; s++) {
            for (const f of this.flips) f.th += f.w * DT / SUB;
            for (const b of this.balls) this.move(b, DT / SUB);
            for (let i = 1; i < this.balls.length; i++) {
                for (let j = 0; j < i; j++) collide(this.balls[i]!, this.balls[j]!);
            }
        }
        const before = this.balls.length;
        this.balls = this.balls.filter((b) => b.y < GH + 12);
        const lost = before - this.balls.length;
        if (lost && this.table.reward === 'lighthouse' && this.reward > 0) { for (let i = 0; i < lost; i++) this.serve(); this.say('FYREN RÄDDAR!'); }
        else if (!this.balls.length) {
            this.onHit?.('drain'); this.left--; this.mult = 1; this.lanes = [false, false, false];
            if (this.left <= 0) { this.over = true; return; }
            this.serve();
        }
    }

    private move(b: Ball, dt: number) {
        // The scoop catches a shot from below. A spring carries it over the crest.
        const entry = this.ramp[0]!;
        if (b.rail === undefined && b.vy < -90 && b.y >= entry.y && b.y + b.vy * dt < entry.y && Math.abs(b.x - entry.x) < 8) {
            b.rail = 0;
            this.add(750, entry.x, entry.y);
            if (this.pressure === 3) {
                this.pressure = 0;
                this.add(1250, 111, 44);
                this.say('EXPRESSTÅG!');
            } else this.say('RAMPSKOTT!');
        }
        if (b.rail !== undefined) {
            const i = Math.floor(b.rail), u = b.rail - i;
            const a = this.ramp[i]!, c = this.ramp[i + 1]!;
            const speed = (this.table.route === 'express' ? 335 : 260) - a.h * 4;
            const step = speed / Math.hypot(c.x - a.x, c.y - a.y, c.h - a.h);
            b.x = a.x + u * (c.x - a.x);
            b.y = a.y + u * (c.y - a.y);
            b.h = a.h + u * (c.h - a.h);
            b.vx = (c.x - a.x) * step;
            b.vy = (c.y - a.y) * step;
            b.rail += step * dt;
            if (b.rail >= this.ramp.length - 1) { b.rail = undefined; b.h = 0; }
            return;
        }
        b.vy += G * dt;
        const v = Math.hypot(b.vx, b.vy);
        if (v > 950) { b.vx *= 950 / v; b.vy *= 950 / v; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        // A returning ball can roll all the way back onto the shooter.
        if (b.x < 212) b.lane = false;
        if (b.x > 214 && b.y > 105) b.lane = true;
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
                if (k.lit < 0.1) {
                    this.add(100, k.x, k.y);
                    if (this.table.route === 'express') this.pressure = Math.min(3, this.pressure + 1);
                    if (this.table.route === 'harbor') {
                        if (k !== this.island) this.buoys.add(k);
                        else if (this.buoys.size === 3) {
                            this.buoys.clear();
                            this.reward = Math.max(this.reward, 12);
                            this.say('FYREN TÄND!');
                        }
                    }
                    this.onHit?.(k === this.island ? 'bell' : 'pop');
                }
                k.lit = 0.25;
            }
        }
        for (const f of this.flips) this.flip(b, f);
        // the top lanes
        LANES.forEach(([x, y], i) => {
            if (!this.lanes[i] && Math.abs(b.x - x) < 6 && Math.abs(b.y - y) < 6) {
                this.lanes[i] = true; this.add(250, x, y); this.onHit?.('target');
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
        if (kick && vn < -40) { b.vx += nx * kick; b.vy += ny * kick; this.add(10, qx, qy); this.onHit?.('flip'); }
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
        this.onHit?.('target'); t.up = false; this.add(500, t.a[0], t.a[1]);
        if (this.table.route === 'dispatch') {
            this.order = this.targets[this.order] === t ? this.order + 1 : -1;
        }
        if (this.targets.some((x) => x.up)) return;
        // Keep the steam bank down during the timed mode. The ramp remains live.
        this.bankReset = this.table.reward === 'steam' ? 20 : .7;
        this.add(2000, 111, 130);
        if (this.order === this.targets.length) {
            this.add(1500, 111, 80);
            this.say('PERFEKT LEVERANS!');
        } else this.say(this.table.rewardWord);
        this.order = 0;
        if (this.table.reward === 'multiball') {
            if (this.balls.length < 3) {
                this.serve();
                this.balls[this.balls.length - 1]!.vy = -850;
            }
        }
        else this.reward = this.table.reward === 'steam' ? 20 : 25;
    }

    bot(): Pad {
        const pad = { ...NO_PAD };
        if (this.balls.some((b) => b.lane && b.x > 214 && b.y > 290)) { pad.down = this.charge < 0.8; return pad; }
        for (const b of this.balls) {
            if (b.y < 248 || b.y > 300 || b.vy < -80) continue;
            if (b.x < 104 && b.x > 81) pad.left = true;
            if (b.x > 118 && b.x < 141) pad.right = true;
        }
        return pad;
    }

    draw(g: CanvasRenderingContext2D, t: number) {
        drawTable(g, this, t, LANES, R, FL, FR);
    }
}

function collide(a: Ball, b: Ball) {
    if (a.rail !== undefined || b.rail !== undefined) return;
    const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
    if (!d || d >= 2 * R) return;
    const nx = dx / d, ny = dy / d;
    const overlap = R - d / 2;
    a.x += nx * overlap; a.y += ny * overlap;
    b.x -= nx * overlap; b.y -= ny * overlap;
    const impulse = Math.min(0, .94 * ((a.vx - b.vx) * nx + (a.vy - b.vy) * ny));
    a.vx -= nx * impulse; a.vy -= ny * impulse;
    b.vx += nx * impulse; b.vy += ny * impulse;
}

const art = { express: locomotive, harbor: lake, dispatch: parcel };
export const TABLES: Record<string, TableDef> = Object.fromEntries(
    LAYOUTS.map(layout => [layout.id, { ...layout, art: art[layout.route] }]),
);

export const FLIPPERS: GameDef[] = Object.values(TABLES).map(t => ({
    id: t.id, title: t.title, tag: 'FLIPPER', colour: t.colour, blurb: t.blurb,
    howto: '← → flipper · håll ↓ och släpp för att skjuta',
    padHow: (k) => `${k.go} åt sidorna: flipper · håll den bakåt och släpp för att skjuta`,
    make: (seed) => new Flipper(t, seed),
}));
