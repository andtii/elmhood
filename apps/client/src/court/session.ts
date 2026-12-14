// A team match on a court being played here (AGENTS.md section 45): which board, which side we
// are, the match itself (on the host's page) or the frames of it (on the other's), our pad from the
// keys, the gamepad and the touch buttons, and what goes over the wire (court.ts). The layer
// (Court.tsx) steps it each frame and draws it; the HUD (CourtHud.tsx) shows it; the player
// (Player.tsx) stands still and hands the camera over while it is on.
import { signal } from 'sigx';
import { isCourt, type Board, type ClientMessage, type CourtOutMsg, type GameInfo } from '@elmhood/protocol';
import { BOARDS } from '../games/boards.ts';
import { play } from '../games/state.ts';
import { touch } from '../touch/input.ts';
import { NO_PAD, newMatch, step, type Match, type Pad, type TeamEvent, type TeamRules } from './team.ts';
import { isTeamSport, rulesFor } from './sports.ts';
import { blend, decodeFrame, decodePad, encodeFrame, encodePad, type Frame } from './frame.ts';
import { seatFor, takesKey } from './sides.ts';

/** How often pads and frames go at most (ms). */
const EVERY = 50;
/** Alone, the host still tells the server this often (ms) that it plays (COURT_IDLE_MS ends it). */
const ALIVE = 2000;
/** The other page draws the match this far behind the frames (ms), so it always has two. */
const BEHIND = 110;
/** The match's step (s). */
const DT = 1 / 60;

/** What the HUD shows. */
export const court = signal({
    on: false,
    kind: '' as string,
    name: '',
    seat: 0,
    two: false,
    phase: 'face' as Frame['phase'],
    clock: 0,
    ot: false,
    score: [0, 0] as [number, number],
    /** the big words across the screen ('MÅL!'), and until when (performance.now) */
    banner: '', bannerUntil: 0, bannerTeam: -1,
    /** the end: the score and whether we won (null while playing) */
    result: null as null | { score: [number, number]; seat: number; two: boolean; aborted: boolean },
    /** whether our steered player has the ball (the buttons say Skjut/Passa, else Byt/Tackla) */
    hasBall: false,
    charge: -1,
});

/** Where court messages go (net.ts sets `send`) and arrive (`onMsg`). */
export const courtWire = { send: (_m: ClientMessage) => {}, onMsg: (_m: CourtOutMsg) => {} };

/** The touch buttons (CourtHud.tsx) write these. */
export const courtTouch = { a: false, b: false, sprint: false };

type Live = {
    game: number; board: Board; rules: TeamRules; host: boolean; seat: number;
    match: Match | null;
    /** frames from the host, newest last, with when they came */
    frames: { at: number; f: Frame }[];
    remotePad: Pad;
    padSent: string; padAt: number; frameAt: number;
    /** what happened since the last frame went */
    pending: TeamEvent[];
    acc: number;
    ended: boolean;
    savedAt: number;
};

let live: Live | null = null;
const keys = new Set<string>();
let listening = false;

/** In the capture phase, before the town's keys: the match's own keys stop here while it is played
 *  (E would open the emote wheel, K the wardrobe, J another lobby). A key let go always goes on, so
 *  nothing in town stays held. */
function onKey(e: KeyboardEvent) {
    if (e.type === 'keyup') { keys.delete(e.code); return; }
    if (!takesKey(e.code, e.target as HTMLElement | null, !!live && !live.ended)) return;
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

/** Our pad now: the keys, the gamepad and the touch controls together. Screen right is the
 *  court's +x; up (W, the stick forward) is away from the camera, the court's -y. */
export function readPad(): Pad {
    const k = (...c: string[]) => c.some((x) => keys.has(x));
    let mx = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
    let my = (k('KeyS', 'ArrowDown') ? 1 : 0) - (k('KeyW', 'ArrowUp') ? 1 : 0);
    let a = k('Space', 'KeyJ'), b = k('KeyE', 'KeyK'), sprint = k('ShiftLeft', 'ShiftRight');
    const gp = typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()].find((g) => g) : null;
    if (gp) {
        const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
        if (Math.hypot(ax, ay) > 0.2) { mx = ax; my = ay; }
        const bt = (i: number) => !!gp.buttons[i]?.pressed;
        a ||= bt(0) || bt(7); b ||= bt(2) || bt(1); sprint ||= bt(4) || bt(5) || bt(6);
    }
    if (Math.hypot(touch.moveX, touch.moveY) > 0.1) { mx = touch.moveX; my = -touch.moveY; }
    a ||= courtTouch.a; b ||= courtTouch.b; sprint ||= courtTouch.sprint || touch.run;
    return { mx, my, a, b, sprint };
}

