// Dart: an electronic dartboard, alone or up to four at one board, each throwing three darts in
// turn. Aim with the stick; the sight sways like a hand, so the ring round it shows where the dart
// may land. Tap A to throw at once, or hold A to breathe out (the ring shrinks for a moment) and
// let go to throw; held too long the hand starts to shake. The host picks the game before it
// starts (only Poängjakt goes on the top list) and whether the
// machine throws too. Only those seated when it starts play; a player who gets up mid-game has the
// machine throw for them. Whoever the machine has thrown for (idle or away) scores nothing on the
// top list for that game; the board still counts the darts, so the round can be finished.
import { clamp, clear, NEON, rng, text } from './kit.ts';
import { DT, GH, GW, NO_PAD, type GameDef, type Pad, type SeatGame } from './types.ts';

import { CX, CY, RB, RING, SECTORS, dartCard, drawBoard } from './dartCard.ts';
export { CX, CY, RB, RING, SECTORS } from './dartCard.ts';

export type Hit = { points: number; n: number; mult: number; label: string };

/** What a dart at (x, y) on the screen scores. */
export function scoreAt(x: number, y: number, rings = RING): Hit {
    const dx = x - CX, dy = y - CY, r = Math.hypot(dx, dy) / RB;
    if (r > 1) return { points: 0, n: 0, mult: 0, label: 'MISS' };
    if (r < rings.bull) return { points: 50, n: 25, mult: 2, label: 'BULL' };
    if (r < rings.outer) return { points: 25, n: 25, mult: 1, label: '25' };
    // clockwise from the top, in degrees; each number has 18°, the 20 from −9° to 9°
    const a = ((Math.atan2(dx, -dy) * 180) / Math.PI + 369) % 360;
    const n = SECTORS[Math.floor(a / 18) % 20]!;
    const mult = r >= rings.doubleIn ? 2 : r >= rings.tripleIn && r < rings.tripleOut ? 3 : 1;
    return { points: n * mult, n, mult, label: mult === 3 ? `T${n}` : mult === 2 ? `D${n}` : String(n) };
}

/** Where on the screen the middle of number n's ring at radius r (parts of RB) is. */
export function spotOf(n: number, r: number): [number, number] {
    if (n === 25) return [CX, CY];
    const i = SECTORS.indexOf(n), a = (i * 18 * Math.PI) / 180;
    return [CX + Math.sin(a) * r * RB, CY - Math.cos(a) * r * RB];
}

export const MODES = ['poang', 'runt', '301', '501', 'halve'] as const;
export type Mode = typeof MODES[number];
export const MODE_NAME = { poang: 'Poängjakt', runt: 'Jorden runt', '301': '301', '501': '501', halve: 'Halvera' };
export const MODE_LINE = {
    poang: 'Flest poäng på åtta rundor. Räknas på topplistan.',
    runt: 'Träffa 1–20 och sedan bull. Dubbel och trippel ger fler steg.',
    '301': 'Nå exakt noll. Går du under noll stryks hela omgången.',
    '501': 'Avsluta med dubbel eller röd bull. Ett kvar stryker omgången.',
    halve: 'Börja på 40. Bara målet ger poäng. Tre missar halverar resultatet.',
};
const TARGETS = [15, 16, -2, 17, 18, -3, 19, 20, 25];
export const ROUNDS = 8, MAX_ROUNDS = 20;

const COLS = [NEON.pink, NEON.cyan, NEON.amber, NEON.green];
const CPU_COL = NEON.violet;

export const LEVELS = ['Casual', 'Club', 'Pro'] as const;
export type Level = typeof LEVELS[number];
export const AIM_SPEED = 85;
// Bounds are fractions of the outside double radius. Pro uses WDF board
// dimensions in mm (traditional 8 mm bands, 170 mm scoring radius).
export const SETTINGS = {
    Casual: { rings: RING, sway: 14, steady: .45, shake: 1.20, speed: 1 },
    Club: {
        rings: { bull: .046, outer: .106, tripleIn: .565, tripleOut: .635, doubleIn: .93 },
        sway: 17, steady: .50, shake: .90, speed: 1.15,
    },
    Pro: {
        rings: { bull: 6.35 / 170, outer: 15.9 / 170, tripleIn: 99 / 170, tripleOut: 107 / 170, doubleIn: 162 / 170 },
        sway: 20, steady: .55, shake: .75, speed: 1.32,
    },
};
export const LEVEL_INFO = {
    Casual: 'Breda fält. Du har 0,75 s att släppa när siktet blir grönt.',
    Club: 'Smalare fält. Släpp inom 0,40 s när siktet blir grönt.',
    Pro: 'Tävlingsmått. Släpp inom 0,20 s. Extra darr vid avgörande kast.',
};
/** A dart's flight and the look at where it went (s); no throw before AIM_MIN into a dart. */
export const FLY = 0.3, LOOK = 0.5, AIM_MIN = 0.25, TURN_END = 1.4;
/** After this long without a touch on their turn (s), the machine throws a player's dart. */
export const IDLE = 15;
/** The machine's aim is off by about this (px). */
const CPU_ERR = 7;

