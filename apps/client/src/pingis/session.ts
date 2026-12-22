// A pingis match that we play (AGENTS.md section 56, docs/design/game-engine.md): the game server
// runs it (packages/sports/src/pingis.ts); this page sends what we hold (`match` `pad`) and draws
// the frames it gets, the others a little behind and our own hand ahead (gamekit's Follower). The
// layer (Pingis.tsx) draws it in first person, the HUD (PingisHud.tsx) shows it, and the player
// (Player.tsx) stands still and hands the camera over while it is on.
//
// The hand: the mouse (or a finger dragged anywhere) moves it across, where it goes it stays; A and
// D move it too, the gamepad's stick holds it. Up the screen (W) is long, down (S) short. The hit is
// the computer's: the racket meets the ball by itself. Held at the hit: Skruv (mellanslag, the left
// button) or Skär (E, the right button). Shift sprints round the table in rundpingis.
import { signal } from 'sigx';
import { isMatch, type Board, type ClientMessage, type GameInfo, type MatchOutMsg } from '@elmhood/protocol';
import { Follower, padText, readFrame, type Pad } from '@elmhood/gamekit';
import {
    EV_EDGE, EV_FINAL, EV_FLOOR, EV_HIT, EV_LET, EV_LIFE, EV_NET, EV_OUT, EV_OVER, EV_POINT, EV_SERVE, EV_SKAR, EV_SKRUV, EV_SMASH, EV_TABLE,
    DUBBEL, P_RALLY, P_SERVE, PINGIS_GAMES, PingisPlay, RUND, SERVE, SKAR, SKRUV, SPRINT_B, S_OUT, S_QUEUE, S_RUN,
    W_LATE, W_LONG, W_MISS, W_NET, W_SERVE, W_TWICE,
} from '@elmhood/sports';
import { BOARDS } from '../games/boards.ts';
import { play } from '../games/state.ts';
import { nameFor } from '../games/flow.ts';
import { EndScreen, MOVE_KEYS, takesKey } from '../court/sides.ts';
import { gamepad, moving } from '../court/moving.ts';
import { pingisView, readPingis, type PingisFrame } from './frame.ts';

/** A stick that moves sends at most this often (ms); a button at once; nothing new, once a second. */
const STICK_EVERY = 33, STILL_EVERY = 1000;
/** The keys the match takes while it is played. */
export const PINGIS_KEYS: ReadonlySet<string> = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Space', 'KeyJ', 'KeyE', 'KeyK', 'ShiftLeft', 'ShiftRight', 'Enter', 'KeyF',
]);

/** What the HUD shows. */
export const pingis = signal({
    on: false,
    mode: 0, rally: 0, best: 0, stroke: '',
    name: '',
    seat: 0,
    /** singel and dubbel: the side we play; the score by side */
    side: 0,
    score: [0, 0] as [number, number],
    /** another person on the other side, and on ours */
    two: false, mates: false,
    /** what we do now: 'play' at the table, 'serve' with the ball in hand, 'run' round it, 'queue', 'out' */
    doing: 'play' as 'play' | 'serve' | 'run' | 'queue' | 'out',
    /** rundpingis: our place in the queue (1 next), lives, how many are still in, the final */
    place: 0, lives: 0, alive: 0, final: false,
    /** the big words across the screen, and until when (performance.now) */
    banner: '', bannerUntil: 0, good: true,
    /** the line under the score: why the last point went as it did */
    why: '',
    result: null as null | { won: boolean; word: string; score: string; aborted: boolean },
});

/** Who sits where in the match we play: a player per seat (0 nobody), and whether they are here. */
export const pingisSeats = { who: [] as number[], here: [] as boolean[], mine: -1 };

/** Where match messages go (net.ts sets `send`) and arrive (`onMsg`). */
export const pingisWire = { send: (_m: ClientMessage) => {}, onMsg: (_m: MatchOutMsg) => {} };

/** The touch buttons (PingisHud.tsx) write these. */
export const pingisTouch = { skruv: false, skar: false, serve: false, sprint: false };

type Live = {
    game: number; board: Board; mode: number;
    follow: Follower<PingisFrame> | null;
    sent: Pad | null; sentAt: number; resting: boolean;
    told: number;
    ended: boolean; left: boolean;
    last: PingisFrame | null;
};

let live: Live | null = null;
const keys = new Set<string>();
let listening = false;
const endScreen = new EndScreen();
/** The hand as the mouse, a finger or A and D put it (-1..1 across, -1 long..1 short). */
const hand = { x: 0, y: 0, mouse: { l: false, r: false }, finger: -1, fx: 0, fy: 0 };

