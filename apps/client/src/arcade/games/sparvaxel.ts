// Spårväxel: four engines lay track behind them on a grid; turn left or right (the stick) and
// never run into a track. The host is the pink one; whoever else sits at the machine drives the
// next engine, and the machine the rest. The last one running wins the round; each round they
// start a little faster. It is over when no player's engine runs any more.
import { clear, gameOver, hud, NEON, rng, text } from './kit.ts';
import { DT, GH, GW, NO_PAD, type GameDef, type Pad, type SeatGame } from './types.ts';

const C = 4, NX = GW / C, NY = (GH - 20) / C, OY = 20;
const COLS = [NEON.pink, NEON.cyan, NEON.amber, NEON.green];
const NAMES = ['ROSA', 'TURKOS', 'GUL', 'GRÖN'];
const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

type Rider = { x: number; y: number; d: number; alive: boolean };

export class Sparvaxel implements SeatGame {
    score = 0;
    over = false;
    round = 1;
    grid = new Uint8Array(NX * NY);
    riders: Rider[] = [];
    acc = 0;
    pause = 1;      // before a round starts
    /** each engine's next turn: −1 left, 1 right */
    turns = [0, 0, 0, 0];
    /** whether a player (not the machine) drives each engine */
    humans = [true, false, false, false];
    /** each engine's score: a point a step, 500 for the round */
    scores = [0, 0, 0, 0];
    view = 0;
    /** cells laid since the last pack (index, engine), and whether the next pack holds them all */
    private laid: number[] = [];
    private all = true;
    private r: () => number;
    constructor(seed: number) { this.r = rng(seed); this.start(); }
    private lay(i: number, v: number) { this.grid[i] = v; this.laid.push(i, v); }
    private start() {
        this.grid.fill(0);
        this.riders = [
            { x: 10, y: NY - 10, d: 3, alive: true },
            { x: NX - 11, y: 10, d: 1, alive: true },
            { x: 10, y: 10, d: 0, alive: true },
            { x: NX - 11, y: NY - 10, d: 2, alive: true },
        ];
        this.riders.forEach((q, i) => { this.grid[q.y * NX + q.x] = i + 1; });
        this.pause = 1; this.turns = [0, 0, 0, 0];
        this.all = true; this.laid = [];
    }
    get period() { return Math.max(0.025, 0.06 - this.round * 0.004); }
    private free(x: number, y: number) { return x >= 0 && x < NX && y >= 0 && y < NY && !this.grid[y * NX + x]; }
    /** How many free cells straight ahead from (x, y) in direction d, up to n. */
    private room(x: number, y: number, d: number, n = 24) {
        let k = 0;
        for (let i = 1; i <= n; i++) { if (!this.free(x + DIRS[d]![0] * i, y + DIRS[d]![1] * i)) break; k++; }
        return k;
    }

    step(pad: Pad, hit: Pad) { this.stepSeats([pad, null, null, null], [hit, null, null, null]); }

    stepSeats(pads: (Pad | null)[], hits: (Pad | null)[]) {
        if (this.over) return;
        for (let i = 0; i < 4; i++) {
            this.humans[i] = i === 0 || !!pads[i];
            const h = hits[i];
            if (!h) continue;
            if (h.left) this.turns[i] = -1;
            if (h.right) this.turns[i] = 1;
        }
        if (this.pause > 0) { this.pause -= DT; return; }
        this.acc += DT;
        while (this.acc >= this.period) {
            this.acc -= this.period;
            this.tick();
            if (this.over) return;
        }
    }

    private tick() {
        for (let i = 0; i < 4; i++) {
            const q = this.riders[i]!, t = this.turns[i]!;
            if (this.humans[i] && t) q.d = (q.d + t + 4) % 4;
            this.turns[i] = 0;
        }
        // the machine's riders: keep going while there's room, else turn to the side with more
        for (let i = 1; i < 4; i++) {
            const q = this.riders[i]!;
            if (!q.alive || this.humans[i]) continue;
            const ahead = this.room(q.x, q.y, q.d), l = this.room(q.x, q.y, (q.d + 3) % 4), r = this.room(q.x, q.y, (q.d + 1) % 4);
            if (ahead < 3 + Math.floor(this.r() * 3) || (this.r() < 0.02 && Math.max(l, r) > ahead)) {
                if (l > ahead || r > ahead) q.d = l > r || (l === r && this.r() < 0.5) ? (q.d + 3) % 4 : (q.d + 1) % 4;
            }
        }
        // everyone moves at once; two into one cell both crash
        const next = this.riders.map((q) => (q.alive ? [q.x + DIRS[q.d]![0], q.y + DIRS[q.d]![1]] : null));
        this.riders.forEach((q, i) => {
            const n = next[i];
            if (!q.alive || !n) return;
            const clash = next.some((m, j) => j !== i && m && m[0] === n[0] && m[1] === n[1]);
            if (!this.free(n[0]!, n[1]!) || clash) { q.alive = false; return; }
            q.x = n[0]!; q.y = n[1]!;
            this.lay(q.y * NX + q.x, i + 1);
        });
        this.riders.forEach((q, i) => { if (q.alive) this.scores[i]! += 1; });
        const alive = this.riders.filter((q) => q.alive).length;
        const players = this.riders.filter((q, i) => q.alive && this.humans[i]).length;
        if (players === 0) this.over = true;
        else if (alive <= 1) {
            this.riders.forEach((q, i) => { if (q.alive) this.scores[i]! += 500; });
            this.round++; this.start();
        }
        this.score = this.scores[0]!;
    }

