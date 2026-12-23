import { signal } from 'sigx';
import { type Board, type ClientMessage, type MatchOutMsg, type GameInfo } from '@elmhood/protocol';
import { BADMINTON, holds } from '../input/games.ts';
import { BOARDS } from '../games/boards.ts';
import { play } from '../games/state.ts';
import { touch } from '../touch/input.ts';
import { Follower, readFrame, type Pad } from '@elmhood/gamekit';
import { badminton as B } from '@elmhood/sports';
import { view } from './frame.ts';
import { sendPad } from '../games/sendPad.ts';
import { EndScreen, MOVE_KEYS, takesKey } from '../court/sides.ts';
import { moving } from '../court/moving.ts';
import { gamepad } from '../input/pad.ts';

/** What the HUD shows. */
export const bad = signal({
    on: false,
    name: '',
    seat: 0,
    two: false,
    phase: B.SERVING, rally: 0, best: 0, stroke: '', error: '',
    score: [0, 0] as [number, number],
    server: 0,
    banner: '', bannerUntil: 0,
    result: null as null | { score: [number, number]; seat: number; two: boolean; aborted: boolean },
});

/** Where its messages go (net.ts sets `send`) and arrive (`onMsg`). */
export const badWire = { send: (_m: ClientMessage) => {}, onMsg: (_m: MatchOutMsg) => {} };
/** The touch buttons (BadHud.tsx) write these. */
export const badTouch = { a: false, b: false };

type Live = {
    game: number; board: Board; seat: number; here: boolean; ended: boolean; resting: boolean;
    sent: Pad | null; sentAt: number; told: number; follow: Follower<B.Badminton>; last: B.Badminton;
};
let live: Live | null = null;
export const badSeats = { who: [] as number[] };
export const badEvents = { on: (_k: number, _side: number) => {} };
const keys = new Set<string>();
let listening = false;
const endScreen = new EndScreen();
/** The keys the game uses (`readPad`): while it is played they are its alone. */
export const BAD_KEYS: ReadonlySet<string> = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyJ', 'KeyE', 'KeyK']);
/** In the capture phase, before the town's keys: the game's own keys stop here while it is played
 *  (E would open the emote wheel, K the wardrobe, J another lobby), not under the result. A key let
 *  go always goes on, so nothing in town stays held. */
function onKey(e: KeyboardEvent) {
    if (e.type === 'keyup') { keys.delete(e.code); return; }
    if (live?.ended) {
        // the end screen: Esc closes it, and a step (heard, but left to the town too) does
        if (e.code === 'Escape') { endScreen.escape(); e.stopPropagation(); }
        else if (takesKey(e.code, e.target as HTMLElement | null, true, MOVE_KEYS)) keys.add(e.code);
        return;
    }
    if (!takesKey(e.code, e.target as HTMLElement | null, !!live && !live.ended, BAD_KEYS)) return;
    e.stopPropagation();
    keys.add(e.code);
}
let mouseX = 0, mouseY = 0, buttons = 0;
const onBlur = () => { keys.clear(); mouseX = mouseY = buttons = 0; badTouch.a = badTouch.b = false; };
function mouse(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return;
    if (e.type === 'pointerdown' && (e.target as HTMLElement)?.tagName !== 'CANVAS') return;
    if (e.type !== 'pointermove') buttons = e.buttons;
    if (!buttons) { mouseX = mouseY = 0; return; }
    mouseX = Math.max(-1, Math.min(1, mouseX + e.movementX / 54));
    mouseY = Math.max(-1, Math.min(1, mouseY + e.movementY / 54));
}
function menu(e: Event) { if ((e.target as HTMLElement)?.tagName === 'CANVAS') e.preventDefault(); }
function visibility() {
    if (!live || live.ended) return;
    live.resting = document.hidden;
    badWire.send({ type: 'match', act: live.resting ? 'rest' : 'back' });
}
function listen(on: boolean) {
    if (on === listening) return;
    listening = on;
    const event = on ? 'addEventListener' : 'removeEventListener';
    for (const kind of ['pointermove', 'pointerdown', 'pointerup', 'pointercancel']) window[event](kind, mouse as EventListener, true);
    window[event]('contextmenu', menu);
    document[event]('visibilitychange', visibility);
    onBlur();
    if (on) {
        addEventListener('keydown', onKey, true); addEventListener('keyup', onKey, true); addEventListener('blur', onBlur);
    } else {
        removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKey, true); removeEventListener('blur', onBlur);
        keys.clear();
    }
}

/** The held keys, for the tests. */
export const __keysForTest = keys;

/** How the hall's camera looks (Hall.tsx sets it): from behind our end on an upright screen. */
export const badView = { upright: false };

