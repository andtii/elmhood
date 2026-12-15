// A badminton game being played here (AGENTS.md section 46): which board, which side we are, the
// game itself (on the host's page) or its frames (on the other's), our pad, and what goes over the
// wire. It rides on the court relay (court.ts, server/src/court.velt): pads to the host, frames
// from it, `end` with the score. The hall (Hall.tsx) steps and draws it, BadHud.tsx shows it.
import { signal } from 'sigx';
import { COURT_PAD_MS, type Board, type ClientMessage, type CourtOutMsg, type GameInfo } from '@elmhood/protocol';
import { BOARDS } from '../games/boards.ts';
import { play } from '../games/state.ts';
import { touch } from '../touch/input.ts';
import { NO_PAD, newGame, step, type BadEvent, type Game, type Pad } from './sim.ts';
import { blend, decodeFrame, decodePad, encodeFrame, encodePad, frameOf, type Frame } from './frame.ts';
import { EndScreen, MOVE_KEYS, seatFor, takesKey } from '../court/sides.ts';
import { gamepad, moving } from '../court/moving.ts';

const EVERY = 50, ALIVE = 2000, BEHIND = 110, DT = 1 / 60;

/** What the HUD shows. */
export const bad = signal({
    on: false,
    name: '',
    seat: 0,
    two: false,
    phase: 'serve' as Frame['phase'],
    score: [0, 0] as [number, number],
    server: 0,
    banner: '', bannerUntil: 0,
    result: null as null | { score: [number, number]; seat: number; two: boolean; aborted: boolean },
});

/** Where its messages go (net.ts sets `send`) and arrive (`onMsg`). */
export const badWire = { send: (_m: ClientMessage) => {}, onMsg: (_m: CourtOutMsg) => {} };
/** The touch buttons (BadHud.tsx) write these. */
export const badTouch = { a: false, b: false };