export type Player = {
    /** the seat that throws, −1 the machine */
    seat: number;
    /** Poängjakt: points; Jorden runt: the number aimed at (21 = the bull, 22 = done); 301: what is left */
    score: number;
    darts: number;
    /** 301: what was left when the turn began (a bust goes back to it) */
    start: number;
    /** the machine throws for a player who got up */
    away: boolean;
    /** the machine has thrown at least one of this player's darts (idle or away): the board still
     *  counts it, but nothing of this game goes on the top list in their name */
    helped: boolean;
};

type Stuck = { x: number; y: number; label: string };

/** How hard the hand sways after holding A for `held` seconds (1 at rest). */
export function swayOf(held: number, level: Level = 'Club'): number {
    const { steady, shake } = SETTINGS[level];
    if (held <= 0) return 1;
    if (held < steady) return 1 - 0.45 * (held / steady);
    if (held < shake) return 0.55;
    return Math.min(2, 0.55 + (held - shake) * 1.4);
}

const r = (v: number) => Math.round(v * 10) / 10;

export class Dart implements SeatGame {
    score = 0;
    over = false;
    view = 0;
    /** 'menu': the host picks; 'aim', 'fly', 'look': a dart; 'turn': between turns; 'end' */
    phase: 'menu' | 'aim' | 'fly' | 'look' | 'turn' | 'end' = 'menu';
    mode: Mode = 'poang';
    cpu = false;
    level: Level = 'Club';
    get settings() { return SETTINGS[this.level]; }
    get rings() { return this.settings.rings; }
    get pressure() {
        const p = this.players[this.cur];
        if (!p || this.level !== 'Pro' || this.phase !== 'aim') return false;
        if (this.mode === 'runt') return p.score === 21;
        if (!this.countdown) return this.round === this.limit && this.dart === 2;
        const left = p.score;
        if (this.mode === '501') return left === 50 || (left <= 40 && left % 2 === 0);
        return left <= 20 || left === 25 || left === 50 || (left <= 40 && left % 2 === 0) || (left <= 60 && left % 3 === 0);
    }
    get swayRadius() {
        return this.settings.sway * swayOf(this.held, this.level) * (this.pressure ? 1.2 : 1);
    }
    get release() {
        return this.held >= this.settings.shake ? 'late' : this.held >= this.settings.steady ? 'steady' : this.held ? 'early' : 'idle';
    }
    /** 0 game, 1 difficulty, 2 computer */
    row = 0;
    players: Player[] = [];
    /** whose turn (index in players), which dart (0..2), the round (1..) */
    cur = 0;
    dart = 0;
    round = 1;
    /** where the stick points, and the sight with its sway */
    ax = CX;
    ay = CY - 40;
    sx = CX;
    sy = CY - 40;
    /** how long A has been held (s), 0 when it isn't */
    held = 0;
    /** time in this phase (s) */
    t = 0;
    /** the darts in the board this turn, and what the last one scored */
    stuck: Stuck[] = [];
    last: Hit | null = null;
    /** what this turn made (points), and a word for its end ("FÖR MYCKET!") */
    turnPts = 0;
    word = '';
    /** who won (indexes in players), at the end */
    winners: number[] = [];
    /** seats with somebody at them, last step */
    seated = [true, false, false, false];
    /** the sway's phase for this dart */
    private ph = 0;
    private clock = 0;
    /** A must be let go before this dart can be thrown */
    private needUp = false;
    private prevA = false;
    /** the machine's aim for this dart */
    private cpuAim: [number, number] | null = null;
    /** how long the machine (and the demo player) holds A for this dart */
    private hold = 0.5;
    /** the machine moved the sight last step */
    private byMachine = false;
    /** how long each seat has done nothing while it was their dart (s); kept from dart to dart and
     *  turn to turn, so an idle player stays idle (the machine throwing at once) until they touch something */
    private idle = [0, 0, 0, 0];
    private r: () => number;
    constructor(seed: number) { this.r = rng(seed); }

