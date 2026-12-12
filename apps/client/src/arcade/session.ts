// A machine being played full screen (ArcadeHud.tsx): its game stepped at 60 Hz on its own canvas,
// the keys (arrows or WASD, Space / Enter for A, Z / Shift for B), a gamepad (stick or d-pad, A,
// X for B; B closes) or the touch buttons; the title and the demo before, the score kept after.
// Loaded with every game's code only when a machine is first in reach.
import { TOUCH } from '../device.ts';
import { hud } from '../state.ts';
import { GAMES } from './games/index.ts';
import { DT, GH, GW, NO_PAD, type Game, type GameDef, type Pad } from './games/types.ts';
import { bests, keepBest } from './store.ts';
import { bestOf, refreshTop, sendScore } from './top.ts';

/** Whether a machine plays this game. */
export const hasGame = (id: string) => !!GAMES[id];

const KEYS: Record<string, keyof Pad> = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Space: 'a', Enter: 'a', KeyJ: 'a', KeyX: 'a', KeyZ: 'b', ShiftLeft: 'b', ShiftRight: 'b', KeyK: 'b',
};

/** The game being played, its screen and its loop: alive while the machine is open. */
export class Session {
    readonly canvas = document.createElement('canvas');
    private g: CanvasRenderingContext2D;
    game: Game;
    readonly def: GameDef;
    /** 'ready': the demo runs under the title; 'play'; 'over' */
    phase: 'ready' | 'play' | 'over' = 'ready';
    record = false;
    /** the score's place on the shared top list (0: not on it) */
    place = 0;
    private keys: Pad = { ...NO_PAD };
    touch: Pad = { ...NO_PAD };
    private prev: Pad = { ...NO_PAD };
    private acc = 0;
    private last = 0;
    private t = 0;
    private raf = 0;
    private seed = (Date.now() & 0xffff) + 1;
    onClose: () => void = () => {};

    constructor(readonly id: string) {
        this.canvas.width = GW * 2; this.canvas.height = GH * 2;
        this.canvas.className = 'arc-screen';
        this.g = this.canvas.getContext('2d')!;
        this.def = GAMES[id]!;
        this.game = this.def.make(this.seed);
        window.addEventListener('keydown', this.down, true);
        window.addEventListener('keyup', this.up, true);
        window.addEventListener('blur', this.blur);
        this.last = performance.now();
        this.raf = requestAnimationFrame(this.frame);
        refreshTop();
    }

    private down = (e: KeyboardEvent) => {
        e.stopPropagation();
        const t = e.target as HTMLElement | null;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
        if (e.code === 'Escape') { e.preventDefault(); this.onClose(); return; }
        const k = KEYS[e.code];
        if (k) { this.keys[k] = true; e.preventDefault(); }
    };
    private up = (e: KeyboardEvent) => { e.stopPropagation(); const k = KEYS[e.code]; if (k) this.keys[k] = false; };
    private blur = () => { this.keys = { ...NO_PAD }; };

    private pad(): Pad {
        const p = { ...NO_PAD };
        for (const k of Object.keys(p) as (keyof Pad)[]) p[k] = this.keys[k] || this.touch[k];
        const gp = navigator.getGamepads?.()[0];
        if (gp) {
            const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0, b = (i: number) => !!gp.buttons[i]?.pressed;
            p.left ||= ax < -0.4 || b(14); p.right ||= ax > 0.4 || b(15);
            p.up ||= ay < -0.4 || b(12); p.down ||= ay > 0.4 || b(13);
            p.a ||= b(0) || b(7); p.b ||= b(2) || b(6);
            if (b(1)) this.onClose();
        }
        return p;
    }