function onKey(e: KeyboardEvent) {
    if (e.type === 'keyup') { keys.delete(e.code); return; }
    if (live?.ended) {
        if (e.code === 'Escape') { endScreen.escape(); e.stopPropagation(); }
        else if (takesKey(e.code, e.target as HTMLElement | null, true, MOVE_KEYS)) keys.add(e.code);
        return;
    }
    if (!takesKey(e.code, e.target as HTMLElement | null, !!live && !live.ended, PINGIS_KEYS)) return;
    e.stopPropagation();
    keys.add(e.code);
}
const onBlur = () => { keys.clear(); hand.mouse.l = hand.mouse.r = false; };
const onShow = () => rest(document.hidden);
/** On the game's own picture only: a press on the HUD is the HUD's. */
const onCanvas = (e: Event) => (e.target as HTMLElement | null)?.tagName === 'CANVAS';
function onMove(e: PointerEvent) {
    if (e.pointerType === 'mouse') {
        // movement, not the place: the same with the pointer locked
        hand.x = Math.max(-1, Math.min(1, hand.x + e.movementX / Math.max(300, innerWidth * 0.42)));
        hand.y = Math.max(-1, Math.min(1, hand.y + e.movementY / Math.max(240, innerHeight * 0.5)));
    } else if (e.pointerId === hand.finger) {
        // a finger dragged anywhere on the picture: across moves the hand, as far as it moved
        hand.x = Math.max(-1, Math.min(1, hand.x + (e.clientX - hand.fx) / Math.max(200, innerWidth * 0.38)));
        hand.y = Math.max(-1, Math.min(1, hand.y + (e.clientY - hand.fy) / Math.max(175, innerHeight * .35)));
        hand.fx = e.clientX; hand.fy = e.clientY;
    }
}
function onDown(e: PointerEvent) {
    // A phone has a full-screen walking surface over the canvas. Own that drag
    // until release, leaving the mic and HUD buttons to their handlers.
    if (!onCanvas(e) && !(e.target as HTMLElement | null)?.classList?.contains('touch')) return;
    if (e.pointerType !== 'mouse') e.stopPropagation();
    if (e.pointerType === 'mouse') { if (e.button === 0) hand.mouse.l = true; if (e.button === 2) hand.mouse.r = true; }
    else if (hand.finger < 0) { hand.finger = e.pointerId; hand.fx = e.clientX; hand.fy = e.clientY; }
}
function onUp(e: PointerEvent) {
    if (e.pointerType === 'mouse') { if (e.button === 0) hand.mouse.l = false; if (e.button === 2) hand.mouse.r = false; }
    else if (e.pointerId === hand.finger) hand.finger = -1;
}
const onMenu = (e: Event) => { if (live && !live.ended && onCanvas(e)) e.preventDefault(); };
function listen(on: boolean) {
    if (on === listening) return;
    listening = on;
    if (on) {
        addEventListener('keydown', onKey, true); addEventListener('keyup', onKey, true); addEventListener('blur', onBlur);
        addEventListener('pointermove', onMove, true); addEventListener('pointerdown', onDown, true); addEventListener('pointerup', onUp, true); addEventListener('pointercancel', onUp, true);
        addEventListener('contextmenu', onMenu, true);
        document.addEventListener('visibilitychange', onShow);
    } else {
        removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKey, true); removeEventListener('blur', onBlur);
        removeEventListener('pointermove', onMove, true); removeEventListener('pointerdown', onDown, true); removeEventListener('pointerup', onUp, true); removeEventListener('pointercancel', onUp, true);
        removeEventListener('contextmenu', onMenu, true);
        document.removeEventListener('visibilitychange', onShow);
        keys.clear(); hand.x = 0; hand.y = 0; hand.mouse.l = hand.mouse.r = false; hand.finger = -1;
    }
}

function rest(on: boolean) {
    const l = live;
    if (!l || l.ended || on === l.resting) return;
    l.resting = on;
    pingisWire.send({ type: 'match', act: on ? 'rest' : 'back' });
}