type Live = {
    game: number; board: Board; host: boolean; seat: number;
    g: Game | null;
    frames: { at: number; f: Frame }[];
    /** the other player's pad and when it came: without one lately they are away, and the computer plays for them */
    remotePad: Pad; remoteAt: number; padSent: string; padAt: number; frameAt: number;
    pending: BadEvent[]; acc: number; ended: boolean; savedAt: number;
};
let live: Live | null = null;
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
const onBlur = () => keys.clear();
function listen(on: boolean) {
    if (on === listening) return;
    listening = on;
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
export function readPad(): Pad {
    const k = (...c: string[]) => c.some((x) => keys.has(x));
    let mx = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
    let my = (k('KeyS', 'ArrowDown') ? 1 : 0) - (k('KeyW', 'ArrowUp') ? 1 : 0);
    let a = k('Space', 'KeyJ'), b = k('KeyE', 'KeyK');
    const gp = gamepad();
    if (gp) {
        const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
        if (Math.hypot(ax, ay) > 0.2) { mx = ax; my = ay; }
        const bt = (i: number) => !!gp.buttons[i]?.pressed;
        a ||= bt(0) || bt(7); b ||= bt(2) || bt(1) || bt(6);
    }
    if (Math.hypot(touch.moveX, touch.moveY) > 0.1) { mx = touch.moveX; my = -touch.moveY; }
    a ||= badTouch.a; b ||= badTouch.b;
    if (badView.upright) {
        // seen from behind our own end: up the screen is towards the net, right is the court's +y for side 0
        const d = (live?.seat ?? 0) === 0 ? 1 : -1;
        return { mx: -my * d, my: mx * d, a, b };
    }
    return { mx, my, a, b };
}

function myGame(): GameInfo | null {
    return play.games.find((g) => g.kind === 'badminton' && g.players.includes(play.myId) && (g.phase === 'playing' || g.phase === 'counting')) ?? null;
}
function banner(text: string, s: number) { bad.banner = text; bad.bannerUntil = performance.now() + s * 1000; }

/** A game from a frame: a new host goes on from where the old one left it. */
function gameFrom(f: Frame, humans: [boolean, boolean]): Game {
    const g = newGame(humans, (Date.now() & 0xffff) || 1);
    g.phase = f.phase; g.wait = f.wait; g.score = [...f.score]; g.server = f.server;
    Object.assign(g.s, { x: f.s.x, y: f.s.y, h: f.s.h, last: f.s.last, live: false });
    f.p.forEach((q, i) => Object.assign(g.p[i]!, { x: q.x, y: q.y, face: q.face }));
    // a shuttle in the air can't be flown on without its speed: the point is played again
    if (g.phase === 'rally') { g.phase = 'point'; g.wait = 1; }
    return g;
}

const KEEP = 'elmhood:badminton';
type Kept = { game: number; at: number; f: string; seat?: number };
/** With the frame goes the side we play: after the host has left we are first in `players` but
 *  still play side 1, so a reload can't take the seat from there. */
function keep(game: number, seat: number, g: Game) { try { sessionStorage.setItem(KEEP, JSON.stringify({ game, at: Date.now(), seat, f: encodeFrame(g, []) } satisfies Kept)); } catch { /* refused */ } }
function kept(): Kept | null {
    try {
        const k = JSON.parse(sessionStorage.getItem(KEEP) ?? 'null') as Kept | null;
        return k && Date.now() - k.at <= 180000 ? k : null;
    } catch { return null; }
}
function restore(l: Live, two: boolean): Game | null {
    try {
        const k = kept();
        if (!k || k.game !== l.game) return null;
        const f = decodeFrame(k.f);
        if (!f) return null;
        const humans: [boolean, boolean] = [false, false];
        humans[l.seat] = true; humans[1 - l.seat] = two;
        return gameFrom(f, humans);
    } catch { return null; }
}

/** What happened: sounds go to `on` (Hall.tsx), the HUD gets its words. */
export const badEvents = { on: (_e: BadEvent[], _seat: number) => {} };
function happened(events: BadEvent[], seat: number) {
    for (const e of events) {
        if (e.k === 'point') banner(e.side === seat ? (e.why === 'out' ? 'Bollen gick ut – poäng till dig!' : 'Poäng till dig! 🎉') : e.why === 'out' ? 'Oj, den gick ut' : bad.two ? 'Poäng till motståndaren' : 'Poäng till datorn', 1.6);
        else if (e.k === 'hit' && e.shot === 'smash' && e.side === seat) banner('SMASH! 💥', 0.9);
    }
    if (events.length) badEvents.on(events, seat);
}

/** Who runs the match now (`host`; the place in `players` is the side one plays). The one who takes over goes on from the last frame
 *  it had; the one who was away when it did gets frames from then on. */
function hostNow(l: Live, gi: GameInfo) {
    const host = gi.host === play.myId, two = gi.players.length > 1;
    if (host === l.host) return;
    l.host = host;
    if (host) {
        const last = l.frames.at(-1)?.f;
        const humans: [boolean, boolean] = [false, false];
        humans[l.seat] = true; humans[1 - l.seat] = two;
        l.g = last ? gameFrom(last, humans) : null;
        l.remotePad = { ...NO_PAD }; l.remoteAt = -1e9; l.acc = 0; l.pending = [];
    } else {
        l.frames = l.g ? [{ at: performance.now(), f: frameOf(l.g) }] : [];
        l.g = null; l.padSent = '';
    }
}

badWire.onMsg = (m) => {
    const l = live;
    if (!l || m.game !== l.game) return;
    // a hidden page draws no frames, but hears: the match may have gone over to the other page
    const gi = myGame();
    if (gi) hostNow(l, gi);
    if (m.action === 'pad' && l.host) { const p = decodePad(m.data); if (p) { l.remotePad = p; l.remoteAt = performance.now(); } }
    else if (m.action === 'frame' && !l.host) {
        const f = decodeFrame(m.data);
        if (!f) return;
        l.frames.push({ at: performance.now(), f });
        if (l.frames.length > 8) l.frames.shift();
        happened(f.events, l.seat);
    } else if (m.action === 'end' && !l.host) {
        const [a, b] = m.data.split(',').map(Number);
        finish([a ?? 0, b ?? 0]);
    }
};

function finish(score: [number, number], aborted = false) {
    const l = live;
    if (!l || l.ended) return;
    l.ended = true;
    endScreen.open(performance.now());
    bad.result = { score, seat: l.seat, two: bad.two, aborted };
    bad.score = score;
}
export function closeBadResult() { bad.result = null; }

export type BadView = { frame: Frame; board: Board; seat: number };

/** One frame: follow the game we play, step it (host) or take its frames. Null: nothing to draw. */
export function badFrame(dt: number, now: number): BadView | null {
    const gi = myGame();
    if (gi && (!live || live.game !== gi.id)) {
        const board = BOARDS.find((b) => b.id === gi.board && b.court);
        if (board) {
            const seat = seatFor(gi.id, gi.players, play.myId, kept());
            live = { game: gi.id, board, host: gi.host === play.myId, seat, g: null, frames: [], remotePad: { ...NO_PAD }, remoteAt: now, padSent: '', padAt: -1e9, frameAt: -1e9, pending: [], acc: 0, ended: false, savedAt: 0 };
            bad.on = true; bad.name = board.name; bad.seat = seat; bad.two = gi.players.length > 1;
            bad.result = null; bad.score = [0, 0]; bad.banner = '';
            listen(true);
        }
    }
    const l = live;
    if (!l) return null;
    if (!gi && !l.ended) {
        if (l.g && l.host) finish([...l.g.score], l.g.phase !== 'over');
        else finish([...bad.score], true);
    }
    if (l.ended) {
        if (bad.result) {
            if (endScreen.goes(performance.now(), moving(keys))) bad.result = null;
        }
        if (!bad.result) { live = null; bad.on = false; listen(false); return null; }
        const f = l.g ? frameOf(l.g) : l.frames.at(-1)?.f;
        return f ? { frame: f, board: l.board, seat: l.seat } : null;
    }
    const two = gi!.players.length > 1;
    bad.two = two;
    hostNow(l, gi!);
    if (gi!.phase === 'counting') {
        if (!l.g && l.host) l.g = newGame([true, two], (gi!.id * 7919) | 1);
        const f = l.g ? frameOf(l.g) : l.frames.at(-1)?.f ?? frameOf(newGame([true, true]));
        return { frame: f, board: l.board, seat: l.seat };
    }
    const pad = readPad();
    if (l.host) {
        const g = l.g ?? (l.g = restore(l, two) ?? newGame(l.seat === 0 ? [true, two] : [two, true], (gi!.id * 7919) | 1));
        if (now - l.savedAt > 1000) { l.savedAt = now; keep(l.game, l.seat, g); }
        const here = two && performance.now() - l.remoteAt < COURT_PAD_MS;
        g.humans[l.seat] = true; g.humans[1 - l.seat] = here;
        l.acc = Math.min(l.acc + dt, 0.25);
        while (l.acc >= DT) {
            l.acc -= DT;
            const pads: (Pad | null)[] = [null, null];
            pads[l.seat] = pad;
            if (here) pads[1 - l.seat] = l.remotePad;
            step(g, pads, DT);
            if (g.events.length) { l.pending.push(...g.events); happened(g.events.slice(), l.seat); }
            if (g.phase === 'over') break;
        }
        if (two && now - l.frameAt >= EVERY) {
            l.frameAt = now;
            badWire.send({ type: 'court', action: 'frame', data: encodeFrame(g, l.pending) });
            l.pending = [];
        } else if (!two && now - l.frameAt >= ALIVE) {
            l.frameAt = now; l.pending = [];
            badWire.send({ type: 'court', action: 'frame', data: '' });
        }
        if (g.phase === 'over') {
            badWire.send({ type: 'court', action: 'end', a: g.score[0], b: g.score[1] });
            finish([...g.score]);
        }
        const f = frameOf(g);
        show(f);
        return { frame: f, board: l.board, seat: l.seat };
    }
    const ps = encodePad(pad);
    if ((ps !== l.padSent || now - l.padAt > 500) && now - l.padAt >= EVERY) {
        badWire.send({ type: 'court', action: 'pad', data: ps });
        l.padSent = ps; l.padAt = now;
    }
    const fr = l.frames;
    if (!fr.length) return null;
    const t = now - BEHIND;
    let i = fr.length - 1;
    while (i > 0 && fr[i - 1]!.at > t) i--;
    const b = fr[i]!, a = fr[Math.max(0, i - 1)]!;
    const k = b.at === a.at ? 1 : Math.max(0, Math.min(1, (t - a.at) / (b.at - a.at)));
    const f = blend(a.f, b.f, k);
    show(f);
    return { frame: f, board: l.board, seat: l.seat };
}

function show(f: Frame) {
    if (bad.phase !== f.phase) bad.phase = f.phase;
    if (bad.score[0] !== f.score[0] || bad.score[1] !== f.score[1]) bad.score = [f.score[0], f.score[1]];
    if (bad.server !== f.server) bad.server = f.server;
    if (bad.banner && performance.now() > bad.bannerUntil) bad.banner = '';
}

// dev builds: the game and the pad, for checks
if (import.meta.env.DEV) (window as unknown as { __bad: unknown }).__bad = { live: () => live, bad, pad: readPad, keys };