    step(pad: Pad, hit: Pad) { this.stepSeats([pad, null, null, null], [hit, null, null, null]); }

    stepSeats(pads: (Pad | null)[], hits: (Pad | null)[]) {
        if (this.over) return;
        this.seated = [0, 1, 2, 3].map((i) => !!pads[i]);
        this.clock += DT; this.t += DT;
        if (this.phase === 'menu') return this.menu(pads[0] ?? NO_PAD, hits[0] ?? NO_PAD);
        // a player who got up has the machine throw for them; one back at the board throws again
        for (const p of this.players) if (p.seat >= 0) p.away = !pads[p.seat];
        const p = this.players[this.cur]!;
        if (this.phase === 'aim') {
            // a player who does nothing for a long while has the machine throw for them, so nobody waits for ever
            const pad = p.seat >= 0 && !p.away ? pads[p.seat] ?? NO_PAD : null;
            if (pad) {
                if (pad.left || pad.right || pad.up || pad.down || pad.a || pad.b) this.idle[p.seat] = 0;
                else this.idle[p.seat] = Math.min(IDLE, this.idle[p.seat]! + DT);
            }
            const mine = !!pad && this.idle[p.seat]! < IDLE;
            // A remote tap may have started and ended between network frames.
            const tap = mine && !pad.a && hits[p.seat]?.a;
            const input = mine ? pad : this.cpuPad();
            this.aim(p, tap ? { ...input, a: true } : input, !mine);
        }
        else if (this.phase === 'fly' && this.t >= FLY) this.land(p);
        else if (this.phase === 'look' && this.t >= LOOK) this.next(p);
        else if (this.phase === 'turn' && this.t >= TURN_END) this.nextTurn();
        this.sway();
    }

    private menu(pad: Pad, hit: Pad) {
        if (hit.up || hit.down) this.row = (this.row + (hit.down ? 1 : 2)) % 3;
        const d = (hit.right ? 1 : 0) - (hit.left ? 1 : 0);
        if (d && this.row === 0) this.mode = MODES[(MODES.indexOf(this.mode) + d + MODES.length) % MODES.length]!;
        if (d && this.row === 1) this.level = LEVELS[(LEVELS.indexOf(this.level) + d + LEVELS.length) % LEVELS.length]!;
        if (d && this.row === 2 && !this.seated.every(Boolean)) this.cpu = !this.cpu;
        if (hit.a) { this.begin(); this.needUp = pad.a; }
    }

    /** Starts the game with whoever sits at the board now, and the machine if asked for. */
    begin() {
        const first = { poang: 0, runt: 1, '301': 301, '501': 501, halve: 40 }[this.mode];
        this.players = [];
        for (let s = 0; s < 4; s++) if (this.seated[s]) this.players.push({ seat: s, score: first, darts: 0, start: first, away: false, helped: false });
        if (!this.players.length) this.players.push({ seat: 0, score: first, darts: 0, start: first, away: false, helped: false });
        if (this.cpu && this.players.length < 4) this.players.push({ seat: -1, score: first, darts: 0, start: first, away: false, helped: false });
        this.idle = [0, 0, 0, 0];
        this.cur = 0; this.round = 1; this.dart = 0;
        this.startDart(true);
    }

    private startDart(turn: boolean) {
        this.phase = 'aim'; this.t = 0; this.held = 0; this.cpuAim = null;
        this.byMachine = false;
        this.ph = this.r() * Math.PI * 2;
        this.hold = 0.3 + this.r() * 0.7;
        if (turn) { this.stuck = []; this.turnPts = 0; this.word = ''; this.players[this.cur]!.start = this.players[this.cur]!.score; this.ax = CX; this.ay = CY - 40; }
        this.needUp = this.prevA;
    }