function myCourtGame(): GameInfo | null {
    return play.games.find((g) => isCourt(g.kind) && isTeamSport(g.kind) && g.players.includes(play.myId) && (g.phase === 'playing' || g.phase === 'counting')) ?? null;
}

function banner(text: string, team: number, s: number) {
    court.banner = text; court.bannerTeam = team; court.bannerUntil = performance.now() + s * 1000;
}

/** A match from a frame: the new host goes on from where the old one left it. */
function matchFrom(rules: TeamRules, f: Frame, humans: [boolean, boolean]): Match {
    const m = newMatch(rules, humans, (Date.now() & 0xffff) || 1);
    m.phase = f.phase === 'over' ? 'over' : f.phase; m.wait = f.wait; m.clock = f.clock; m.ot = f.ot; m.score = [...f.score];
    f.p.forEach((q, i) => { const p = m.p[i]; if (p) Object.assign(p, { x: q.x, y: q.y, face: q.face }); });
    Object.assign(m.ball, { x: f.ball.x, y: f.ball.y, h: f.ball.h, owner: f.ball.owner, keep: f.ball.keep });
    m.k[0].y = f.keepers[0]; m.k[1].y = f.keepers[1];
    for (let s = 0; s < 2; s++) if (humans[s] && f.ctl[s] >= 0) m.ctl[s] = f.ctl[s]!;
    return m;
}

/** The match kept in this tab while we run it, so a reload goes on with it (not a new 0-0). */
const KEEP = 'elmhood:court';
type Kept = { game: number; at: number; f: string; seat?: number };
/** With the frame goes the side we play: after the host has left we are first in `players` but
 *  still play side 1, so a reload can't take the seat from there. */
function keep(game: number, seat: number, m: Match) {
    try { sessionStorage.setItem(KEEP, JSON.stringify({ game, at: Date.now(), seat, f: encodeFrame(m, []) } satisfies Kept)); } catch { /* storage refused: a reload starts anew */ }
}
function kept(): Kept | null {
    try {
        const k = JSON.parse(sessionStorage.getItem(KEEP) ?? 'null') as Kept | null;
        return k && Date.now() - k.at <= 180000 ? k : null;
    } catch { return null; }
}
function restore(l: Live, two: boolean): Match | null {
    try {
        const k = kept();
        if (!k || k.game !== l.game) return null;
        const f = decodeFrame(k.f);
        if (!f) return null;
        const humans: [boolean, boolean] = [false, false];
        humans[l.seat] = true; humans[1 - l.seat] = two;
        return matchFrom(l.rules, f, humans);
    } catch { return null; }
}

/** What happened: sounds go to `onEvents` (Court.tsx), the HUD gets its banner. */
export const courtEvents = { on: (_e: TeamEvent[], _seat: number) => {} };
function happened(events: TeamEvent[], seat: number) {
    for (const e of events) {
        if (e.k === 'goal') banner('MÅL!', e.team ?? -1, 2.4);
        else if (e.k === 'ot') banner('Sudden death!', -1, 2.2);
        else if (e.k === 'save' && Math.random() < 0.3) banner('Räddning!', e.team ?? -1, 1);
    }
    if (events.length) courtEvents.on(events, seat);
}

courtWire.onMsg = (m) => {
    const l = live;
    if (!l || m.game !== l.game) return;
    if (m.action === 'pad' && l.host) { const p = decodePad(m.data); if (p) l.remotePad = p; }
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
    court.result = { score, seat: l.seat, two: court.two, aborted };
    court.score = score;
}

/** Leave the end screen (and the court). */
export function closeResult() { court.result = null; }

/**
 * One frame: start or stop following the game we play, step the match (host) or take the frames
 * (the other page). Returns what to draw, or null when there is nothing.
 */