    bot(): Pad {
        const me = this.riders[0]!, pad = { ...NO_PAD };
        if (!me.alive || this.pause > 0) return pad;
        const ahead = this.room(me.x, me.y, me.d), l = this.room(me.x, me.y, (me.d + 3) % 4), r = this.room(me.x, me.y, (me.d + 1) % 4);
        if (ahead < 4 && (l > ahead || r > ahead)) { if (l >= r) pad.left = true; else pad.right = true; }
        return pad;
    }

    draw(g: CanvasRenderingContext2D, t: number) {
        clear(g, '#05050a');
        g.fillStyle = '#0c0b16';
        for (let x = 0; x < NX; x += 5) g.fillRect(x * C, OY, 1, GH - OY);
        for (let y = 0; y < NY; y += 5) g.fillRect(0, OY + y * C, GW, 1);
        for (let i = 0; i < this.grid.length; i++) {
            const v = this.grid[i]!;
            if (!v) continue;
            g.fillStyle = COLS[v - 1]!;
            g.fillRect((i % NX) * C, OY + Math.floor(i / NX) * C, C, C);
        }
        const v = this.view;
        this.riders.forEach((q, i) => {
            if (!q.alive) return;
            g.fillStyle = NEON.white; g.fillRect(q.x * C - 1, OY + q.y * C - 1, C + 2, C + 2);
            g.fillStyle = COLS[i]!; g.fillRect(q.x * C, OY + q.y * C, C, C);
            if (i === v && this.pause > 0) text(g, 'DU', q.x * C + 2, OY + q.y * C - 9, 9, COLS[i]!);
        });
        if (this.pause > 0) {
            text(g, `OMGÅNG ${this.round}`, GW / 2, GH / 2, 18, NEON.white);
            if (this.humans.filter(Boolean).length > 1) text(g, `DU ÄR ${NAMES[v]}`, GW / 2, GH / 2 + 20, 11, COLS[v]!);
        }
        hud(g, this.scores[v]!, `omg ${this.round} · ${this.riders.filter((q) => q.alive).length} kvar`, COLS[v]);
        if (this.over) gameOver(g, this.scores[v]!, t, 'KRASCH!');
        else if (!this.riders[v]!.alive) text(g, 'KRASCH! DU TITTAR PÅ', GW / 2, GH - 10, 10, NEON.amber);
    }

    scoreOf(seat: number) { return this.scores[seat] ?? 0; }
    packAll() { this.all = true; }
    /** The engines, scores and round; the whole grid when asked for (a new round, somebody new),
     *  else the cells laid since the last pack. */
    pack(): string {
        const body: { r: number[]; s: number[]; n: number; p: number; o: number; h: number[]; g?: string; c?: number[] } = {
            r: this.riders.flatMap((q) => [q.x, q.y, q.d, q.alive ? 1 : 0]), s: this.scores, n: this.round,
            p: this.pause > 0 ? 1 : 0, o: this.over ? 1 : 0, h: this.humans.map((x) => (x ? 1 : 0)),
        };
        if (this.all) body.g = Array.from(this.grid, (x) => String(x)).join('');
        else body.c = this.laid;
        this.all = false; this.laid = [];
        return JSON.stringify(body);
    }
    unpack(s: string) {
        const b = JSON.parse(s) as { r: number[]; s: number[]; n: number; p: number; o: number; h: number[]; g?: string; c?: number[] };
        if (!b || !Array.isArray(b.r) || b.r.length !== 16) return;
        if (typeof b.g === 'string' && b.g.length === this.grid.length) for (let i = 0; i < b.g.length; i++) this.grid[i] = b.g.charCodeAt(i) - 48;
        if (Array.isArray(b.c)) for (let i = 0; i + 1 < b.c.length; i += 2) { const k = b.c[i]!; if (k >= 0 && k < this.grid.length) this.grid[k] = b.c[i + 1]!; }
        this.riders = [0, 1, 2, 3].map((i) => ({ x: b.r[i * 4]!, y: b.r[i * 4 + 1]!, d: b.r[i * 4 + 2]!, alive: b.r[i * 4 + 3] === 1 }));
        this.scores = b.s.slice(0, 4); this.round = b.n; this.pause = b.p ? 1 : 0; this.over = b.o === 1;
        this.humans = b.h.slice(0, 4).map((x) => x === 1);
        this.score = this.scores[0] ?? 0;
    }
}

export const SPARVAXEL: GameDef = {
    id: 'sparvaxel', title: 'Spårväxel', tag: '4P', colour: NEON.orange, seats: 4,
    blurb: 'Fyra lok lägger spår: sist kvar vinner',
    howto: '← → sväng · krocka inte med något spår · upp till fyra vid maskinen kör mot varandra',
    make: (seed) => new Sparvaxel(seed),
};
