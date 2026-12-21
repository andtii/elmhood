// Fixed 60 Hz. Distances are metres from the leading axle, speed in m/s.
import { clamp, gameOver, hud, NEON, rng } from './kit.ts';
import { railCard, railPicture } from './railCard.ts';
import { DT, NO_PAD, type Game, type GameDef, type Pad } from './types.ts';

export type Thing = { lane: number; z: number; k: 'train' | 'bar' | 'lamp' | 'heart'; len: number; passed?: boolean };
export type Cue = 'jump' | 'land' | 'switch' | 'lamp' | 'turbo' | 'hit' | 'smash' | 'clear' | 'heart';
export const CHARGE = 5;
export const TURBO = 4;
export const STAGE = 480;

export class Ralsrusch implements Game {
    score = 0;
    over = false;
    lane = 1;
    x = 1;
    jump = 0;
    vy = 0;
    speed = 18;
    dist = 0;
    bonus = 0;
    lives = 3;
    invulnerable = 0;
    lamps = 0;
    charge = 0;
    turbo = 0;
    chain = 0;
    things: Thing[] = [];
    cue?: (event: Cue) => void;
    private next = 54;
    private row = 0;
    private route = 1;
    private buffer = 0;
    private r: () => number;
    constructor(seed: number) { this.r = rng(seed); }

    get stage() { return Math.floor(this.dist / STAGE); }
    get cruise() { return Math.min(37, 18 + this.dist / 105); }

    // One marked route always stays clear of trains and moves at most one
    // track per row. The other tracks sometimes offer an extra lamp for a jump.
    private spawn(z: number) {
        const i = this.row++;
        const add = (lane: number, k: Thing['k'], offset = 0) =>
            this.things.push({ lane, k, z: z + offset, len: k === 'train' ? 8 : .5 });
        if (i === 1) this.route = 0;
        else if (i > 2 && this.r() < .75) this.route = this.route === 1 ? (this.r() < .5 ? 0 : 2) : 1;
        const hurdle = i === 2 || (i > 3 && this.r() < .32);
        add(this.route, 'lamp', -4);
        if (hurdle) add(this.route, 'bar');
        // Catch a repair in mid-air on every eighth row.
        if (i % 8 === 6) add(this.route, 'heart', 1);
        if (i > 0) {
            const others = [0, 1, 2].filter(l => l !== this.route);
            if (i === 1 || this.r() < .5) others.reverse();
            add(others[0]!, 'train');
            if (i > 2 && this.r() < Math.min(.85, .4 + this.stage * .13)) {
                if (this.r() < .48) add(others[1]!, 'train');
                else { add(others[1]!, 'bar'); add(others[1]!, 'lamp', 4); }
            }
        }
        this.next += Math.max(28, 35 - this.stage * 1.5) + this.r() * 5;
    }

    step(_pad: Pad, hit: Pad) {
        if (this.over) return;
        this.invulnerable = Math.max(0, this.invulnerable - DT);
        this.turbo = Math.max(0, this.turbo - DT);
        if (hit.b && this.charge === CHARGE && !this.turbo) {
            this.charge = 0;
            this.turbo = TURBO;
            this.cue?.('turbo');
        }
        const lane = clamp(this.lane + Number(hit.right) - Number(hit.left), 0, 2);
        if (this.lane !== lane) this.cue?.('switch');
        this.lane = lane;
        this.x += clamp(lane - this.x, -DT * 5, DT * 5);
        this.buffer = hit.a || hit.up ? .12 : Math.max(0, this.buffer - DT);
        if (this.buffer && !this.jump) {
            this.buffer = 0;
            this.vy = 11;
            this.cue?.('jump');
        }
        if (this.jump || this.vy) {
            this.vy -= 30 * DT;
            this.jump = Math.max(0, this.jump + this.vy * DT);
            if (!this.jump) { this.vy = 0; this.cue?.('land'); }
        }
        this.speed = this.cruise * (this.turbo ? 1.32 : this.invulnerable > 1 ? .7 : 1);
        const travel = this.speed * DT;
        this.dist += travel;
        for (const th of this.things) th.z -= travel;
        while (this.next - this.dist < 95) this.spawn(this.next - this.dist);
        for (const th of this.things) {
            if (th.passed || th.z > .95) continue;
            if (th.z + th.len < -.8) {
                if (th.k === 'lamp' && th.z + th.len + travel >= -.8) this.chain = 0;
                continue;
            }
            if (th.k === 'lamp') {
                if (!this.turbo && Math.abs(th.lane - this.x) > .53) continue;
                th.passed = true;
                this.lamps++;
                if (!this.turbo) this.charge = Math.min(CHARGE, this.charge + 1);
                this.bonus += 10 * Math.min(4, ++this.chain);
                this.cue?.('lamp');
            } else if (th.k === 'heart') {
                if (Math.abs(th.lane - this.x) > .53 || this.jump < 1.15) continue;
                th.passed = true;
                this.lives = Math.min(3, this.lives + 1);
                this.bonus += 50;
                this.cue?.('heart');
            } else if (Math.abs(th.lane - this.x) < .57) {
                if (this.turbo) {
                    th.passed = true;
                    this.bonus += 20;
                    this.cue?.('smash');
                } else if (th.k === 'bar' && this.jump > .72) {
                    th.passed = true;
                    this.bonus += 25;
                    this.cue?.('clear');
                } else if (!this.invulnerable) {
                    th.passed = true;
                    this.chain = 0;
                    this.invulnerable = 1.65;
                    this.over = --this.lives === 0;
                    this.cue?.('hit');
                    if (this.over) break;
                }
            }
        }
        this.things = this.things.filter(th => !th.passed && th.z + th.len > -7);
        this.score = Math.floor(this.dist) + this.bonus;
    }

    bot(): Pad {
        const pad = { ...NO_PAD };
        const target = this.things.find(th => th.k === 'lamp' && th.z > 0);
        if (target && target.z < this.speed * .65) {
            pad.left = target.lane < this.lane;
            pad.right = target.lane > this.lane;
        }
        pad.a = this.things.some(th => (th.k === 'bar' || th.k === 'heart') && th.lane === this.lane && th.z > 0 && th.z < this.speed * .36);
        pad.b = this.charge === CHARGE && !this.turbo;
        return pad;
    }

    draw(g: CanvasRenderingContext2D, t: number) {
        railPicture(g, t, this);
        hud(g, this.score, '♥'.repeat(this.lives) + '  ' + this.charge + '/' + CHARGE, NEON.amber);
        if (this.over) gameOver(g, this.score, t);
    }
}

export const RALSRUSCH: GameDef = { ...railCard, make: seed => new Ralsrusch(seed) };
