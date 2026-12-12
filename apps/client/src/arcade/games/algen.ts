// Älgen: a moose wanders the forest eating lingonberries; each berry makes the trail behind it
// longer. Turn with the stick; walk into a tree or your own trail and it's over.
import { clear, gameOver, hud, NEON, rng } from './kit.ts';
import { DT, GW, NO_PAD, type Game, type GameDef, type Pad } from './types.ts';

const C = 16, NX = 15, NY = 18, OY = 22;   // cells of 16 px, under the bar

type P = [number, number];

export class Algen implements Game {
    score = 0;
    over = false;
    body: P[] = [[7, 12], [7, 13], [7, 14]];
    dir: P = [0, -1];
    want: P = [0, -1];
    grow = 0;
    berry: P = [7, 5];
    trees: P[] = [];
    acc = 0;
    private r: () => number;
    constructor(seed: number) {
        this.r = rng(seed);
        for (let i = 0; i < 9; i++) { const p: P = [Math.floor(this.r() * NX), Math.floor(this.r() * (NY - 6))]; if (p[0] !== 7) this.trees.push(p); }
        this.berry = this.free();
    }
    get period() { return Math.max(0.06, 0.16 - this.body.length * 0.002); }
    private taken(p: P) { return this.body.some((b) => b[0] === p[0] && b[1] === p[1]) || this.trees.some((b) => b[0] === p[0] && b[1] === p[1]); }
    private free(): P { for (let i = 0; i < 200; i++) { const p: P = [Math.floor(this.r() * NX), Math.floor(this.r() * NY)]; if (!this.taken(p)) return p; } return [0, 0]; }

    step(pad: Pad, hit: Pad) {
        if (this.over) return;
        const turn = (d: P) => { if (d[0] !== -this.dir[0] || d[1] !== -this.dir[1]) this.want = d; };
        if (hit.left || (pad.left && !this.dir[0])) turn([-1, 0]);
        if (hit.right || (pad.right && !this.dir[0])) turn([1, 0]);
        if (hit.up || (pad.up && !this.dir[1])) turn([0, -1]);
        if (hit.down || (pad.down && !this.dir[1])) turn([0, 1]);
        this.acc += DT;
        if (this.acc < this.period) return;
        this.acc = 0;
        this.dir = this.want;
        const h = this.body[0]!, n: P = [h[0] + this.dir[0], h[1] + this.dir[1]];
        if (n[0] < 0 || n[0] >= NX || n[1] < 0 || n[1] >= NY || this.taken(n)) { this.over = true; return; }
        this.body.unshift(n);
        if (n[0] === this.berry[0] && n[1] === this.berry[1]) { this.grow += 2; this.score += 10 * this.body.length; this.berry = this.free(); }
        if (this.grow > 0) this.grow--; else this.body.pop();
    }

    bot(): Pad {
        // towards the berry, never into something
        const h = this.body[0]!, pad = { ...NO_PAD };
        const options: [P, keyof Pad][] = [[[1, 0], 'right'], [[-1, 0], 'left'], [[0, 1], 'down'], [[0, -1], 'up']];
        const ok = (d: P) => { const n: P = [h[0] + d[0], h[1] + d[1]]; return n[0] >= 0 && n[0] < NX && n[1] >= 0 && n[1] < NY && !this.taken(n) && !(d[0] === -this.dir[0] && d[1] === -this.dir[1]); };
        const dist = (d: P) => Math.abs(h[0] + d[0] - this.berry[0]) + Math.abs(h[1] + d[1] - this.berry[1]);
        const best = options.filter(([d]) => ok(d)).sort((a, b) => dist(a[0]) - dist(b[0]))[0];
        if (best) pad[best[1]] = true;
        return pad;
    }

    draw(g: CanvasRenderingContext2D, t: number) {
        clear(g, '#04100a');
        g.fillStyle = '#0a1d12';
        for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) if ((x + y) % 2) g.fillRect(x * C, OY + y * C, C, C);
        for (const [x, y] of this.trees) {
            g.fillStyle = '#1f5a34'; g.beginPath(); g.moveTo(x * C + C / 2, OY + y * C + 1); g.lineTo(x * C + C - 2, OY + y * C + C - 3); g.lineTo(x * C + 2, OY + y * C + C - 3); g.fill();
            g.fillStyle = '#4a2a1a'; g.fillRect(x * C + C / 2 - 1, OY + y * C + C - 4, 2, 3);
        }
        const [bx, by] = this.berry;
        g.fillStyle = NEON.pink; g.beginPath(); g.arc(bx * C + C / 2, OY + by * C + C / 2, 4 + Math.sin(t * 6), 0, Math.PI * 2); g.fill();
        this.body.forEach(([x, y], i) => {
            g.fillStyle = i === 0 ? '#c8935a' : i % 2 ? NEON.green : '#2bc77a';
            g.fillRect(x * C + 2, OY + y * C + 2, C - 4, C - 4);
        });
        // the antlers on the head
        const [hx, hy] = this.body[0]!;
        g.strokeStyle = NEON.amber; g.lineWidth = 2;
        const cx = hx * C + C / 2, cy = OY + hy * C + C / 2;
        g.beginPath(); g.moveTo(cx - 3, cy - 3); g.lineTo(cx - 8, cy - 8); g.moveTo(cx + 3, cy - 3); g.lineTo(cx + 8, cy - 8); g.stroke();
        hud(g, this.score, `längd ${this.body.length}`, NEON.green);
        if (this.over) gameOver(g, this.score, t);
    }
}

export const ALGEN: GameDef = {
    id: 'algen', title: 'Älgen', tag: '1P', colour: NEON.green,
    blurb: 'Lingon i skogen, spåret växer',
    howto: '← → ↑ ↓ styr älgen · ät lingonen · gå inte in i spåret eller träden',
    make: (seed) => new Algen(seed),
};
