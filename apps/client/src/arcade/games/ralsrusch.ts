// Rälsrusch: pump a draisine down three tracks at night. Switch track (left, right) out of the
// way of the freight trains, jump (A or up) the barriers, take the signal lamps. Faster and
// faster; one hit and it is over.
import { clamp, clear, gameOver, hud, NEON, rng } from './kit.ts';
import { DT, GH, GW, NO_PAD, type Game, type GameDef, type Pad } from './types.ts';

type Thing = { lane: number; z: number; k: 'train' | 'bar' | 'lamp'; len: number };

const HORIZON = 92, NEAR = GH - 20;
/** Where something `z` ahead (0 at the draisine, 1 at the horizon) is drawn. */
const depth = (z: number) => { const p = 1 - clamp(z, 0, 1); return { y: HORIZON + (NEAR - HORIZON) * p * p, s: 0.08 + 0.92 * p * p }; };
const laneX = (l: number, s: number) => GW / 2 + (l - 1) * 74 * s;

export class Ralsrusch implements Game {
    score = 0;
    over = false;
    lane = 1;
    x = 1;           // drawn lane, eased
    jump = 0;        // height of the jump, 0 on the rails
    vy = 0;
    speed = 0.35;    // of the world towards us, z per second
    dist = 0;
    bonus = 0;
    things: Thing[] = [];
    next = 0.6;
    t = 0;
    private r: () => number;
    constructor(seed: number) { this.r = rng(seed); }

    step(pad: Pad, hit: Pad) {
        if (this.over) return;
        this.t += DT;
        if (hit.left) this.lane = Math.max(0, this.lane - 1);
        if (hit.right) this.lane = Math.min(2, this.lane + 1);
        if ((hit.a || hit.up) && this.jump === 0) this.vy = 2.6;
        this.x += (this.lane - this.x) * Math.min(1, DT * 14);
        if (this.jump > 0 || this.vy > 0) { this.vy -= 9 * DT; this.jump = Math.max(0, this.jump + this.vy * DT); if (this.jump === 0) this.vy = 0; }
        this.speed = Math.min(1.2, 0.35 + this.t * 0.012);
        this.dist += this.speed * DT;
        this.score = Math.floor(this.dist * 100) + this.bonus;
        for (const th of this.things) th.z -= this.speed * DT;
        // what comes: never all three tracks blocked at once
        this.next -= this.speed * DT;
        if (this.next <= 0) {
            const lane = Math.floor(this.r() * 3), roll = this.r();
            const k = roll < 0.45 ? 'train' : roll < 0.75 ? 'bar' : 'lamp';
            const len = k === 'train' ? 0.12 + this.r() * 0.18 : 0.02;
            const busy = this.things.filter((th) => th.k === 'train' && th.z + th.len > 0.85).map((th) => th.lane);
            if (!(k === 'train' && new Set([...busy, lane]).size >= 3)) this.things.push({ lane, z: 1, k, len });
            this.next = 0.18 + this.r() * 0.25 - Math.min(0.1, this.t * 0.001);
        }
        // the draisine is at z 0..0.04 on its lane
        const me = Math.round(this.x);
        for (const th of this.things) {
            if (th.lane !== me || th.z > 0.04 || th.z + th.len < 0) continue;
            if (th.k === 'lamp') { th.z = -9; this.bonus += 50; continue; }
            if (th.k === 'bar' && this.jump > 0.25) continue;
            if (th.k === 'train' || th.k === 'bar') this.over = true;
        }
        this.things = this.things.filter((th) => th.z + th.len > -0.05);
    }

    bot(): Pad {
        // keep off a track with a train or barrier close ahead; take a lamp if it's free
        const near = (l: number, k?: string) => this.things.some((th) => th.lane === l && th.z < 0.3 && th.z + th.len > 0 && (!k || th.k === k));
        const pad = { ...NO_PAD };
        if (near(this.lane, 'train')) {
            const free = [this.lane - 1, this.lane + 1].filter((l) => l >= 0 && l <= 2 && !near(l, 'train'));
            if (free.length) { if (free[0]! < this.lane) pad.left = true; else pad.right = true; }
        } else if (this.things.some((th) => th.lane === this.lane && th.k === 'bar' && th.z < 0.1 && th.z > 0.02)) pad.a = true;
        return pad;
    }

