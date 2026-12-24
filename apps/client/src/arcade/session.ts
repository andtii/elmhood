// A machine being played full screen (ArcadeHud.tsx): its game stepped at 60 Hz on its own canvas,
// the keys (arrows or WASD, Space / Enter for A, Z / Shift for B), a gamepad (stick or d-pad, A,
// X for B; B closes) or the touch buttons; the title and the demo before, the score kept after.
// At a machine for more than one (GameDef.seats) the player sits down (link.ts): the first one
// seated runs the game for everybody there, the others send their pads and draw the host's frames.
// Loaded on entry. Only the open machine requests its 3D view and rules.
import { TOUCH } from '../device.ts';
import { hud } from '../state.ts';
import { PROBE } from '../physics/debug.ts';
import { CABINETS, type FullScreen, type GameView, type CabinetControls } from './games/cabinets.ts';
import { pressed, DT, GH, GW, NO_PAD, isSeatGame, type Game, type GameDef, type Pad, type SeatGame } from './games/types.ts';
import { arcadeLink, arcadeSpot, bests, keepBest } from './store.ts';
import { Link, type LinkNews } from './link.ts';
import { myIdNow, online, remotes, sendMessage } from '../net/net.ts';
import { BRIEF_HOLD_MS } from '../../../../packages/protocol/src/limits.ts';
import { say } from '../hud/say.ts';
import { bestOf, refreshTop, sendScore } from './top.ts';
import { isHeldBack } from '../account/members.ts';
import { typingIn } from '../hud/typing.ts';
import { ARCADE, hits, holds } from '../input/games.ts';
import { gamepad } from '../input/pad.ts';
import { orPad } from './words.ts';

export type Practice = { partner?: { held: Pad; hits: Pad } };

/** Resolve the code first. The HUD can cancel before we allocate a renderer or bind input. */
export async function prepareSession(id: string, practice?: Practice): Promise<() => Session> {
    const def = CABINETS[id];
    if (!def) throw new Error('Unknown arcade game: ' + id);
    const module = await def.load();
    return () => new Session(module.definition(id), module, practice);
}

const KEYS: Record<string, keyof Pad> = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Space: 'a', Enter: 'a', KeyJ: 'a', KeyX: 'a', KeyZ: 'b', ShiftLeft: 'b', ShiftRight: 'b', KeyK: 'b',
};

/** The host sends 20 frames a second: this long (ms) without one is told. */
const QUIET = 2500;

/** The game being played, its screen and its loop: alive while the machine is open. */
export class Session {
    readonly canvas = document.createElement('canvas');
    private g?: CanvasRenderingContext2D;
    private view?: GameView;
    get display() { return this.view?.element ?? this.canvas; }
    game: Game;
    get id() { return this.def.id; }
    /** 'ready': the demo runs under the title; 'play'; 'over' */
    phase: 'ready' | 'play' | 'over' = 'ready';
    record = false;
    /** the score's place on the shared top list (0: not on it) */
    place = 0;
    private keys: Pad = { ...NO_PAD };
    /** keys pressed since the last step, held or not: a tap shorter than a step still counts */
    private taps: Pad = { ...NO_PAD };
    touch: Pad = { ...NO_PAD };
    tap(key: keyof Pad) { this.taps[key] = true; }
    pressTouch(key: keyof Pad) {
        this.touch[key] = true;
        this.tap(key);
    }
    private demoPad: Pad = NO_PAD;
    private get partner() { return this.practice?.partner; }
    get seats(): CabinetControls['seats'] {
        if (this.partner) return 'local';
        if (this.waits) return 'waiting';
        if (!this.link?.together) return this.link?.refused ? 'full' : 'solo';
        return 'online';
    }
    private readonly pressed = hits();
    private prev: Pad = { ...NO_PAD };
    private acc = 0;
    /** steps of the game being played (the host's, for a guest: it comes in its frames) */
    private played = 0;
    private last = 0;
    private t = 0;
    private raf = 0;
    private seed = (Date.now() & 0xffff) + 1;
    /** the machine's other players, at a machine for more than one (and online) */
    readonly link: Link | null = null;
    /** a guest has had a frame from the host */
    private heard = false;
    private heardAt = 0;
    /** We wait for the one who runs the game: a line is broken, or nothing has come from them for a while. */
    private get waits() { return !!this.link && (this.link.waits || (!this.link.host && (!this.heard || performance.now() - this.heardAt > QUIET))); }
    onClose: () => void = () => {};