    private aim(p: Player, pad: Pad, machine: boolean) {
        // a player who touches something while the machine aims for them takes the dart over: what the
        // machine held of A isn't theirs to let go
        if (this.byMachine && !machine) { this.held = 0; this.prevA = pad.a; this.needUp = pad.a; }
        this.byMachine = machine;
        const v = AIM_SPEED * DT * (pad.b ? .32 : 1);
        this.ax = clamp(this.ax + ((pad.right ? 1 : 0) - (pad.left ? 1 : 0)) * v, CX - 118, CX + 118);
        this.ay = clamp(this.ay + ((pad.down ? 1 : 0) - (pad.up ? 1 : 0)) * v, CY - 118, CY + 118);
        if (!pad.a) this.needUp = false;
        const was = this.prevA;
        this.prevA = pad.a;
        if (this.needUp) return;
        if (pad.a) { this.held += DT; return; }
        // let go: the dart goes where the sight is now
        if (was && this.held > 0 && this.t >= AIM_MIN) {
            if (machine && p.seat >= 0) p.helped = true;
            this.throwDart(p);
        }
        this.held = 0;
    }

    private throwDart(p: Player) {
        this.sway();
        const gx = (this.r() + this.r() - 1) * 2.2, gy = (this.r() + this.r() - 1) * 2.2;
        this.sx += gx; this.sy += gy;
        p.darts++;
        this.phase = 'fly'; this.t = 0; this.held = 0;
    }

    get countdown() { return this.mode === '301' || this.mode === '501'; }
    get limit() { return this.mode === 'halve' ? TARGETS.length : this.mode === 'poang' ? ROUNDS : MAX_ROUNDS; }
    get goal() { return TARGETS[this.round - 1]!; }
    get goalName() {
        return this.goal === -2 ? 'Dubbel' : this.goal === -3 ? 'Trippel' : this.goal === 25 ? 'Bull' : String(this.goal);
    }

    private land(p: Player) {
        const h = scoreAt(this.sx, this.sy, this.rings);
        this.last = h;
        this.stuck.push({ x: this.sx, y: this.sy, label: h.label });
        this.phase = 'look'; this.t = 0;
        if (this.mode === 'halve') {
            if (h.n === this.goal || h.mult === -this.goal) {
                this.turnPts += h.points;
                p.score += h.points;
            } else if (this.dart === 2 && !this.turnPts) {
                p.score = Math.floor(p.score / 2);
                this.word = 'HALVERAT!';
            }
        } else if (this.mode === 'poang') { p.score += h.points; this.turnPts += h.points; }
        else if (this.mode === 'runt') {
            if (p.score <= 20 && h.n === p.score) p.score = Math.min(21, p.score + h.mult);
            else if (p.score === 21 && h.n === 25) p.score = 22;
        } else {
            const left = p.score - h.points;
            const invalidFinish = this.mode === '501' && (left === 1 || (left === 0 && h.mult !== 2));
            if (left < 0 || invalidFinish) {
                p.score = p.start;
                this.word = invalidFinish ? 'KRÄVER DUBBEL!' : 'FÖR MYCKET!';
                this.turnPts = 0;
                this.dart = 2;
            } else { p.score = left; this.turnPts += h.points; }
        }
        this.score = this.scoreOf(0);
    }

    private done(p: Player) { return (this.mode === 'runt' && p.score === 22) || (this.countdown && p.score === 0); }

    private next(p: Player) {
        if (this.dart < 2 && !this.done(p)) { this.dart++; this.startDart(false); return; }
        if (this.done(p)) this.word = 'KLART!';
        else if (!this.word) this.word = this.mode === 'runt' ? (p.score > p.start ? 'BRA!' : 'NÄSTA GÅNG!') : `${this.turnPts} POÄNG`;
        this.phase = 'turn'; this.t = 0;
    }

    private nextTurn() {
        const last = this.cur === this.players.length - 1;
        if (last) {
            const finished = this.players.some((q) => this.done(q));
            if (finished || this.round >= this.limit) return this.end();
            this.round++;
        }
        this.cur = last ? 0 : this.cur + 1;
        this.dart = 0;
        this.startDart(true);
    }

    private end() {
        const rank = (q: Player) => this.countdown ? -q.score : q.score;
        const best = Math.max(...this.players.map(rank));
        this.winners = this.players.map((q, i) => (rank(q) === best ? i : -1)).filter((i) => i >= 0);
        this.phase = 'end'; this.t = 0;
        this.over = true;
    }

