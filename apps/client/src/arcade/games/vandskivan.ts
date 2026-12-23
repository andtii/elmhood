import { clamp, rng } from './kit.ts';
import { ARRIVE, LEAVE, depotCard, drawYard, stallAng } from './depotCard.ts';
import { DT, NO_PAD, type Game, type GameDef, type Pad } from './types.ts';

type Engine = { col: number; phase: 'in' | 'wait' | 'out'; t: number };
type Cue = 'tick' | 'whistle' | 'miss' | 'win' | 'brake' | 'warning';

export class Vandskivan implements Game {
    score = 0;
    over = false;
    lamps = 3;
    order = [0,1,2,3,4];
    aim = 2;
    ang = stallAng(2);
    sent = 0;
    streak = 0;
    bestRun = 0;
    brake = 1;
    queued = false;
    flash = 0;
    award = 0;
    result = '';
    sound?: (cue: Cue) => void;
    eng: Engine;
    next: number;
    private random: () => number;
    private repeat = 0;
    private warned = false;
    constructor(seed: number) {
        this.random = rng(seed);
        this.eng = { col: Math.floor(this.random() * 5), phase: 'in', t: 0 };
        this.next = this.pick();
    }
    private pick() { return (this.eng.col + 1 + Math.floor(this.random() * 4)) % 5; }
    get shift() { return 1 + Math.floor(this.sent / 5); }
    get express() { return this.sent % 5 === 4; }
    get limit() { return Math.max(1.25, 4.5 - this.sent * .13) * (this.express ? .75 : 1); }
    get remaining() { return this.eng.phase === 'wait' ? 1 - this.eng.t / this.limit : 1; }

    step(pad: Pad, hit: Pad) {
        if (this.over) return;
        this.flash = Math.max(0, this.flash - DT);
        const e = this.eng;
        if (e.phase === 'out') {
            e.t += DT;
            // Return the empty deck to the approach track once the rear axle clears it.
            if (e.t > LEAVE * .64) this.turn(2);
            if (e.t >= LEAVE && this.ang === stallAng(2)) {
                if (this.award && this.sent % 5 === 0) {
                    for (let i=4; i>0; i--) {
                        const j = Math.floor(this.random()*(i+1));
                        [this.order[i],this.order[j]] = [this.order[j]!,this.order[i]!];
                    }
                }
                this.eng = { col: this.next, phase: 'in', t: 0 };
                this.next = this.pick();
                this.aim = 2;
                this.warned = false;
                this.sound?.('whistle');
            }
            return;
        }

        const dir = Number(pad.right) - Number(pad.left);
        this.repeat -= DT;
        if (dir && (hit.left || hit.right || this.repeat <= 0)) {
            const aim = clamp(this.aim + dir, 0, 4);
            if (aim !== this.aim) {
                this.aim = aim;
                this.queued = false;
                this.sound?.('tick');
            }
            this.repeat = hit.left || hit.right ? .29 : .15;
        }
        if (!dir) this.repeat = 0;
        if (hit.a) this.queued = true;
        if (e.phase === 'in') {
            e.t += DT;
            if (e.t < ARRIVE) return;
            e.phase = 'wait';
            e.t = 0;
        }
        this.turn(this.aim);
        const slow = pad.b && this.brake > 0;
        if (slow) {
            if (hit.b) this.sound?.('brake');
            this.brake = Math.max(0, this.brake - DT * .55);
        }
        e.t += DT * (slow ? .18 : 1);
        if (!this.warned && this.remaining < .32) {
            this.warned = true;
            this.sound?.('warning');
        }
        if (this.queued && this.ang === stallAng(this.aim)) this.finish(false);
        else if (this.remaining <= 0) this.finish(true);
    }

    private turn(i: number) {
        const target = stallAng(i);
        this.ang = Math.abs(target - this.ang) <= .075 ? target : this.ang + Math.sign(target - this.ang) * .075;
    }

    private finish(late: boolean) {
        this.queued = false;
        this.award = 0;
        if (late || this.order[this.aim] !== this.eng.col) {
            this.streak = 0;
            this.flash = .55;
            this.over = --this.lamps === 0;
            this.result = late ? 'För sent' : 'Fel stall';
            this.sound?.('miss');
        } else {
            this.bestRun = Math.max(this.bestRun, ++this.streak);
            const perfect = this.remaining >= .8;
            this.award = 100 + Math.round(100 * this.remaining) + Math.min(5, this.streak - 1) * 25
                + (perfect ? 50 : 0) + (this.express ? 100 : 0);
            this.result = this.express ? 'Express!' : perfect ? 'Perfekt!' : 'Rätt spår';
            this.brake = Math.min(1, this.brake + (this.express ? 1 : .15));
            this.score += this.award;
            this.sent++;
            this.sound?.('win');
        }
        this.eng.phase = 'out';
        this.eng.t = 0;
    }
    bot(): Pad {
        const e = this.eng;
        if (e.phase !== 'wait' || e.t < .24) return NO_PAD;
        const target = this.order.indexOf(e.col);
        return { ...NO_PAD, left: target < this.aim, right: target > this.aim, a: target === this.aim };
    }
    draw(g: CanvasRenderingContext2D, t: number) { drawYard(g, t, this); }
}

export const VANDSKIVAN: GameDef = {
    ...depotCard,
    howto: '← → vrid bron · Mellanslag kör · Håll Z för att bromsa tiden',
    padHow: (k) => `${k.go} vrider bron · ${k.a} kör · håll ${k.b} för att bromsa tiden`,
    make: seed => new Vandskivan(seed),
};