export function courtFrame(dt: number, now: number): { frame: Frame; rules: TeamRules; board: Board } | null {
    const g = myCourtGame();
    if (g && (!live || live.game !== g.id)) {
        const board = BOARDS.find((b) => b.id === g.board && b.court);
        if (board) {
            const seat = seatFor(g.id, g.players, play.myId, kept());
            const rules = rulesFor(board);
            live = { game: g.id, board, rules, host: g.players[0] === play.myId, seat, match: null, frames: [], remotePad: { ...NO_PAD }, padSent: '', padAt: -1e9, frameAt: -1e9, pending: [], acc: 0, ended: false, savedAt: 0 };
            court.on = true; court.kind = g.kind; court.name = board.name; court.seat = seat; court.two = g.players.length > 1;
            court.result = null; court.score = [0, 0]; court.banner = '';
            listen(true);
        }
    }
    const l = live;
    if (!l) return null;
    if (!g && !l.ended) {
        // the game is gone (ended on the server, or we left): keep the last picture under the end screen
        if (l.match && l.host) finish([...l.match.score], l.match.phase !== 'over');
        else finish([...court.score], true);
    }
    if (l.ended) {
        if (!court.result) { live = null; court.on = false; listen(false); return null; }
        const f = l.match ? decodeFrame(encodeFrame(l.match, []))! : l.frames.at(-1)?.f;
        return f ? { frame: f, rules: l.rules, board: l.board } : null;
    }
    const players = g!.players;
    const two = players.length > 1;
    court.two = two;
    // the host left: the next player goes on from the last frame
    const hostNow = players[0] === play.myId;
    if (hostNow && !l.host) {
        l.host = true;
        const last = l.frames.at(-1)?.f;
        const humans: [boolean, boolean] = [false, false];
        humans[l.seat] = true; humans[1 - l.seat] = two;
        l.match = last ? matchFrom(l.rules, last, humans) : null;
    }
    if (g!.phase === 'counting') {
        if (!l.match && l.host) l.match = newMatch(l.rules, [true, two], (g!.id * 7919) | 1);
        const f = l.match ? decodeFrame(encodeFrame(l.match, []))! : l.frames.at(-1)?.f ?? decodeFrame(encodeFrame(newMatch(l.rules, [true, true]), []))!;
        court.phase = 'face'; court.clock = l.rules.seconds;
        return { frame: f, rules: l.rules, board: l.board };
    }
    const pad = readPad();
    if (l.host) {
        const m = l.match ?? (l.match = restore(l, two) ?? newMatch(l.rules, l.seat === 0 ? [true, two] : [two, true], (g!.id * 7919) | 1));
        if (now - l.savedAt > 1000) { l.savedAt = now; keep(l.game, l.seat, m); }
        const other = 1 - l.seat;
        m.humans[l.seat] = true; m.humans[other] = two;
        if (m.ctl[l.seat] < 0) m.ctl[l.seat] = l.seat * l.rules.team;
        if (!two && m.ctl[other] >= 0) m.ctl[other] = -1;
        if (two && m.ctl[other] < 0) m.ctl[other] = other * l.rules.team;
        l.acc = Math.min(l.acc + dt, 0.25);
        while (l.acc >= DT) {
            l.acc -= DT;
            const pads: (Pad | null)[] = [null, null];
            pads[l.seat] = pad;
            if (two) pads[1 - l.seat] = l.remotePad;
            step(m, pads, DT);
            if (m.events.length) { l.pending.push(...m.events); happened(m.events.slice(), l.seat); }
            if (m.phase === 'over') break;
        }
        if (two && now - l.frameAt >= EVERY) {
            l.frameAt = now;
            courtWire.send({ type: 'court', action: 'frame', data: encodeFrame(m, l.pending) });
            l.pending = [];
        } else if (!two && now - l.frameAt >= ALIVE) {
            // alone: an empty frame now and then, so the server knows the match is still played
            l.frameAt = now; l.pending = [];
            courtWire.send({ type: 'court', action: 'frame', data: '' });
        }
        if (m.phase === 'over') {
            courtWire.send({ type: 'court', action: 'end', a: m.score[0], b: m.score[1] });
            finish([...m.score]);
        }
        const f = decodeFrame(encodeFrame(m, []))!;
        show(f, l.seat, m.p[m.ctl[l.seat]]?.charge ?? -1);
        return { frame: f, rules: l.rules, board: l.board };
    }
    // the other page: send our pad when it changes, draw the frames a little behind
    const ps = encodePad(pad);
    if ((ps !== l.padSent || now - l.padAt > 500) && now - l.padAt >= EVERY) {
        courtWire.send({ type: 'court', action: 'pad', data: ps });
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
    show(f, l.seat, f.p[f.ctl[l.seat]]?.charge ?? -1);
    return { frame: f, rules: l.rules, board: l.board };
}

function show(f: Frame, seat: number, charge: number) {
    if (court.phase !== f.phase) court.phase = f.phase;
    const c = Math.ceil(f.clock);
    if (Math.ceil(court.clock) !== c) court.clock = f.clock;
    if (court.ot !== f.ot) court.ot = f.ot;
    if (court.score[0] !== f.score[0] || court.score[1] !== f.score[1]) court.score = [f.score[0], f.score[1]];
    const has = f.ball.owner >= 0 && f.ball.owner === f.ctl[seat];
    if (court.hasBall !== has) court.hasBall = has;
    const ch = charge < 0 ? -1 : Math.round(charge * 20) / 20;
    if (court.charge !== ch) court.charge = ch;
    if (court.banner && performance.now() > court.bannerUntil) court.banner = '';
}

/** Whether a court match holds the player (no walking, the court's camera). */
export const onCourt = () => court.on;

// dev builds: the match and the pad, for checks
if (import.meta.env.DEV) (window as unknown as { __court: unknown }).__court = { live: () => live, court, pad: readPad, keys, drawn: null, send: (m: ClientMessage) => courtWire.send(m) };