    /** The sight: where the stick points, swaying as a hand does. */
    private sway() {
        if (this.phase !== 'aim') return;
        const k = this.swayRadius, c = this.clock * this.settings.speed, ph = this.ph;
        this.sx = this.ax + k * (0.75 * Math.sin(c * 1.9 + ph) + 0.25 * Math.sin(c * 4.3 + ph * 2));
        this.sy = this.ay + k * (0.75 * Math.cos(c * 1.4 + ph) + 0.25 * Math.sin(c * 3.7 + 1 + ph));
    }

    /** Where to aim to do well now. */
    target(p: Player): [number, number] {
        const double = (this.rings.doubleIn + 1) / 2;
        const triple = (this.rings.tripleIn + this.rings.tripleOut) / 2;
        if (this.mode === 'runt') return p.score >= 21 ? [CX, CY] : spotOf(p.score, 0.77);
        if (this.mode === 'halve') return this.goal < 0 ? spotOf(20, this.goal === -2 ? double : triple) : spotOf(this.goal, 0.77);
        if (this.mode === '501' && p.score <= 60) {
            if (p.score === 50) return [CX, CY];
            if (p.score <= 40 && p.score % 2 === 0) return spotOf(p.score / 2, double);
            return spotOf(p.score < 40 ? 1 : p.score - 40, 0.77);
        }
        if (this.mode === '301') {
            const left = p.score;
            if (left <= 20) return spotOf(left, 0.77);
            if (left === 25) return [CX, CY - RB * (this.rings.bull + this.rings.outer) / 2];
            if (left === 50) return [CX, CY];
            if (left <= 40 && left % 2 === 0) return spotOf(left / 2, double);
            if (left <= 60 && left % 3 === 0) return spotOf(left / 3, triple);
            if (left <= 60) return spotOf(Math.min(20, left - 20), 0.77);
        }
        return spotOf(20, triple);
    }

    /** What the machine holds when it throws. */
    private cpuPad(): Pad {
        const p = this.players[this.cur]!;
        if (!this.cpuAim) { const [x, y] = this.target(p); this.cpuAim = [x + (this.r() * 2 - 1) * CPU_ERR, y + (this.r() * 2 - 1) * CPU_ERR]; }
        return this.toward(this.cpuAim[0], this.cpuAim[1], this.hold);
    }

    /** A pad that moves the sight to (x, y), then holds A for `hold` s and lets go. */
    private toward(x: number, y: number, hold: number): Pad {
        const pad = { ...NO_PAD }, e = 1.6;
        if (x < this.ax - e) pad.left = true; else if (x > this.ax + e) pad.right = true;
        if (y < this.ay - e) pad.up = true; else if (y > this.ay + e) pad.down = true;
        const there = !pad.left && !pad.right && !pad.up && !pad.down;
        pad.a = there && this.t >= AIM_MIN && this.held < hold && !this.needUp;
        return pad;
    }

    bot(): Pad {
        if (this.phase === 'menu') return { ...NO_PAD, a: this.t > 0.6 };
        const p = this.players[this.cur];
        if (this.phase !== 'aim' || !p || p.seat !== 0) return NO_PAD;
        if (!this.cpuAim) { const [x, y] = this.target(p); this.cpuAim = [x + (this.r() * 2 - 1) * 4, y + (this.r() * 2 - 1) * 4]; }
        return this.toward(this.cpuAim[0], this.cpuAim[1], this.hold);
    }

    /** What goes on the top list for a seat: Poängjakt's points, and only if the machine threw none of
     *  that player's darts. */
    scoreOf(seat: number) {
        const p = this.players.find((q) => q.seat === seat);
        return this.mode === 'poang' && p && !p.helped ? p.score : 0;
    }

