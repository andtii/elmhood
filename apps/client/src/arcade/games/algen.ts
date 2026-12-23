import { gameOver, hud, rng } from './kit.ts';
import { DT, NO_PAD, type Game, type GameDef, type Pad } from './types.ts';
import { ALGEN_CABINET, forest, NX, NY, type Cell } from './algenPreview.ts';

const directions = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] } satisfies Record<string, Cell>;
const keys = Object.keys(directions) as (keyof typeof directions)[];
const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];
const inside = ([x, y]: Cell) => x >= 0 && x < NX && y >= 0 && y < NY;
export const SEASONS = ['Sommar', 'Höst', 'Vinter', 'Vår'];
export const GOAL = 5;
const SLOW = 0.42;
export type Cue = 'jump' | 'fruit' | 'season' | 'crash' | 'turn';

export class Algen implements Game {
    score = 0;
    over = false;
    cause = '';
    body: Cell[] = [
        [6, 11],
        [6, 12],
        [6, 13],
    ];
    previous = this.body;
    dir: Cell = directions.up;
    private turns: Cell[] = [];
    berry: Cell = [6, 6];
    trees: Cell[] = [];
    acc = 0;
    eaten = 0;
    combo = 0;
    chain = 0;
    focus = 1;
    jumps = 2;
    queued = false;
    grace = 0.9;
    slowing = false;
    sound?: (cue: Cue) => void;
    private random: () => number;

    constructor(seed: number) {
        this.random = rng(seed);
        this.grove();
    }
    get season() {
        return Math.floor(this.eaten / GOAL) % SEASONS.length;
    }
    get gold() {
        return this.eaten % GOAL === GOAL - 1;
    }
    get period() {
        return Math.max(0.123, 0.235 - this.eaten * 0.004);
    }
    progress(remainder: number) {
        if (this.over || this.grace > 0) return 1;
        return Math.min(1, (this.acc + remainder * (this.slowing ? SLOW : 1)) / this.period);
    }
    private blocked(p: Cell) {
        return this.body.some((b) => same(b, p)) || this.trees.some((b) => same(b, p));
    }
    private grove() {
        this.trees = [];
        // Scatter on alternate rows and columns. Every row of trees has a clear lane beside it.
        const pool: Cell[] = [];
        for (let x = 1; x < NX; x += 2)
            for (let y = 1; y < NY; y += 2) {
                if (this.body.every(([a, b]) => Math.abs(x - a) + Math.abs(y - b) > 2)) pool.push([x, y]);
            }
        while (pool.length && this.trees.length < 8 + Math.min(10, Math.floor(this.eaten / GOAL) * 2))
            this.trees.push(...pool.splice(Math.floor(this.random() * pool.length), 1));
    }
    private nextBerry() {
        const [hx, hy] = this.body[0]!,
            pool: Cell[] = [];
        for (let x = 0; x < NX; x++)
            for (let y = 0; y < NY; y++) {
                if (!this.blocked([x, y]) && Math.abs(hx - x) + Math.abs(hy - y) >= 3) pool.push([x, y]);
            }
        this.berry = pool[Math.floor(this.random() * pool.length)]!;
    }
    get landing() {
        const [x, y] = this.body[0]!,
            [dx, dy] = this.turns[0] ?? this.dir;
        const near: Cell = [x + dx, y + dy],
            far: Cell = [x + dx * 2, y + dy * 2];
        const leap = this.queued && inside(far) && !same(near, this.berry);
        const next = leap ? far : near;
        let cause = '';
        if (!inside(next)) cause = 'I sjön!';
        else if (this.trees.some((p) => same(p, next))) cause = 'Rakt i en gran!';
        else if (this.body.slice(0, -1).some((p) => same(p, next))) cause = 'Mitt i flocken!';
        return { next, leap, cause };
    }
    step(pad: Pad, hit: Pad) {
        if (this.over) return;
        // Queue corners even if both taps come between two steps.
        for (const k of keys) {
            const d = directions[k],
                last = this.turns.at(-1) ?? this.dir;
            if ((hit[k] || (pad[k] && !this.turns.length)) && this.turns.length < 2 && d[0] !== last[0] && d[1] !== last[1])
                this.turns.push(d);
        }
        if (hit.a && this.jumps) this.queued = true;
        if (this.grace > 0) {
            this.grace -= DT;
            return;
        }
        const slow = (this.slowing = pad.b && this.focus > 0);
        if (slow) this.focus = Math.max(0, this.focus - DT / 3);
        this.chain = Math.max(0, this.chain - DT);
        this.acc += DT * (slow ? SLOW : 1);
        if (this.acc < this.period) return;
        this.acc -= this.period;
        const { next, leap, cause } = this.landing;
        const turn = this.turns.shift();
        if (turn) this.dir = turn;
        this.queued = false;
        const ate = same(next, this.berry);
        if (cause) {
            this.cause = cause;
            this.over = true;
            this.sound?.('crash');
            return;
        }
        if (leap) {
            this.jumps--;
            this.sound?.('jump');
        } else if (turn) this.sound?.('turn');
        this.previous = this.body;
        this.body = [next, ...this.body];
        if (!ate) {
            this.body.pop();
            return;
        }
        this.combo = this.chain > 0 ? Math.min(5, this.combo + 1) : 1;
        this.chain = 4;
        const gold = this.gold;
        this.score += (gold ? 100 : 40) * this.combo;
        this.eaten++;
        this.jumps = Math.min(2, this.jumps + 1);
        this.focus = Math.min(1, this.focus + 0.45);
        if (gold) {
            // The oldest calves stay behind as the season turns.
            this.body.length = Math.min(this.body.length, 6 + Math.min(20, Math.floor(this.eaten / GOAL)));
            this.grove();
            this.previous = this.body;
            this.grace = 0.55;
        }
        this.sound?.(gold ? 'season' : 'fruit');
        this.nextBerry();
    }

    bot(): Pad {
        const pad = { ...NO_PAD };
        if (this.turns.length) return pad;
        const [x, y] = this.body[0]!;
        let best = Infinity;
        for (const k of keys) {
            const [dx, dy] = directions[k],
                p: Cell = [x + dx, y + dy];
            if (!inside(p) || this.blocked(p) || (dx === -this.dir[0] && dy === -this.dir[1])) continue;
            const distance = Math.abs(p[0] - this.berry[0]) + Math.abs(p[1] - this.berry[1]);
            if (distance < best) {
                best = distance;
                Object.assign(pad, NO_PAD);
                pad[k] = true;
            }
        }
        return pad;
    }

    draw(g: CanvasRenderingContext2D, t: number) {
        forest(g, t, this.body, this.trees, this.berry, this.gold);
        hud(g, this.score, SEASONS[this.season] + ' ' + this.jumps + ' hopp', ALGEN_CABINET.colour);
        if (this.over) gameOver(g, this.score, t);
    }
}

export const ALGEN: GameDef = {
    ...ALGEN_CABINET,
    howto: 'Pilar styr · A / mellanslag hoppar · B / Shift bromsar · plocka lingon',
    padHow: (k) => `${k.go} styr · ${k.a} hoppar · ${k.b} bromsar · plocka lingon`,
    make: (seed) => new Algen(seed),
};
