import { gameOver, hud, rng, text } from './kit.ts';
import { LIVERY, SPARVAXEL_CARD } from './sparvaxelPreview.ts';
import { DT, NO_PAD, type GameDef, type Pad, type SeatGame } from './types.ts';

export const NX = 44, NY = 32;
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
export const JUMP = 4;
const engine = (x: number, y: number, d: number) => ({ x, y, d, alive: true, air: 0, charges: 1 });
type Rider = ReturnType<typeof engine>;
const start = () => [engine(6, NY - 6, 3), engine(NX - 7, 5, 1), engine(5, 4, 0), engine(NX - 6, NY - 5, 2)];
const cell = (q: Rider) => q.x + q.y * NX;

export class Sparvaxel implements SeatGame {
    score = 0;
    over = false;
    round = 1;
    winner = -1;
    grid = new Uint8Array(NX * NY);
    riders = start();
    tickets: number[] = [];
    acc = 0;
    pause = 0;
    turns = [0, 0, 0, 0];
    private jump = [false, false, false, false];
    humans = [true, false, false, false];
    scores = [0, 0, 0, 0];
    view = 0;
    private laid: number[] = [];
    private all = true;
    private r: () => number;
    constructor(seed: number) { this.r = rng(seed); this.start(); }

    private start() {
        this.grid.fill(0);
        this.riders = start();
        this.riders.forEach((q, i) => { this.grid[cell(q)] = i + 1 + (q.d % 2) * 4; });
        this.tickets = [6 + NX * 16, 37 + NX * 15, 21 + NX * 4, 22 + NX * 27, 21 + NX * 16];
        if (this.round > 1) {
            // Different lines to fight over each round, mirrored around the centre.
            const a = 8 + Math.floor(this.r()*10) + NX*(6 + Math.floor(this.r()*6));
            const b = 8 + Math.floor(this.r()*10) + NX*(19 + Math.floor(this.r()*6));
            this.tickets = [a, this.grid.length-1-a, b, this.grid.length-1-b, 21+NX*16];
        }
        this.acc = 0; this.pause = 2;
        this.turns.fill(0); this.jump.fill(false);
        this.all = true; this.laid = [];
    }
    get period() { return Math.max(.075, .14 - this.round * .008); }

    private free(x: number, y: number) {
        return x >= 0 && x < NX && y >= 0 && y < NY && !this.grid[y * NX + x];
    }

    // Prefer long exits and tickets. Later rounds take tighter corners and use jumps to escape.
    private steer(q: Rider): Pad {
        const pad = { ...NO_PAD };
        if (!q.alive || this.pause > 0 || q.air) return pad;
        const room = (turn: number) => {
            const [dx, dy] = DIRS[(q.d + turn + 4) % 4]!;
            let n = 0, bonus = 0;
            for (let j = 1; j <= 14; j++) {
                const x = q.x + dx * j, y = q.y + dy * j;
                if (!this.free(x, y)) break;
                if (this.tickets.includes(x + NX * y)) bonus = 5;
                n++;
            }
            return n + bonus;
        };
        const ahead = room(0), left = room(-1), right = room(1);
        const [dx, dy] = DIRS[q.d]!;
        if (!ahead && q.charges && this.free(q.x + JUMP * dx, q.y + JUMP * dy) && Math.max(left, right) < 7) pad.a = true;
        else if (ahead <= Math.max(0, 3 - this.round) || Math.max(left, right) > ahead + 8) {
            if (Math.max(left, right) > ahead) {
                pad.left = left > right || (left === right && this.r() < .5);
                pad.right = !pad.left;
            }
        }
        return pad;
    }

    bot() { return this.steer(this.riders[0]!); }
    step(pad: Pad, hit: Pad) { this.stepSeats([pad], [hit]); }

    stepSeats(pads: (Pad | null)[], hits: (Pad | null)[]) {
        if (this.over) return;
        for (let i = 0; i < 4; i++) {
            this.humans[i] = i === 0 || !!pads[i];
            const h = hits[i];
            if (h?.left || h?.right) this.turns[i] = h.left ? -1 : 1;
            if (h?.a && this.pause <= 0) this.jump[i] = true;
        }
        if (this.pause > 0) { this.pause = Math.max(0, this.pause - DT); return; }
        this.acc += DT;
        if (this.acc < this.period) return;
        this.acc -= this.period;

        // Reserve all destinations before writing any track. Airborne engines pass over rails,
        // leave a real gap and must land on empty ground. A turn in flight is buffered.
        const next = this.riders.map((q, i) => {
            if (!q.alive) return null;
            if (!q.air) {
                const bot = this.humans[i] ? null : this.steer(q);
                const turn = bot ? Number(bot.right) - Number(bot.left) : this.turns[i]!;
                q.d = (q.d + turn + 4) % 4;
                if (q.charges && (bot ? bot.a : this.jump[i])) { q.air = JUMP; q.charges--; }
                this.turns[i] = 0;
            }
            this.jump[i] = false;
            if (q.air) q.air--;
            const [dx, dy] = DIRS[q.d]!;
            return { x: q.x + dx, y: q.y + dy, air: q.air };
        });
        this.riders.forEach((q, i) => {
            const n = next[i];
            if (!n) return;
            const clash = next.some((m, j) => j !== i && m && m.x === n.x && m.y === n.y && !!m.air === !!n.air);
            if (clash || (!n.air && !this.free(n.x, n.y)) || n.x < 0 || n.y < 0 || n.x >= NX || n.y >= NY) {
                q.alive = false; return;
            }
            q.x = n.x; q.y = n.y;
            this.scores[i]!++;
            if (q.air) return;
            const k = cell(q);
            // Owner and rail orientation share one digit, even in a full snapshot.
            this.grid[k] = i + 1 + (q.d % 2) * 4;
            this.laid.push(k, this.grid[k]!);
            const ticket = this.tickets.indexOf(k);
            if (ticket >= 0) {
                this.tickets.splice(ticket, 1);
                q.charges = Math.min(3, q.charges + 1);
                this.scores[i]! += 20;
            }
        });
        const alive = this.riders.filter(q => q.alive);
        if (!this.riders.some((q, i) => q.alive && this.humans[i])) this.over = true;
        else if (alive.length === 1) {
            this.winner = this.riders.indexOf(alive[0]!);
            this.scores[this.winner]! += 150;
            this.round++; this.start();
        }
        this.score = this.scores[0]!;
    }