    // ── between the host and the others at the board
    packAll() { /* every pack is all of it */ }
    pack(): string {
        return JSON.stringify({
            p: this.phase, m: this.mode, level: this.level, c: this.cpu ? 1 : 0, w: this.row, u: this.cur, d: this.dart, n: this.round,
            a: [r(this.ax), r(this.ay), r(this.sx), r(this.sy), this.held, this.t],
            s: this.stuck.map((q) => [r(q.x), r(q.y), q.label]),
            l: this.last ? [this.last.points, this.last.n, this.last.mult, this.last.label] : 0,
            q: this.players.map((q) => [q.seat, q.score, q.darts, q.away ? 1 : 0, q.helped ? 1 : 0]),
            t: this.turnPts, x: this.word, v: this.winners, e: this.seated.map((b) => (b ? 1 : 0)),
        });
    }
    unpack(s: string) {
        const o = JSON.parse(s) as Record<string, unknown>;
        if (!o || typeof o !== 'object' || !Array.isArray(o.a) || !Array.isArray(o.q)) return;
        this.level = LEVELS.find(level => level === o.level) ?? 'Club';
        this.phase = o.p as Dart['phase']; this.mode = o.m as Mode; this.cpu = o.c === 1; this.row = Number(o.w) || 0;
        this.cur = Number(o.u) || 0; this.dart = Number(o.d) || 0; this.round = Number(o.n) || 1;
        [this.ax, this.ay, this.sx, this.sy, this.held, this.t] = o.a as [number, number, number, number, number, number];
        this.stuck = (o.s as [number, number, string][]).map(([x, y, label]) => ({ x, y, label }));
        const l = o.l as [number, number, number, string] | 0;
        this.last = l ? { points: l[0], n: l[1], mult: l[2], label: l[3] } : null;
        this.players = (o.q as [number, number, number, number, number][]).map(([seat, score, darts, away, helped]) => ({ seat, score, darts, start: score, away: away === 1, helped: helped === 1 }));
        this.turnPts = Number(o.t) || 0; this.word = String(o.x ?? ''); this.winners = (o.v as number[]) ?? [];
        this.seated = ((o.e as number[]) ?? []).map((b) => b === 1);
        this.over = this.phase === 'end';
        this.score = this.scoreOf(0);
    }

    // ── the screen
    nameOf(p: Player) { return p.seat < 0 ? 'DATORN' : p.seat === this.view ? 'DU' : `SPELARE ${p.seat + 1}`; }
    private colOf(p: Player) { return p.seat < 0 ? CPU_COL : COLS[p.seat]!; }
    status(p: Player) {
        if (this.mode !== 'runt') return String(p.score);
        return p.score >= 22 ? 'KLAR' : p.score === 21 ? 'BULL' : String(p.score);
    }

    draw(g: CanvasRenderingContext2D, t: number) {
        clear(g, '#07060c');
        if (this.phase === 'menu') return this.drawMenu(g, t);
        const p = this.players[this.cur];
        const aimAt = this.mode === 'runt' && p && this.phase !== 'end' ? p.score : 0;
        drawBoard(g, aimAt, 1, this.rings);
        // the darts in the board
        for (const q of this.stuck) drawDart(g, q.x, q.y, 1);
        if (p && this.phase === 'fly') {
            const k = clamp(this.t / FLY, 0, 1), x = CX + (this.sx - CX) * k, y = GH + 20 + (this.sy - GH - 20) * k;
            drawDart(g, x, y, 2.4 - 1.4 * k);
        }
        if (p && this.phase === 'aim') {
            // where the dart may land: the ring of the sway, green while the hand is steady
            const k = this.swayRadius, steady = this.release === 'steady';
            g.strokeStyle = steady ? NEON.green : this.release === 'late' ? NEON.orange : 'rgba(244,240,255,0.55)';
            g.lineWidth = 1.5;
            g.beginPath(); g.arc(this.ax, this.ay, k + 2, 0, Math.PI * 2); g.stroke();
            const col = this.colOf(p);
            g.strokeStyle = col; g.lineWidth = 2;
            g.beginPath(); g.arc(this.sx, this.sy, 4, 0, Math.PI * 2); g.stroke();
            g.beginPath(); g.moveTo(this.sx - 8, this.sy); g.lineTo(this.sx - 5, this.sy); g.moveTo(this.sx + 5, this.sy); g.lineTo(this.sx + 8, this.sy);
            g.moveTo(this.sx, this.sy - 8); g.lineTo(this.sx, this.sy - 5); g.moveTo(this.sx, this.sy + 5); g.lineTo(this.sx, this.sy + 8); g.stroke();
        }
        if (this.last && (this.phase === 'look' || this.phase === 'turn') && this.stuck.length) {
            const q = this.stuck[this.stuck.length - 1]!, h = this.last;
            const s = h.points ? (h.mult > 1 && h.n !== 25 ? `${h.label} · ${h.points}` : h.label === 'BULL' ? 'BULLSEYE!' : String(h.points)) : 'MISS';
            g.fillStyle = 'rgba(7,6,12,0.75)'; g.fillRect(q.x - 34, q.y - 26, 68, 15);
            text(g, s, q.x, q.y - 18, 11, h.mult === 3 || h.n === 25 ? NEON.amber : NEON.white);
        }
        // the top: the game and the round, whose turn
        g.fillStyle = 'rgba(7,6,12,0.8)'; g.fillRect(0, 0, GW, 18);
        text(g, this.mode === 'halve' ? 'MÅL ' + this.goalName : `${MODE_NAME[this.mode]} · ${this.round}/${this.limit}`, 5, 10, 10, NEON.cyan, 'left');
        if (p && this.phase !== 'end') text(g, `${this.nameOf(p)} · PIL ${this.dart + 1}/3`, GW - 5, 10, 10, this.colOf(p), 'right');
        this.drawPlayers(g);
        if (this.phase === 'turn' && p) {
            g.fillStyle = 'rgba(7,6,12,0.82)'; g.fillRect(0, CY - 26, GW, 52);
            text(g, this.word, GW / 2, CY - 10, 18, this.word === 'FÖR MYCKET!' ? NEON.orange : NEON.amber);
            const nx = this.players[(this.cur + 1) % this.players.length]!;
            const more = !(this.cur === this.players.length - 1 && (this.players.some((q) => this.done(q)) || this.round >= this.limit));
            if (more && this.players.length > 1) text(g, `NÄSTA: ${this.nameOf(nx)}`, GW / 2, CY + 13, 11, this.colOf(nx));
        }
        if (p && this.phase === 'aim' && this.round === 1 && this.dart === 0 && this.t < 4 && p.seat === this.view) {
            g.fillStyle = 'rgba(7,6,12,0.75)'; g.fillRect(0, CY + 72, GW, 30);
            text(g, 'SIKTA MED PILARNA', GW / 2, CY + 80, 10, NEON.white);
            text(g, 'HÅLL A, SLÄPP FÖR ATT KASTA', GW / 2, CY + 93, 10, NEON.amber);
        }
        if (this.phase === 'end') this.drawEnd(g, t);
    }