/** Our pad: screen right is the court's +x, up (W) is away from the camera (-y); turned on an upright screen. */
function k(...codes: string[]) { return codes.some(code => keys.has(code)); }
export function readPad(): Pad {
    let mx = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
    let my = (k('KeyS', 'ArrowDown') ? 1 : 0) - (k('KeyW', 'ArrowUp') ? 1 : 0);
    let a = k('Space', 'KeyJ'), b = k('KeyE', 'KeyK');
    if (buttons) { mx = mouseX; my = mouseY; a ||= !!(buttons & 1); b ||= !!(buttons & 2); }
    const gp = gamepad();
    if (gp) {
        const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
        if (Math.hypot(ax, ay) > 0.2) { mx = ax; my = ay; }
        a ||= holds(gp, BADMINTON.a); b ||= holds(gp, BADMINTON.b);
    }
    if (Math.hypot(touch.moveX, touch.moveY) > 0.1) { mx = touch.moveX; my = -touch.moveY; }
    a ||= badTouch.a; b ||= badTouch.b;
    if (badView.upright) {
        // seen from behind our own end: up the screen is towards the net, right is the court's +y for side 0
        const d = (live?.seat ?? 0) === 0 ? 1 : -1;
        return { mx: -my * d, my: mx * d, b: b ? 2 : a ? 1 : 0 };
    }
    return { mx, my, b: b ? 2 : a ? 1 : 0 };
}

function myGame(): GameInfo | null {
    return play.games.find((g) => g.kind === 'badminton' && g.players.includes(play.myId) && (g.phase === 'playing' || g.phase === 'counting')) ?? null;
}
function banner(text: string, s: number) { bad.banner = text; bad.bannerUntil = performance.now() + s * 1000; }

let early: MatchOutMsg | null = null;
const strokes = ['Serve', 'Clear', 'Stoppboll', 'Hoppsmash', 'Räddning'];

function finish(score: [number, number], aborted: boolean) {
    if (!live || live.ended) return;
    live.ended = true;
    endScreen.open(performance.now());
    bad.result = { score, seat: bad.seat, two: bad.two, aborted };
}
export function closeBadResult() { bad.result = null; }

badWire.onMsg = m => {
    const l = live;
    if (!l || l.game !== m.game) {
        if (m.kind === 'badminton' && m.act === 'seats') early = m;
        return;
    }
    if (m.act === 'seats') {
        const who = m.who ?? [];
        badSeats.who = who;
        const seat = who.indexOf(play.myId);
        if (seat < 0) return;
        // The server restarts pad numbering only for a seat whose occupant changed or came back.
        if (seat !== l.seat || !l.here) {
            l.follow.anew();
            l.sent = null;
        }
        l.here = !!m.here?.[seat];
        l.seat = bad.seat = seat;
        bad.two = !!m.here?.[1 - l.seat];
    } else if (m.act === 'end') {
        const n = m.d.split(',').map(Number);
        finish([n[0]!, n[1]!], false);
    } else {
        const f = readFrame(m.d);
        if (!f) return;
        l.follow.take(f, performance.now());
        for (const t of f.told) {
            if (t.tick <= l.told) continue;
            l.told = t.tick;
            badEvents.on(t.k, t.side);
            if (t.k >= B.POINT) banner(t.side === l.seat ? 'Din poäng!' : t.k === B.CLOSE ? 'Nästan!' : 'Deras poäng', .81);
        }
    }
};

export function badFrame(now: number) {
    const g = myGame();
    if (g && g.id !== live?.game) {
        const board = BOARDS.find(b => b.id === g.board);
        if (!board) return null;
        live = { game: g.id, board, seat: -1, here: false, follow: new Follower(B.BADMINTON, view, []), last: new B.Badminton(1),
            ended: false, resting: false, sent: null, sentAt: 0, told: -1 };
        bad.on = true; bad.name = board.name; bad.result = null; bad.banner = ''; bad.error = '';
        bad.two = false; bad.seat = 0; badSeats.who = [];
        listen(true);
        if (early?.game === g.id) badWire.onMsg(early);
        early = null;
    }
    const l = live;
    if (!l) return null;
    if (!g && !l.ended) finish([...bad.score], true);
    if (l.ended) {
        if (endScreen.goes(now, moving(keys))) closeBadResult();
        if (!bad.result) { live = null; bad.on = false; listen(false); return null; }
    } else {
        sendPad(badWire, l.seat, l, readPad(), now);
        const f = l.follow.shown(l.seat, now) ?? l.last;
        l.last = f;
        bad.phase = f.phase; bad.server = f.server; bad.rally = f.rally; bad.best = f.best;
        bad.stroke = f.phase === B.PLAYING ? strokes[f.p[f.last]!.shot]! : '';
        if (bad.score[0] !== f.scores[0] || bad.score[1] !== f.scores[1]) bad.score = [f.scores[0]!, f.scores[1]!];
        if (bad.banner && now > bad.bannerUntil) bad.banner = '';
    }
    return { frame: l.last, board: l.board, seat: bad.seat };
}

if (import.meta.env.DEV) Object.assign(window, { __bad: { live: () => live, bad, pad: readPad, keys } });