let padAt = 0;
/** Our pad now: the hand, the keys, the gamepad and the touch buttons together. */
export function readPad(now = performance.now()): Pad {
    const dt = Math.min(0.1, Math.max(0, (now - padAt) / 1000));
    padAt = now;
    const k = (...c: string[]) => c.some((x) => keys.has(x));
    // A and D move the hand where it is, and it stays when they are let go
    const kx = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
    const ky = (k('KeyS', 'ArrowDown') ? 1 : 0) - (k('KeyW', 'ArrowUp') ? 1 : 0);
    if (kx) hand.x = Math.max(-1, Math.min(1, hand.x + kx * 1.7 * dt));
    if (ky) hand.y = Math.max(-1, Math.min(1, hand.y + ky * 2.5 * dt));
    let mx = hand.x, my = hand.y;
    let skruv = k('Space', 'KeyJ') || hand.mouse.l, skar = k('KeyE', 'KeyK') || hand.mouse.r;
    let serve = k('Enter', 'KeyF'), sprint = k('ShiftLeft', 'ShiftRight');
    const gp = gamepad();
    if (gp) {
        const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
        if (Math.abs(ax) > 0.15) { mx = ax; hand.x = ax; }
        if (Math.abs(ay) > 0.3) my = ay;
        const bt = (i: number) => !!gp.buttons[i]?.pressed;
        skruv ||= bt(0) || bt(7); skar ||= bt(2) || bt(6); serve ||= bt(1) || bt(3); sprint ||= bt(4) || bt(5);
    }
    skruv ||= pingisTouch.skruv; skar ||= pingisTouch.skar; serve ||= pingisTouch.serve; sprint ||= pingisTouch.sprint;
    return {
        mx: Math.round(Math.max(-1, Math.min(1, mx)) * 100) / 100,
        my: Math.round(Math.max(-1, Math.min(1, my)) * 100) / 100,
        b: (skruv ? SKRUV : 0) | (skar ? SKAR : 0) | (serve ? SERVE : 0) | (sprint ? SPRINT_B : 0),
    };
}

function myGame(): GameInfo | null {
    return play.games.find((g) => isMatch(g.kind) && g.kind === 'pingis' && g.players.includes(play.myId) && (g.phase === 'playing' || g.phase === 'counting')) ?? null;
}

function banner(text: string, good: boolean, s: number) {
    pingis.banner = text; pingis.good = good; pingis.bannerUntil = performance.now() + s * 1000;
}

/** What happened: sounds go to `on` (Pingis.tsx), the HUD gets its words. */
export const pingisEvents = { on: (_k: number, _side: number, _who: number) => {} };

const WHY: Record<number, string> = {
    [W_MISS]: 'missade bollen', [W_NET]: 'slog i nätet', [W_LONG]: 'slog utanför bordet', [W_TWICE]: 'lät bollen studsa två gånger',
    [W_SERVE]: 'servade fel', [W_LATE]: 'hann inte fram',
};

function nameOf(f: PingisFrame, i: number): string {
    if (i === pingisSeats.mine) return 'Du';
    const id = pingisSeats.who[i];
    const g = play.games.find((q) => q.id === live?.game);
    if (id && g) return nameFor(id, g);
    return f.mode === RUND ? `Datorn ${i + 1}` : 'Datorn';
}

function happened(f: PingisFrame, k: number, side: number, who: number) {
    pingisEvents.on(k, side, who);
    const me = pingisSeats.mine;
    if (k === EV_POINT) {
        const lostMine = f.mode === RUND ? who === me : who >= 0 && who % 2 === me % 2;
        const why = WHY[f.why] ?? '';
        pingis.why = who >= 0 && why ? `${nameOf(f, who)} ${why}` : '';
        if (f.mode !== RUND || f.finalists.length === 2) banner(lostMine ? (f.mode === RUND ? 'Miss!' : 'Deras poäng') : 'Poäng!', !lostMine, 1.2);
    } else if (k === EV_LIFE && who === me) banner('Ett liv kvar!', false, 1.8);
    else if (k === EV_OUT) banner(who === me ? 'Du är ute' : `${nameOf(f, who)} är ute`, who !== me, 1.8);
    else if (k === EV_FINAL) banner(f.finalists.includes(me) ? 'Final! Du är med' : 'Final!', true, 2.2);
    else if (k === EV_LET) banner('Nätserve: om', true, 1.2);
    else if (k === EV_OVER) {
        const won = f.mode === RUND ? who === me : side === me % 2;
        banner(won ? 'Du vann!' : 'Slut', won, 3);
    }
}