    constructor(readonly def: GameDef, private readonly module?: FullScreen, private readonly practice?: Practice) {
        this.game = this.def.make(this.seed);
        if (module && this.canvas.getContext('webgl2', { antialias: true })) {
            this.view = module.view(this.game, this.canvas, () => this.tap('a'), this);
        } else {
            this.canvas.width = GW * 2; this.canvas.height = GH * 2;
            this.canvas.className = 'arc-screen';
            this.g = this.canvas.getContext('2d')!;
        }
        const seats = this.def.seats ?? 1;
        if (!practice && seats > 1 && online() && arcadeSpot.machine && isSeatGame(this.game)) {
            const link = new Link(arcadeSpot.machine, sendMessage, myIdNow);
            link.onFrame = this.onFrame;
            link.onSeats = this.onSeats;
            arcadeLink.onMsg = link.onMsg;
            link.onNews = this.onNews;
            arcadeLink.onLine = (up) => link.line(up, performance.now());
            link.sit(seats, arcadeSpot.x, arcadeSpot.z);
            this.link = link;
        }
        window.addEventListener('keydown', this.down, true);
        window.addEventListener('keyup', this.up, true);
        window.addEventListener('blur', this.blur);
        this.last = performance.now();
        this.raf = requestAnimationFrame(this.frame);
        refreshTop();
    }

    private down = (e: KeyboardEvent) => {
        e.stopPropagation();
        if (typingIn(e.target)) return;
        if (e.code === 'Escape') { e.preventDefault(); this.onClose(); return; }
        if (e.code === 'KeyP' && !e.repeat && this.phase === 'play' && this.view?.paused !== undefined) {
            this.view.paused = !this.view.paused;
        }
        if (e.code === 'KeyC' && !e.repeat) this.view?.toggleCamera?.();
        const k = KEYS[e.code];
        if (k) { this.keys[k] = true; this.taps[k] = true; e.preventDefault(); }
    };
    // (the town hears it too: a key held as one sat down is let go of there)
    private up = (e: KeyboardEvent) => { const k = KEYS[e.code]; if (k) this.keys[k] = false; };
    private blur = () => {
        if (this.phase === 'play' && this.view?.paused !== undefined) this.view.paused = true;
        this.keys = { ...NO_PAD };
        this.taps = { ...NO_PAD };
    };

    private pad(): Pad {
        const p = { ...NO_PAD };
        for (const k of Object.keys(p) as (keyof Pad)[]) p[k] = this.keys[k] || this.taps[k] || this.touch[k];
        this.taps = { ...NO_PAD };
        const gp = gamepad();
        if (gp) {
            const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0, b = (i: number) => !!gp.buttons[i]?.pressed;
            p.left ||= ax < -0.4 || b(14); p.right ||= ax > 0.4 || b(15);
            p.up ||= ay < -0.4 || b(12); p.down ||= ay > 0.4 || b(13);
            p.a ||= holds(gp, ARCADE.a); p.b ||= holds(gp, ARCADE.b);
            if (this.pressed(gp, ARCADE.view)) this.view?.toggleCamera?.();
            if (holds(gp, ARCADE.away)) this.onClose();
        }
        return p;
    }

    private frame = (now: number) => {
        this.raf = requestAnimationFrame(this.frame);
        // `now` is when the browser began the frame: on a slow device seconds before `last` the first time. Counted
        // as time going backwards, the game would stand still, deaf to every key, until that was made up
        const dt = Math.min(0.1, Math.max(0, now - this.last) / 1000);
        this.last = now; this.t += dt;
        this.acc += dt * (this.phase === 'play' && this.view ? this.view.playbackRate ?? 1 : 1);
        let n = 0;
        while (this.acc >= DT && n++ < 6) {
            this.acc -= DT;
            const held = this.pad(), hit = pressed(held, this.prev);
            this.prev = held;
            const link = this.link;
            // somebody else runs it: our pad goes to them, their frames come back
            if (link && !link.host) { if (this.phase === 'play') this.played++; link.pad(held, hit, now); continue; }
            // we run it, with the others' pads in their seats; any player's A starts it
            let seats = link?.pads(held, hit, this.def.seats ?? 1);
            if (!seats && this.partner) {
                const other = this.partner;
                seats = { pads: [held, other.held], hits: [hit, other.hits] };
                other.hits = { ...NO_PAD };
            }
            const anyA = hit.a || !!seats?.hits.some((h, i) => i > 0 && h?.a);
            if (this.phase === 'ready') {
                // the demo plays itself until A
                const bot = this.game.bot();
                this.game.step(bot, pressed(bot, this.demoPad));
                this.demoPad = bot;
                if (this.game.over) this.game = this.make();
                if (anyA) { this.game = this.make(true); this.phase = 'play'; this.played = 0; }
            } else if (this.phase === 'play') {
                if (this.view?.paused) {
                    if (hit.a) this.view.paused = false;
                    continue;
                }
                this.played++;
                if (seats && isSeatGame(this.game)) this.game.stepSeats(seats.pads, seats.hits);
                else this.game.step(held, hit);
                if (this.game.over) this.gameOver(this.game.score);
            } else if (anyA && ((this.view && !this.def.seats) || this.t - this.overAt > 0.8)) { this.game = this.make(true); this.phase = 'play'; this.played = 0; this.record = false; this.place = 0; }
            link?.frame(() => `${this.phase[0]}${this.played}|${(this.game as SeatGame).pack()}`, now);
        }
        this.draw();
    };
    private overAt = 0;