    private drawPlayers(g: CanvasRenderingContext2D) {
        const n = Math.max(1, this.players.length), y0 = 268, w = GW / n;
        g.fillStyle = 'rgba(20,18,30,0.92)'; g.fillRect(0, y0 - 6, GW, GH - y0 + 6);
        this.players.forEach((q, i) => {
            const x = w * i + w / 2, on = i === this.cur && this.phase !== 'end', col = this.colOf(q);
            if (on) { g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(w * i + 2, y0 - 4, w - 4, GH - y0 + 2); g.fillStyle = col; g.fillRect(w * i + 2, y0 - 4, w - 4, 2); }
            text(g, this.nameOf(q) + (q.away ? '*' : ''), x, y0 + 8, n > 3 ? 8 : 10, col);
            text(g, this.status(q), x, y0 + 28, n > 3 ? 16 : 20, on ? NEON.white : '#b9b2cc');
            if (this.mode === 'runt') text(g, 'NÄSTA', x, y0 + 44, 8, '#8a83a0');
            else if (this.countdown) text(g, 'KVAR', x, y0 + 44, 8, '#8a83a0');
            else text(g, 'POÄNG', x, y0 + 44, 8, '#8a83a0');
        });
    }

    private drawMenu(g: CanvasRenderingContext2D, t: number) {
        drawBoard(g, 0, 0.35, this.rings);
        text(g, 'DART', GW / 2, 34, 30, NEON.cyan);
        const humans = this.seated.filter(Boolean).length;
        text(g, humans > 1 ? `${humans} SPELARE VID TAVLAN` : 'DU SPELAR SJÄLV', GW / 2, 62, 11, NEON.white);
        if (humans <= 1) text(g, 'fler kan ställa sig vid tavlan', GW / 2, 75, 9, '#b9b2cc');
        const rows: [string, string][] = [['SPEL', MODE_NAME[this.mode]], ['NIVÅ', this.level], ['DATORN SPELAR', this.cpu ? 'JA' : 'NEJ']];
        rows.forEach(([k, v], i) => {
            const y = 98 + i * 39, on = this.row === i;
            g.fillStyle = on ? 'rgba(45,226,230,0.16)' : 'rgba(7,6,12,0.7)'; g.fillRect(16, y - 16, GW - 32, 38);
            if (on) { g.strokeStyle = NEON.cyan; g.lineWidth = 1.5; g.strokeRect(16, y - 16, GW - 32, 38); }
            text(g, k, GW / 2, y - 6, 9, '#b9b2cc');
            text(g, `◀ ${v} ▶`, GW / 2, y + 9, 14, on ? NEON.amber : NEON.white);
        });
        const description = this.row === 1 ? LEVEL_INFO[this.level] : MODE_LINE[this.mode];
        const split = description.lastIndexOf(' ', 36);
        text(g, description.slice(0, split), GW / 2, 206, 9, NEON.white);
        text(g, description.slice(split + 1), GW / 2, 218, 9, NEON.white);
        g.fillStyle = 'rgba(7,6,12,0.75)'; g.fillRect(0, 232, GW, 44);
        text(g, '↑ ↓ VÄLJ · ← → ÄNDRA', GW / 2, 244, 10, '#b9b2cc');
        if (this.view === 0) { if (Math.floor(t * 2) % 2 === 0) text(g, 'A: STARTA', GW / 2, 264, 14, NEON.pink); }
        else text(g, 'SPELARE 1 STARTAR', GW / 2, 264, 12, NEON.pink);
    }

