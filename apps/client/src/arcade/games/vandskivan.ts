// Vändskivan, the house game: engines roll onto the turntable one after the other; turn the
// bridge (left, right) to the stall of the engine's colour and send it in (A). The wrong stall,
// or too slow, costs a lamp; three lamps and the night is over. They come faster and faster.
import { clear, gameOver, hud, NEON, rng, text } from './kit.ts';
import { DT, GW, NO_PAD, type Game, type GameDef, type Pad } from './types.ts';

const COLOURS = [NEON.pink, NEON.cyan, NEON.amber, NEON.green, NEON.violet];
const CX = GW / 2, CY = 236, TR = 46, STALL_R = 150;
/** Stall i's direction from the turntable's middle (screen angle, up is −π/2). */
const stallAng = (i: number) => -Math.PI / 2 + (i - 2) * 0.5;

type Engine = { col: number; phase: 'in' | 'wait' | 'out'; t: number; to: number };

export class Vandskivan implements Game {
    score = 0;
    over = false;
    lamps = 3;
    aim = 2;            // the stall the bridge is turned to
    ang = stallAng(2);  // the bridge as drawn
    sent = 0;
    eng: Engine;
    flash = 0;          // a wrong one: the screen blinks red
    private r: () => number;
    private order: number[];
    constructor(seed: number) {
        this.r = rng(seed);
        // each stall's colour, shuffled
        this.order = [0, 1, 2, 3, 4].sort(() => this.r() - 0.5);
        this.eng = this.newEngine();
    }
    private newEngine(): Engine { return { col: Math.floor(this.r() * 5), phase: 'in', t: 0, to: -1 }; }
    /** How long an engine waits before it costs a lamp (s). */
    get patience() { return Math.max(1.6, 5 - this.sent * 0.12); }
    stallOf(col: number) { return this.order.indexOf(col); }

    step(pad: Pad, hit: Pad) {
        if (this.over) return;
        void pad;
        if (hit.left) this.aim = Math.max(0, this.aim - 1);
        if (hit.right) this.aim = Math.min(4, this.aim + 1);
        const want = stallAng(this.aim);
        this.ang += (want - this.ang) * Math.min(1, DT * 12);
        this.flash = Math.max(0, this.flash - DT);
        const e = this.eng;
        e.t += DT;
        if (e.phase === 'in' && e.t >= 0.7) { e.phase = 'wait'; e.t = 0; }
        else if (e.phase === 'wait') {
            if (hit.a && Math.abs(this.ang - want) < 0.08) {
                e.phase = 'out'; e.to = this.aim; e.t = 0;
                if (this.order[this.aim] === e.col) { this.score += 100 + Math.round((this.patience - Math.min(this.patience, this.eng.t)) * 40); this.sent++; }
                else this.miss();
            } else if (e.t > this.patience) { this.miss(); this.eng = this.newEngine(); }
        } else if (e.phase === 'out' && e.t >= 0.6) this.eng = this.newEngine();
    }
    private miss() { this.lamps--; this.flash = 0.4; if (this.lamps <= 0) this.over = true; }

    bot(): Pad {
        const pad = { ...NO_PAD }, e = this.eng;
        if (e.phase !== 'wait' || e.t < 0.25) return pad;
        const s = this.stallOf(e.col);
        if (s < this.aim) pad.left = true; else if (s > this.aim) pad.right = true;
        else if (Math.abs(this.ang - stallAng(s)) < 0.05) pad.a = true;
        return pad;
    }

    draw(g: CanvasRenderingContext2D, t: number) {
        clear(g, this.flash > 0 && Math.floor(this.flash * 20) % 2 ? '#2a0612' : '#06070e');
        // the stalls in a half ring, each with its colour over the door
        for (let i = 0; i < 5; i++) {
            const a = stallAng(i), x = CX + Math.cos(a) * STALL_R, y = CY + Math.sin(a) * STALL_R;
            g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2);
            g.fillStyle = '#3a1a14'; g.fillRect(-20, -26, 40, 30);
            g.fillStyle = '#0a0a10'; g.fillRect(-13, -14, 26, 18);
            g.fillStyle = COLOURS[this.order[i]!]!; g.fillRect(-16, -24, 32, 6);
            g.restore();
            // the track from the turntable to the stall
            g.strokeStyle = '#3a3350'; g.lineWidth = 2;
            for (const s of [-4, 4]) { const nx = -Math.sin(a) * s, ny = Math.cos(a) * s; g.beginPath(); g.moveTo(CX + Math.cos(a) * TR + nx, CY + Math.sin(a) * TR + ny); g.lineTo(x - Math.cos(a) * 12 + nx, y - Math.sin(a) * 12 + ny); g.stroke(); }
        }
        // the track in from below
        g.strokeStyle = '#3a3350';
        for (const s of [-4, 4]) { g.beginPath(); g.moveTo(CX + s, CY + TR); g.lineTo(CX + s, 330); g.stroke(); }
        // the turntable and its bridge
        g.fillStyle = '#14121c'; g.beginPath(); g.arc(CX, CY, TR, 0, Math.PI * 2); g.fill();
        g.strokeStyle = NEON.cyan; g.lineWidth = 2; g.beginPath(); g.arc(CX, CY, TR, 0, Math.PI * 2); g.stroke();
        g.save(); g.translate(CX, CY); g.rotate(this.ang);
        g.fillStyle = '#4a4560'; g.fillRect(-TR, -7, TR * 2, 14);
        g.fillStyle = NEON.white; g.fillRect(TR - 10, -2, 8, 4);
        g.restore();
        // the engine
        const e = this.eng, col = COLOURS[e.col]!;
        let ex = CX, ey = CY, ea = this.ang;
        if (e.phase === 'in') { ey = CY + (1 - e.t / 0.7) * 100; ea = -Math.PI / 2; }
        else if (e.phase === 'out') { const a = stallAng(e.to), d = (e.t / 0.6) * (STALL_R - 10); ex = CX + Math.cos(a) * d; ey = CY + Math.sin(a) * d; ea = a; }
        g.save(); g.translate(ex, ey); g.rotate(ea);
        g.fillStyle = col; g.fillRect(-16, -8, 32, 16);
        g.fillStyle = '#0a0a10'; g.fillRect(-14, -5, 9, 10);
        g.fillStyle = NEON.white; g.fillRect(13, -5, 3, 3); g.fillRect(13, 2, 3, 3);
        g.restore();
        // its patience
        if (e.phase === 'wait') {
            const k = Math.max(0, 1 - e.t / this.patience);
            g.fillStyle = '#2a2438'; g.fillRect(CX - 40, CY + TR + 12, 80, 5);
            g.fillStyle = k > 0.35 ? NEON.green : NEON.orange; g.fillRect(CX - 40, CY + TR + 12, 80 * k, 5);
        }
        text(g, 'VÄNDSKIVAN', GW / 2, 300, 12, NEON.amber);
        hud(g, this.score, `${'◆'.repeat(Math.max(0, this.lamps))}`, NEON.amber);
        if (this.over) gameOver(g, this.score, t, 'STALLET STÄNGT');
    }
}

export const VANDSKIVAN: GameDef = {
    id: 'vandskivan', title: 'Vändskivan', tag: '1P', colour: NEON.amber,
    blurb: 'Vrid skivan, rätt lok i rätt stall',
    howto: '← → vrid bron · A skicka in loket i stallet med samma färg',
    make: (seed) => new Vandskivan(seed),
};