    private make(playing = false): Game {
        const g = this.def.make(++this.seed);
        if (playing) this.module?.begin(g);
        if (isSeatGame(g)) g.view = this.link?.seat ?? 0;
        return g;
    }

    /** The game is over: our score is kept here and sent to the top list. */
    private gameOver(score: number) {
        this.phase = 'over';
        this.overAt = this.t;
        // with ?probe=1 on the live site the page hands out the running game (window.__arcade): such a score is nobody's
        if (this.practice || (PROBE && !import.meta.env.DEV)) return;
        this.record = keepBest(this.id, score, hud.name || 'DU');
        this.place = 0;
        const game = this.game;
        void sendScore(this.id, score, (this.played * 1000) / 60).then((p) => { if (p && this.game === game) this.place = p; });
    }

    /** A frame from the host: its phase, and the game as it is now. */
    private onFrame = (data: string) => {
        // "<phase><steps played>|<pack>"
        const k = data.indexOf('|'), ph = data[0], g = this.game, steps = Number(data.slice(1, k));
        if (k < 1 || k > 12 || !Number.isInteger(steps) || steps < 0 || !isSeatGame(g)) return;
        try { g.unpack(data.slice(k + 1)); } catch { return; }
        g.view = this.link?.seat ?? 0;
        this.heard = true;
        this.heardAt = performance.now();
        this.played = steps;
        const phase = ph === 'p' ? 'play' : ph === 'o' ? 'over' : 'ready';
        if (phase === 'over' && this.phase !== 'over') this.gameOver(g.scoreOf(g.view));
        if (phase !== 'over') { this.record = false; this.place = 0; }
        this.phase = phase;
    };

    /** Somebody sat down or got up: a new player gets all of the screen; a guest who becomes the
     *  host starts afresh from the title. */
    private onSeats = () => {
        const link = this.link, g = this.game;
        if (!link || !isSeatGame(g)) return;
        g.view = link.seat;
        for (const id of link.order) { const r = remotes.get(id); if (r) this.names.set(id, r.name); }
        if (link.host) {
            g.packAll();
            if (this.heard) { this.heard = false; this.game = this.make(); this.phase = 'ready'; }
        }
    };

    /** the others' names, also when they are gone */
    private names = new Map<number, string>();
    /** Somebody's line broke or is there again: told in the words of the games at a board. */
    private onNews = (what: LinkNews, id: number) => {
        const who = this.names.get(id) || 'Den andra', waits = this.link!.waits;
        if (what === 'back') for (const q of this.link!.order) if (id >= 0 && !this.names.has(q) && q !== myIdNow()) this.names.set(q, who);
        const line = what === 'away' ? `${id < 0 ? 'Du' : who} tappade kontakten, ${waits ? 'vänta lite' : 'datorn spelar så länge'}`
            : id < 0 ? (what === 'back' ? 'Du är tillbaka vid maskinen' : 'Du spelar vidare mot datorn')
            : what === 'back' ? `${who} är tillbaka` : `${who} kom inte tillbaka`;
        // (what one waits for stands there until it comes)
        say(line, waits ? BRIEF_HOLD_MS : undefined);
    };