    private drawEnd(g: CanvasRenderingContext2D, t: number) {
        g.fillStyle = 'rgba(7,6,12,0.85)'; g.fillRect(0, 40, GW, 170);
        const mine = this.players.findIndex((q) => q.seat === this.view);
        const won = this.winners.includes(mine);
        const solo = this.players.length === 1;
        const head = solo ? 'BRA KASTAT!' : won ? (this.winners.length > 1 ? 'OAVGJORT!' : 'DU VANN!') : `${this.nameOf(this.players[this.winners[0] ?? 0]!)} VANN`;
        text(g, head, GW / 2, 62, 22, won || solo ? NEON.green : NEON.pink);
        const order = this.players.map((q, i) => ({ q, i })).toSorted((a, b) => (this.countdown ? a.q.score - b.q.score : b.q.score - a.q.score));
        order.forEach(({ q }, k) => {
            const y = 92 + k * 20;
            text(g, `${k + 1}. ${this.nameOf(q)}`, 40, y, 12, this.colOf(q), 'left');
            const s = this.mode === 'poang' || this.mode === 'halve' ? `${q.score} p` : this.countdown ? `${q.score} kvar` : q.score >= 22 ? 'klar' : `på ${q.score === 21 ? 'bull' : q.score}`;
            text(g, s, GW - 40, y, 12, NEON.white, 'right');
        });
        const me = this.players[mine];
        if (solo && me) text(g, `${me.darts} pilar`, GW / 2, 178, 11, '#b9b2cc');
        if (Math.floor(t * 2) % 2 === 0) text(g, 'tryck A', GW / 2, 198, 11, NEON.amber);
    }
}

/** A dart seen from behind, its tip at (x, y), `s` times its size in the board. */
function drawDart(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(x + 1.5 * s, y + 1.5 * s, 2.2 * s, 0, Math.PI * 2); g.fill();
    g.fillStyle = NEON.cyan;
    g.beginPath(); g.moveTo(x, y - 6 * s); g.lineTo(x + 3 * s, y - 1 * s); g.lineTo(x, y); g.lineTo(x - 3 * s, y - 1 * s); g.closePath(); g.fill();
    g.fillStyle = NEON.pink;
    g.beginPath(); g.moveTo(x - 6 * s, y); g.lineTo(x - 1 * s, y - 3 * s); g.lineTo(x, y); g.lineTo(x - 1 * s, y + 3 * s); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(x + 6 * s, y); g.lineTo(x + 1 * s, y - 3 * s); g.lineTo(x, y); g.lineTo(x + 1 * s, y + 3 * s); g.closePath(); g.fill();
    g.fillStyle = '#d8d8e0'; g.beginPath(); g.arc(x, y, 1.6 * s, 0, Math.PI * 2); g.fill();
}

export const DART: GameDef = {
    ...dartCard,
    howto: '← → ↑ ↓ sikta · håll A och släpp för att kasta · ringen visar var pilen kan landa · fler vid tavlan turas om',
    padHow: (k) => `${k.go} siktar · håll ${k.a} och släpp för att kasta · ringen visar var pilen kan landa · fler vid tavlan turas om`,
    make: (seed) => new Dart(seed),
};