    // Canvas fallback when WebGL is unavailable.
    draw(g: CanvasRenderingContext2D, t: number) {
        g.fillStyle = '#123d42'; g.fillRect(0, 0, 240, 320);
        g.fillStyle = '#ffefce'; g.fillRect(10, 80, NX * 5, NY * 5);
        this.grid.forEach((v, k) => {
            if (!v) return;
            g.fillStyle = LIVERY[(v - 1) % 4]!; g.fillRect(10 + k % NX * 5, 80 + Math.floor(k / NX) * 5, 5, 5);
        });
        for (const k of this.tickets) text(g, '★', 12 + k % NX * 5, 83 + Math.floor(k / NX) * 5, 10, '#ab6600');
        this.riders.forEach((q, i) => {
            if (q.alive) text(g, '▶▼◀▲'[q.d]!, 12 + q.x * 5, 83 + q.y * 5, 12, i === this.view ? '#000' : LIVERY[i]!);
        });
        hud(g, this.scoreOf(this.view), 'Hopp ' + this.riders[this.view]!.charges);
        if (this.pause) text(g, 'OMGÅNG ' + this.round, 120, 55, 16, 'white');
        if (this.over) gameOver(g, this.scoreOf(this.view), t, 'KRASCH!');
    }

    scoreOf(seat: number) { return this.scores[seat] ?? 0; }
    packAll() { this.all = true; }
    pack() {
        const data = JSON.stringify({
            w: this.winner, r: this.riders, s: this.scores, n: this.round, p: this.pause, o: this.over,
            h: this.humans, a: this.acc, t: this.tickets,
            g: this.all ? this.grid.join('') : this.laid,
        });
        this.all = false; this.laid = [];
        return data;
    }
    unpack(s: string) {
        const b = JSON.parse(s);
        if (!Array.isArray(b.r) || b.r.length !== 4 || !b.r.every((q: Rider) =>
            q && DIRS[q.d] && Number.isInteger(q.d) && q.x >= 0 && q.x < NX && q.y >= 0 && q.y < NY)) return;
        if (!Number.isInteger(b.n) || b.n < 1 || !Number.isFinite(b.a) || !Number.isFinite(b.p) || typeof b.o !== 'boolean') return;
        if (![b.h, b.s].every(v => Array.isArray(v) && v.length === 4) || !Array.isArray(b.t) || b.t.length > 5) return;
        if (!b.s.every(Number.isSafeInteger) || !b.t.every(Number.isSafeInteger)
            || !b.r.every((q: Rider) => [q.x,q.y,q.air,q.charges].every(Number.isInteger) && q.air >= 0 && q.air < JUMP && q.charges >= 0 && q.charges <= 3)) return;
        if (typeof b.g === 'string' && b.g.length === this.grid.length && /^[0-8]+$/.test(b.g)) {
            for (let i = 0; i < b.g.length; i++) this.grid[i] = b.g.charCodeAt(i) - 48;
        } else if (Array.isArray(b.g) && b.g.length % 2 === 0 && b.g.every((v: number, i: number) =>
            Number.isInteger(v) && v >= 0 && v < (i % 2 ? 9 : this.grid.length))) {
            for (let i = 0; i + 1 < b.g.length; i += 2) this.grid[b.g[i]] = b.g[i + 1];
        } else return;
        this.winner = Number.isInteger(b.w) && b.w >= 0 && b.w < 4 ? b.w : -1;
        this.riders = b.r; this.scores = b.s; this.round = b.n; this.pause = b.p; this.over = b.o;
        this.humans = b.h; this.acc = b.a; this.tickets = b.t;
        this.score = this.scoreOf(0);
    }
}

export const SPARVAXEL: GameDef = { ...SPARVAXEL_CARD, make: seed => new Sparvaxel(seed) };