    private draw() {
        if (this.view) {
            let record = this.place ? 'PLATS ' + this.place : this.record ? 'NYTT BÄSTA!' : '';
            if (this.phase === 'ready') {
                const top = bestOf(this.id), mine = bests()[this.id];
                record = [top && (top.score !== mine?.score || top.name !== mine?.name) && `Rekord: ${top.score} · ${top.name.slice(0, 12)}`, mine && `Ditt bästa: ${mine.score}`].filter(Boolean).join('\n');
            }
            this.view.draw(this.game, this.t, this.phase, record, this.acc);
            return;
        }
        const g = this.g!;
        g.setTransform(this.canvas.width / GW, 0, 0, this.canvas.height / GH, 0, 0);
        this.game.draw(g, this.t);
        if (this.phase === 'ready') {
            const def = this.def;
            g.fillStyle = 'rgba(7,6,12,0.72)'; g.fillRect(0, 70, GW, 150);
            g.textAlign = 'center'; g.textBaseline = 'middle';
            g.font = 'bold 26px "Courier New", monospace'; g.fillStyle = def.colour; g.fillText(def.title.toUpperCase(), GW / 2, 100, GW - 20);
            g.font = 'bold 11px "Courier New", monospace'; g.fillStyle = '#f4f0ff';
            wrap(g, def.blurb, GW / 2, 130, GW - 30, 14);
            const b = bestOf(this.id), mine = bests()[this.id];
            g.fillStyle = '#ffc845'; g.fillText(b ? `REKORD: ${b.score} · ${b.name.toUpperCase().slice(0, 12)}` : 'INGET REKORD ÄN', GW / 2, 170);
            if (mine) { g.fillStyle = '#2de2e6'; g.fillText(`DITT BÄSTA: ${mine.score}`, GW / 2, 184); }
            if (Math.floor(this.t * 2) % 2 === 0) { g.font = 'bold 14px "Courier New", monospace'; g.fillStyle = '#ff3ea5'; g.fillText(orPad(TOUCH ? 'TRYCK A' : 'TRYCK MELLANSLAG', (k) => 'TRYCK ' + k.a), GW / 2, 202); }
        }
        const link = this.link;
        if (link?.together) {
            g.fillStyle = 'rgba(7,6,12,0.75)'; g.fillRect(0, GH - 14, GW, 14);
            g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 9px "Courier New", monospace'; g.fillStyle = '#ffc845';
            g.fillText(`${link.order.length} VID MASKINEN · DU ÄR SPELARE ${link.seat + 1}${link.host ? ' · DU STYR' : ''}`, GW / 2, GH - 7);
        } else if (link?.refused) {
            g.fillStyle = 'rgba(7,6,12,0.75)'; g.fillRect(0, GH - 14, GW, 14);
            g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 9px "Courier New", monospace'; g.fillStyle = '#ffc845';
            g.fillText(link.refused === 'the machine is full' ? 'MASKINEN ÄR FULL · DU SPELAR MOT DATORN' : 'DU SPELAR MOT DATORN', GW / 2, GH - 7);
        }
        if (this.waits) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f4f0ff'; g.font = 'bold 12px "Courier New", monospace'; g.fillText(link!.together ? 'VÄNTAR PÅ SPELARE 1…' : 'INGEN KONTAKT, VÄNTA LITE…', GW / 2, GH / 2 + 90); }
        if (this.phase === 'over' && (this.record || this.place)) {
            g.textAlign = 'center'; g.font = 'bold 14px "Courier New", monospace';
            g.fillStyle = Math.floor(this.t * 4) % 2 ? '#3dff9b' : '#2de2e6';
            g.fillText(this.place === 1 ? 'NYTT REKORD!' : this.place ? `PLATS ${this.place} PÅ TOPPLISTAN!` : 'DITT NYA BÄSTA!', GW / 2, GH / 2 + 60);
        }
        // a guest where the lists are the members': what it takes to get on them
        if (this.phase === 'over' && isHeldBack()) {
            g.textAlign = 'center'; g.font = 'bold 10px "Courier New", monospace'; g.fillStyle = '#ffc845';
            g.fillText('BLI MEDLEM I MENYN', GW / 2, GH / 2 + 80);
            g.fillText('FÖR ATT KOMMA MED PÅ TOPPLISTAN', GW / 2, GH / 2 + 93);
        }
    }

    dispose() {
        cancelAnimationFrame(this.raf);
        this.view?.dispose();
        if (this.link?.waits) say('');
        if (this.link) { this.link.stand(); if (arcadeLink.onMsg === this.link.onMsg) arcadeLink.onMsg = arcadeLink.onLine = null; }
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