    draw(g: CanvasRenderingContext2D, t: number) {
        clear(g, '#05040b');
        // the night sky, a low moon, the far forest
        const sky = g.createLinearGradient(0, 0, 0, HORIZON);
        sky.addColorStop(0, '#0b0820'); sky.addColorStop(1, '#2a1240');
        g.fillStyle = sky; g.fillRect(0, 0, GW, HORIZON);
        g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(186, 40, 12, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#0d1a14';
        for (let i = 0; i < 24; i++) { const x = i * 11 - ((this.dist * 40) % 11); g.beginPath(); g.moveTo(x, HORIZON); g.lineTo(x + 5, HORIZON - 10 - ((i * 7) % 9)); g.lineTo(x + 10, HORIZON); g.fill(); }
        // the sleepers rushing at us, the rails
        for (let i = 0; i < 14; i++) {
            const z = 1 - ((i / 14 + this.dist * 3) % 1);
            const d = depth(z);
            g.fillStyle = '#2a2033';
            g.fillRect(GW / 2 - 120 * d.s, d.y, 240 * d.s, Math.max(1, 5 * d.s));
        }
        g.strokeStyle = NEON.cyan; g.lineWidth = 1.5;
        for (let l = 0; l < 3; l++) for (const s of [-1, 1]) {
            const a = depth(1), b = depth(0);
            g.beginPath(); g.moveTo(laneX(l, a.s) + s * 18 * a.s, a.y); g.lineTo(laneX(l, b.s) + s * 18 * b.s, b.y); g.stroke();
        }
        // what comes, far first
        for (const th of [...this.things].sort((p, q) => q.z - p.z)) {
            const a = depth(th.z + th.len), b = depth(th.z);
            if (th.k === 'train') {
                const x0 = laneX(th.lane, b.s), w = 30 * b.s, h = 46 * b.s;
                g.fillStyle = '#3a1830'; g.fillRect(laneX(th.lane, a.s) - 30 * a.s, a.y - 46 * a.s, 60 * a.s, 46 * a.s);
                g.fillStyle = NEON.pink; g.fillRect(x0 - w, b.y - h, 2 * w, h);
                g.fillStyle = '#ffe9b0'; g.fillRect(x0 - w * 0.7, b.y - h * 0.3, w * 0.35, h * 0.12); g.fillRect(x0 + w * 0.35, b.y - h * 0.3, w * 0.35, h * 0.12);
            } else if (th.k === 'bar') {
                const x0 = laneX(th.lane, b.s);
                g.fillStyle = NEON.orange; g.fillRect(x0 - 28 * b.s, b.y - 14 * b.s, 56 * b.s, 6 * b.s);
                g.fillStyle = NEON.white; for (let i = 0; i < 4; i++) g.fillRect(x0 - 28 * b.s + i * 14 * b.s, b.y - 14 * b.s, 7 * b.s, 6 * b.s);
            } else {
                const x0 = laneX(th.lane, b.s);
                g.fillStyle = NEON.green; g.beginPath(); g.arc(x0, b.y - 16 * b.s, 7 * b.s, 0, Math.PI * 2); g.fill();
            }
        }
        // the draisine and its pumping handle
        const d = depth(0.02), x = laneX(this.x, d.s), y = d.y - 6 - this.jump * 50;
        g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x - 26, d.y - 4, 52, 6);
        g.fillStyle = NEON.amber; g.fillRect(x - 24, y - 14, 48, 14);
        g.fillStyle = '#1b1824'; g.fillRect(x - 20, y - 2, 10, 6); g.fillRect(x + 10, y - 2, 10, 6);
        const arm = Math.sin(t * 10) * 8;
        g.strokeStyle = NEON.white; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 14, y - 22 - arm); g.lineTo(x + 14, y - 22 + arm); g.stroke();
        g.fillRect(x - 2, y - 24, 4, 12);
        hud(g, this.score, `${Math.round(this.speed * 100)} km/h`, NEON.amber);
        if (this.over) gameOver(g, this.score, t);
    }
}

export const RALSRUSCH: GameDef = {
    id: 'ralsrusch', title: 'Rälsrusch', tag: '1P', colour: NEON.amber,
    blurb: 'Draisinen, nattåget och tre spår',
    howto: '← → byt spår · A hoppa över bommarna · ta signallyktorna',
    make: (seed) => new Ralsrusch(seed),
};
