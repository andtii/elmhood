// The arcade in the HUD: zone E's prompt by a machine ("Spela Rälsrusch", X), and the machine
// full screen: its game on a glowing screen in a cabinet's frame, played with the keys (arrows or
// WASD, Space / Enter for A, Z / Shift for B), a gamepad (stick or d-pad, A, X for B; B closes)
// or the touch buttons. Esc or ✕ walks away. Best scores are kept on this device (store.ts).
import { component } from 'sigx';
import { TOUCH } from '../device.ts';
import { hud } from '../state.ts';
import { GAMES } from './games/index.ts';
import { DT, GH, GW, NO_PAD, type Game, type Pad } from './games/types.ts';
import { arcadePress, arcadeUi, bests, keepBest } from './store.ts';
import './arcade.css';

const press = () => { arcadePress.pressed = true; };
const stop = (e: Event) => e.stopPropagation();

const KEYS: Record<string, keyof Pad> = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Space: 'a', Enter: 'a', KeyJ: 'a', KeyX: 'a', KeyZ: 'b', ShiftLeft: 'b', ShiftRight: 'b', KeyK: 'b',
};

/** The game being played, its screen and its loop: alive while the machine is open. */
class Session {
    readonly canvas = document.createElement('canvas');
    private g: CanvasRenderingContext2D;
    game: Game;
    /** 'ready': the demo runs under the title; 'play'; 'over' */
    phase: 'ready' | 'play' | 'over' = 'ready';
    record = false;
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
        this.game = GAMES[id]!.make(this.seed);
        window.addEventListener('keydown', this.down, true);
        window.addEventListener('keyup', this.up, true);
        window.addEventListener('blur', this.blur);
        this.last = performance.now();
        this.raf = requestAnimationFrame(this.frame);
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
                    this.overAt = this.t;
                }
            } else if (hit.a && this.t - this.overAt > 0.8) { this.game = GAMES[this.id]!.make(++this.seed); this.phase = 'play'; this.record = false; }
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
            const b = bests()[this.id];
            g.fillStyle = '#ffc845'; g.fillText(b ? `BÄST HÄR: ${b.score} · ${b.name.toUpperCase()}` : 'INGET REKORD ÄN', GW / 2, 176);
            if (Math.floor(this.t * 2) % 2 === 0) { g.font = 'bold 14px "Courier New", monospace'; g.fillStyle = '#ff3ea5'; g.fillText(TOUCH ? 'TRYCK A' : 'TRYCK MELLANSLAG', GW / 2, 202); }
        }
        if (this.phase === 'over' && this.record) {
            g.textAlign = 'center'; g.font = 'bold 14px "Courier New", monospace';
            g.fillStyle = Math.floor(this.t * 4) % 2 ? '#3dff9b' : '#2de2e6';
            g.fillText('NYTT REKORD!', GW / 2, GH / 2 + 60);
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

function TouchPad(props: { s: Session }) {
    const hold = (k: keyof Pad) => ({
        onPointerDown: (e: PointerEvent) => { e.stopPropagation(); e.preventDefault(); props.s.touch[k] = true; },
        onPointerUp: () => { props.s.touch[k] = false; },
        onPointerCancel: () => { props.s.touch[k] = false; },
        onPointerLeave: () => { props.s.touch[k] = false; },
    });
    return (
        <div class="arc-touch">
            <div class="arc-dpad">
                <button class="u" {...hold('up')}>▲</button>
                <button class="l" {...hold('left')}>◀</button>
                <button class="r" {...hold('right')}>▶</button>
                <button class="d" {...hold('down')}>▼</button>
            </div>
            <div class="arc-ab">
                <button class="b" {...hold('b')}>B</button>
                <button class="a" {...hold('a')}>A</button>
            </div>
        </div>
    );
}

export const ArcadeHud = component((ctx) => {
    // the session lives outside the signal (a canvas mustn't be proxied); `v` redraws
    const st = ctx.signal({ v: 0 });
    let session: Session | null = null;
    const close = () => { arcadeUi.open = false; };
    // open and close follow arcadeUi.open (Arcade.tsx opens it on X)
    let was = false;
    const sync = () => {
        if (arcadeUi.open === was) return;
        was = arcadeUi.open;
        session?.dispose(); session = null;
        if (was && GAMES[arcadeUi.game]) {
            document.exitPointerLock?.();
            session = new Session(arcadeUi.game);
            session.onClose = close;
        } else if (was) { arcadeUi.open = false; was = false; }
        st.v++;
    };
    const timer = setInterval(sync, 50);
    ctx.onUnmounted(() => { clearInterval(timer); session?.dispose(); });

    return () => {
        void st.v;
        const a = arcadeUi, s = session, def = GAMES[a.game];
        return (
            <>
                {a.near && !a.open && def && (
                    <button class="chat-prompt arc-prompt" onClick={press} onPointerDown={stop}>
                        <span>🕹 Spela {def.title} <i class="arc-tag">{def.tag}</i></span>{!TOUCH && <kbd>X</kbd>}
                    </button>
                )}
                {a.open && s && def && (
                    <div class="arc-over" data-hud-free onPointerDown={stop} onClick={stop} style={{ '--arc-c': def.colour }}>
                        <div class="arc-cab">
                            <div class="arc-marquee"><b>{def.title}</b><span>{def.tag}</span></div>
                            <div class="arc-glass" ref={(el: HTMLElement | null) => { if (el && !el.contains(s.canvas)) el.appendChild(s.canvas); }} />
                            <div class="arc-how">{def.howto}{!TOUCH && ' · Esc går därifrån'}</div>
                        </div>
                        <button class="arc-x" onClick={close} aria-label="Stäng">✕</button>
                        {TOUCH && <TouchPad s={s} />}
                    </div>
                )}
            </>
        );
    };
});