    private frame = (now: number) => {
        this.raf = requestAnimationFrame(this.frame);
        const dt = Math.min(0.1, (now - this.last) / 1000);
        this.last = now; this.t += dt; this.acc += dt;
        let n = 0;
        while (this.acc >= DT && n++ < 6) {
            this.acc -= DT;
            const held = this.pad(), hit = { left: held.left && !this.prev.left, right: held.right && !this.prev.right, up: held.up && !this.prev.up, down: held.down && !this.prev.down, a: held.a && !this.prev.a, b: held.b && !this.prev.b };
            this.prev = held;
            if (this.phase === 'ready') {
                // the demo plays itself until A
                const bot = this.game.bot();
                this.game.step(bot, NO_PAD);
                if (this.game.over) this.game = GAMES[this.id]!.make(++this.seed);
                if (hit.a) { this.game = GAMES[this.id]!.make(++this.seed); this.phase = 'play'; }
            } else if (this.phase === 'play') {
                this.game.step(held, hit);
                if (this.game.over) {
                    this.phase = 'over';
                    this.record = keepBest(this.id, this.game.score, hud.name || 'DU');
                    this.place = 0;
                    const game = this.game;
                    void sendScore(this.id, game.score).then((p) => { if (p && this.game === game) this.place = p; });
                    this.overAt = this.t;
                }
            } else if (hit.a && this.t - this.overAt > 0.8) { this.game = GAMES[this.id]!.make(++this.seed); this.phase = 'play'; this.record = false; this.place = 0; }
        }
        this.draw();
    };
    private overAt = 0;

    private draw() {
        const g = this.g;
        g.setTransform(2, 0, 0, 2, 0, 0);
        this.game.draw(g, this.t);
        if (this.phase === 'ready') {
            const def = GAMES[this.id]!;
            g.fillStyle = 'rgba(7,6,12,0.72)'; g.fillRect(0, 70, GW, 150);
            g.textAlign = 'center'; g.textBaseline = 'middle';
            g.font = 'bold 26px "Courier New", monospace'; g.fillStyle = def.colour; g.fillText(def.title.toUpperCase(), GW / 2, 100);
            g.font = 'bold 11px "Courier New", monospace'; g.fillStyle = '#f4f0ff';
            wrap(g, def.blurb, GW / 2, 130, GW - 30, 14);
            const b = bestOf(this.id), mine = bests()[this.id];
            g.fillStyle = '#ffc845'; g.fillText(b ? `REKORD: ${b.score} · ${b.name.toUpperCase().slice(0, 12)}` : 'INGET REKORD ÄN', GW / 2, 170);
            if (mine) { g.fillStyle = '#2de2e6'; g.fillText(`DITT BÄSTA: ${mine.score}`, GW / 2, 184); }
            if (Math.floor(this.t * 2) % 2 === 0) { g.font = 'bold 14px "Courier New", monospace'; g.fillStyle = '#ff3ea5'; g.fillText(TOUCH ? 'TRYCK A' : 'TRYCK MELLANSLAG', GW / 2, 202); }
        }
        if (this.phase === 'over' && (this.record || this.place)) {
            g.textAlign = 'center'; g.font = 'bold 14px "Courier New", monospace';
            g.fillStyle = Math.floor(this.t * 4) % 2 ? '#3dff9b' : '#2de2e6';
            g.fillText(this.place === 1 ? 'NYTT REKORD!' : this.place ? `PLATS ${this.place} PÅ TOPPLISTAN!` : 'DITT NYA BÄSTA!', GW / 2, GH / 2 + 60);
        }
    }

    dispose() {
        cancelAnimationFrame(this.raf);
        window.removeEventListener('keydown', this.down, true);
        window.removeEventListener('keyup', this.up, true);
        window.removeEventListener('blur', this.blur);
    }
}

function wrap(g: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, lh: number) {
    let line = '', yy = y;
    for (const word of s.split(' ')) {
        const t = line ? `${line} ${word}` : word;
        if (g.measureText(t).width > w && line) { g.fillText(line, x, yy); yy += lh; line = word; } else line = t;
    }
    if (line) g.fillText(line, x, yy);
}

