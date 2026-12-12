// Spårväxel: four engines lay track behind them on a grid; turn left or right (the stick) and
// never run into a track. You are the pink one; the machine drives the other three. Outlive
// them for the round; each round they start a little faster.
import { clear, gameOver, hud, NEON, rng, text } from './kit.ts';
import { DT, GH, GW, NO_PAD, type Game, type GameDef, type Pad } from './types.ts';

const C = 4, NX = GW / C, NY = (GH - 20) / C, OY = 20;
const COLS = [NEON.pink, NEON.cyan, NEON.amber, NEON.green];
const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

type Rider = { x: number; y: number; d: number; alive: boolean };

export class Sparvaxel implements Game {
    score = 0;
    over = false;
    round = 1;
    grid = new Uint8Array(NX * NY);
    riders: Rider[] = [];
    acc = 0;
    pause = 1;      // before a round starts
    turn = 0;       // our next turn: −1 left, 1 right
    private r: () => number;
    constructor(seed: number) { this.r = rng(seed); this.start(); }
    private start() {
        this.grid.fill(0);
        this.riders = [
            { x: 10, y: NY - 10, d: 3, alive: true },
            { x: NX - 11, y: 10, d: 1, alive: true },
            { x: 10, y: 10, d: 0, alive: true },
            { x: NX - 11, y: NY - 10, d: 2, alive: true },
        ];
        this.riders.forEach((q, i) => { this.grid[q.y * NX + q.x] = i + 1; });
        this.pause = 1; this.turn = 0;
    }
    get period() { return Math.max(0.025, 0.06 - this.round * 0.004); }
    private free(x: number, y: number) { return x >= 0 && x < NX && y >= 0 && y < NY && !this.grid[y * NX + x]; }
    /** How many free cells straight ahead from (x, y) in direction d, up to n. */
    private room(x: number, y: number, d: number, n = 24) {
        let k = 0;
        for (let i = 1; i <= n; i++) { if (!this.free(x + DIRS[d]![0] * i, y + DIRS[d]![1] * i)) break; k++; }
        return k;
    }

    step(pad: Pad, hit: Pad) {
        if (this.over) return;
        void pad;
        if (hit.left) this.turn = -1;
        if (hit.right) this.turn = 1;
        if (this.pause > 0) { this.pause -= DT; return; }
        this.acc += DT;
        while (this.acc >= this.period) {
            this.acc -= this.period;
            this.tick();
            if (this.over) return;
        }
    }

    private tick() {
        const me = this.riders[0]!;
        if (this.turn) { me.d = (me.d + this.turn + 4) % 4; this.turn = 0; }
        // the machine's riders: keep going while there's room, else turn to the side with more
        for (let i = 1; i < 4; i++) {
            const q = this.riders[i]!;
            if (!q.alive) continue;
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
            this.grid[q.y * NX + q.x] = i + 1;
        });
        if (me.alive) this.score += 1;
        const others = this.riders.slice(1).filter((q) => q.alive).length;
        if (!me.alive) { this.over = true; return; }
        if (others === 0) { this.score += 500; this.round++; this.start(); }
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
        this.riders.forEach((q, i) => {
            if (!q.alive) return;
            g.fillStyle = NEON.white; g.fillRect(q.x * C - 1, OY + q.y * C - 1, C + 2, C + 2);
            g.fillStyle = COLS[i]!; g.fillRect(q.x * C, OY + q.y * C, C, C);
        });
        if (this.pause > 0) text(g, `OMGÅNG ${this.round}`, GW / 2, GH / 2, 18, NEON.white);
        hud(g, this.score, `omg ${this.round} · ${this.riders.filter((q) => q.alive).length} kvar`, NEON.pink);
        if (this.over) gameOver(g, this.score, t, 'KRASCH!');
    }
}

export const SPARVAXEL: GameDef = {
    id: 'sparvaxel', title: 'Spårväxel', tag: '4P', colour: NEON.orange,
    blurb: 'Fyra lok lägger spår: sist kvar vinner',
    howto: '← → sväng · du är det rosa loket · krocka inte med något spår',
    make: (seed) => new Sparvaxel(seed),
};