function begin(g: GameInfo): Live | null {
    const board = BOARDS.find((b) => b.id === g.board && b.table);
    if (!board) return null;
    live = { game: g.id, board, mode: g.mode ?? 0, follow: null, sent: null, sentAt: -1e9, resting: false, told: -1, ended: false, left: false, last: null };
    pingis.on = true; pingis.name = board.name; pingis.mode = g.mode ?? 0; pingis.result = null; pingis.score = [0, 0];
    pingis.best = 0; pingis.rally = 0; pingis.stroke = '';
    pingis.banner = ''; pingis.why = '';
    pingisSeats.who = []; pingisSeats.here = []; pingisSeats.mine = -1;
    listen(true);
    const e = early;
    early = null;
    if (e && e.game === g.id) seated(live, e, performance.now());
    return live;
}

let early: MatchOutMsg | null = null;

pingisWire.onMsg = (m) => {
    const g = myGame();
    let l = live && !(live.ended && live.left) ? live : null;
    if (m.act === 'seats' && (!l || l.game !== m.game) && g?.id !== m.game) { early = m; return; }
    if (m.game !== (l?.game ?? g?.id)) return;
    if (!l && g) l = begin(g);
    if (!l) return;
    seated(l, m, performance.now());
};

/** Whether a match message is pingis's (net.ts gives every match message to both). */
export const isPingisKind = (k: string | undefined) => !!k && PINGIS_GAMES.some((d) => d.kind === k);

function seated(l: Live, m: MatchOutMsg, now: number) {
    if (m.act === 'seats') {
        const who = m.who ?? [], here = m.here ?? [];
        const mine = who.indexOf(play.myId);
        const def = PINGIS_GAMES.find((d) => d.kind === m.kind);
        if (!def || mine < 0) return;
        const anew = mine !== pingisSeats.mine || !pingisSeats.here[mine];
        pingisSeats.who = who; pingisSeats.here = here; pingisSeats.mine = mine;
        l.mode = PINGIS_GAMES.indexOf(def);
        pingis.mode = l.mode; pingis.seat = mine; pingis.side = mine % 2;
        pingis.two = here.some((h, i) => h && i !== mine && (l.mode === RUND || i % 2 !== mine % 2));
        pingis.mates = here.some((h, i) => h && i !== mine && l.mode !== RUND && i % 2 === mine % 2);
        if (!l.follow) l.follow = new Follower(def, pingisView(def.seats), m.opts ?? [l.mode]);
        else if (anew) l.follow.anew();
        if (anew) l.sent = null;
    } else if (m.act === 'frame') {
        const f = readFrame(m.d);
        if (!f || !l.follow) return;
        l.follow.take(f, now);
        const pic = readPingis(f.state);
        let newest = l.told;
        for (const t of f.told) {
            if (t.tick <= l.told) continue;
            newest = Math.max(newest, t.tick);
            if (pic) happened(pic, t.k, t.side, t.who);
        }
        l.told = newest;
    } else if (m.act === 'end') {
        finish(m.d.split(',').map(Number));
    }
}

function finish(score: number[], aborted = false) {
    const l = live;
    if (!l || l.ended) return;
    l.ended = true;
    endScreen.open(performance.now());
    const me = pingisSeats.mine;
    if (l.mode === RUND) {
        // by seat: lives left, the winner one more
        const best = Math.max(...score);
        const won = !aborted && score[me] === best && best > 0 && score.filter((s) => s === best).length === 1;
        const winner = score.indexOf(best);
        const f = l.last;
        pingis.result = { won, aborted, word: aborted ? 'Matchen avbröts' : won ? 'Du vann rundpingisen!' : `${f ? nameOf(f, winner) : 'Någon'} vann`, score: '' };
    } else {
        const mine = score[me % 2] ?? 0, theirs = score[1 - (me % 2)] ?? 0;
        const won = !aborted && mine > theirs;
        pingis.result = { won, aborted, word: aborted ? 'Matchen avbröts' : won ? (pingis.mates ? 'Ni vann!' : 'Du vann!') : pingis.two ? 'Motståndarna vann' : 'Datorn vann', score: `${mine} – ${theirs}` };
    }
}

/** Leave the end screen (and the table). */
export function closeResult() { pingis.result = null; }

function sendPad(l: Live, pad: Pad, now: number) {
    const s = l.sent, follow = l.follow;
    if (!follow || pingisSeats.mine < 0 || l.resting) return;
    const buttons = !s || s.b !== pad.b;
    const stick = !s || Math.abs(s.mx - pad.mx) > 0.001 || Math.abs(s.my - pad.my) > 0.001;
    if (!(buttons || (stick && now - l.sentAt >= STICK_EVERY) || now - l.sentAt >= STILL_EVERY)) return;
    const n = follow.press(pad, now);
    pingisWire.send({ type: 'match', act: 'pad', n, d: padText(pad) });
    l.sent = pad; l.sentAt = now;
}

function opening(l: Live): PingisFrame {
    return readPingis(new PingisPlay(l.mode, 1).pack())!;
}

/** One frame: start or stop following the match we play, send our pad, and say what to draw. */
export function pingisFrame(now: number): { frame: PingisFrame; board: Board; seat: number } | null {
    const g = myGame();
    if (g && (!live || live.game !== g.id || (live.ended && live.left))) begin(g);
    const l = live;
    if (!l) return null;
    if (!g && !l.ended) finish([...pingis.score], true);
    if (!g) l.left = true;
    const f = l.follow?.shown(l.ended ? -1 : pingisSeats.mine, now) ?? null;
    if (l.ended) {
        if (pingis.result) {
            if (endScreen.goes(now, moving(keys))) pingis.result = null;
        }
        if (!pingis.result) { live = null; pingis.on = false; listen(false); return null; }
        return { frame: f ?? l.last ?? opening(l), board: l.board, seat: pingisSeats.mine };
    }
    sendPad(l, readPad(now), now);
    const shown = f ?? opening(l);
    l.last = shown;
    show(shown);
    return { frame: shown, board: l.board, seat: pingisSeats.mine };
}

function show(f: PingisFrame) {
    const me = pingisSeats.mine, q = f.p[me];
    if (f.mode !== RUND || f.finalists.length === 2) {
        if (pingis.score[0] !== f.score[0] || pingis.score[1] !== f.score[1]) pingis.score = [f.score[0], f.score[1]];
    }
    const final = f.finalists.length === 2;
    if (pingis.final !== final) pingis.final = final;
    if (q) {
        const doing = q.st === S_OUT ? 'out' : q.st === S_RUN ? 'run' : q.st === S_QUEUE ? 'queue' : f.held && f.server === me ? 'serve' : 'play';
        if (pingis.doing !== doing) pingis.doing = doing;
        if (pingis.lives !== q.lives) pingis.lives = q.lives;
        if (f.mode === RUND) {
            // our place: how many at our end are before us
            let place = 1;
            for (let i = 0; i < f.p.length; i++) {
                const o = f.p[i]!;
                if (i !== me && o.end === q.end && (o.st === S_QUEUE || o.st === 0) && (o.st === 0 || o.q < q.q)) place++;
            }
            if (q.st === 0) place = 0;
            if (pingis.place !== place) pingis.place = place;
            const alive = f.p.filter((o) => o.st !== S_OUT).length;
            if (pingis.alive !== alive) pingis.alive = alive;
        }
    }
    if (f.phase === P_SERVE && pingis.why && pingis.why !== 'Bordsvyn kunde inte laddas') pingis.why = '';
    if (pingis.rally !== f.rally) pingis.rally = f.rally;
    if (f.rally > pingis.best) pingis.best = f.rally;
    const shot = f.shot === EV_SKAR ? 'Skär' : f.shot === EV_SKRUV ? 'Skruv' : f.shot === EV_SMASH ? 'Smash' : 'Block';
    const turn = f.mode === DUBBEL && f.turn >= 0 ? ' · ' + (f.turn === me ? 'Din boll' : nameOf(f, f.turn) + ' tar den') : '';
    const stroke = f.phase === P_RALLY ? (f.rally ? shot : 'Serve') + turn : '';
    if (pingis.stroke !== stroke) pingis.stroke = stroke;
    if (pingis.banner && performance.now() > pingis.bannerUntil) pingis.banner = '';
}

/** For the browser check (probe.ts). */
export function pingisProbe() {
    const l = live;
    return { on: pingis.on, game: l?.game ?? -1, seat: pingisSeats.mine, who: [...pingisSeats.who], tick: l?.follow?.newest?.tick ?? -1, doing: pingis.doing, ended: l?.ended ?? false, result: !!pingis.result, score: [...pingis.score] };
}

/** Whether a pingis match holds the player (no walking, the table's camera). */
export const atPingis = () => pingis.on;

// what each kind of event is, for the sound (Pingis.tsx)
export const PINGIS_EV = { EV_HIT, EV_SKRUV, EV_SKAR, EV_SMASH, EV_TABLE, EV_EDGE, EV_NET, EV_FLOOR, EV_POINT, EV_SERVE, EV_OVER };

if (import.meta.env.DEV) (window as unknown as { __pingis: unknown }).__pingis = { live: () => live, pingis, seats: pingisSeats, pad: readPad, keys, hand, drawn: null, send: (m: ClientMessage) => pingisWire.send(m) };
