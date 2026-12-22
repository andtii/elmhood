// A team match on a court that we play (AGENTS.md section 45, docs/design/game-engine.md): the
// game server runs it; this page sends what we hold (`match` `pad`, match.ts) and draws the frames
// it gets: the others a little behind, our own player ahead by our pads (packages/gamekit's
// Follower). The layer (Court.tsx) draws it; the HUD (CourtHud.tsx) shows it; the player
// (Player.tsx) stands still and hands the camera over while it is on.
import { signal } from 'sigx';
import { isMatch, type Board, type ClientMessage, type GameInfo, type MatchOutMsg } from '@elmhood/protocol';
import { Follower, padText, readFrame, type Pad } from '@elmhood/gamekit';
import { A, B, SPRINT, TEAM_GAMES, TeamPlay, sized, type TeamEvent, type TeamRules } from '@elmhood/sports';
import { BOARDS } from '../games/boards.ts';
import { play } from '../games/state.ts';
import { touch } from '../touch/input.ts';
import { isTeamSport, rulesFor, sportOf } from './sports.ts';
import { happening, readTeam, teamView, type Frame } from './frame.ts';
import { EndScreen, MOVE_KEYS, sideOf, takesKey } from './sides.ts';
import { gamepad, moving } from './moving.ts';

/** A stick that moves sends at most this often (ms); a button at once; nothing new, once a second. */
const STICK_EVERY = 33, STILL_EVERY = 1000;

/** What the HUD shows. `seat`: the side we play (seat % 2); `two`: another person plays too. */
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
    result: null as null | { score: [number, number]; seat: number; two: boolean; mates: boolean; aborted: boolean },
    /** another person plays for our side too */
    mates: false,
    /** whether our steered player has the ball (the buttons say Skjut/Passa, else Byt/Tackla) */
    hasBall: false,
    charge: -1,
});

/** Who sits where in the match we play: a player per seat (0 nobody), and whether they are here. */
export const courtSeats = { who: [] as number[], here: [] as boolean[], mine: -1 };

/** Where match messages go (net.ts sets `send`) and arrive (`onMsg`). */
export const courtWire = { send: (_m: ClientMessage) => {}, onMsg: (_m: MatchOutMsg) => {} };

/** The touch buttons (CourtHud.tsx) write these. */
export const courtTouch = { a: false, b: false, sprint: false };

type Live = {
    game: number; board: Board; rules: TeamRules; men: number;
    follow: Follower<Frame> | null;
    /** the pad last sent, when, and whether we said we are away (a hidden tab) */
    sent: Pad | null; sentAt: number; resting: boolean;
    /** the newest step whose happenings we have heard */
    told: number;
    ended: boolean;
    /** the game list has us in it no more (we left, or it is over): joining it again begins anew */
    left: boolean;
};

let live: Live | null = null;
const keys = new Set<string>();
let listening = false;
const endScreen = new EndScreen();

/** In the capture phase, before the town's keys: the match's own keys stop here while it is played
 *  (E would open the emote wheel, K the wardrobe, J another lobby). A key let go always goes on, so
 *  nothing in town stays held. */
function onKey(e: KeyboardEvent) {
    if (e.type === 'keyup') { keys.delete(e.code); return; }
    if (live?.ended) {
        // the end screen: Esc closes it, and a step (heard, but left to the town too) does
        if (e.code === 'Escape') { endScreen.escape(); e.stopPropagation(); }
        else if (takesKey(e.code, e.target as HTMLElement | null, true, MOVE_KEYS)) keys.add(e.code);
        return;
    }
    if (!takesKey(e.code, e.target as HTMLElement | null, !!live && !live.ended)) return;
    e.stopPropagation();
    keys.add(e.code);
}
const mouse = new Set<number>();
function mouseAction(e: MouseEvent) {
    if (e.type === 'mouseup') { mouse.delete(e.button); return; }
    if (court.kind !== 'fotboll' || live?.ended || (e.target as HTMLElement)?.closest('button,input,a')) return;
    if (e.type === 'contextmenu') e.preventDefault();
    else mouse.add(e.button);
}
const onBlur = () => { keys.clear(); mouse.clear(); courtTouch.a = courtTouch.b = courtTouch.sprint = false; };
/** A hidden tab gets no frames and the computer plays for it; shown again, it plays on. */
const onShow = () => rest(document.hidden);
function listen(on: boolean) {
    if (on === listening) return;
    listening = on;
    if (on) {
        for (const event of ['mousedown', 'mouseup', 'contextmenu'] as const) addEventListener(event, mouseAction, true);
        addEventListener('keydown', onKey, true); addEventListener('keyup', onKey, true); addEventListener('blur', onBlur);
        document.addEventListener('visibilitychange', onShow);
    } else {
        for (const event of ['mousedown', 'mouseup', 'contextmenu'] as const) removeEventListener(event, mouseAction, true);
        removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKey, true); removeEventListener('blur', onBlur);
        document.removeEventListener('visibilitychange', onShow);
        onBlur();
    }
}

function rest(on: boolean) {
    const l = live;
    if (!l || l.ended || on === l.resting) return;
    l.resting = on;
    courtWire.send({ type: 'match', act: on ? 'rest' : 'back' });
}

/** Our pad now: the keys, the gamepad and the touch controls together. Screen right is the
 *  court's +x; up (W, the stick forward) is away from the camera, the court's -y. */
export function readPad(): Pad {
    const k = (...c: string[]) => c.some((x) => keys.has(x));
    let mx = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
    let my = (k('KeyS', 'ArrowDown') ? 1 : 0) - (k('KeyW', 'ArrowUp') ? 1 : 0);
    let a = k('Space', 'KeyJ'), b = k('KeyE', 'KeyK'), sprint = k('ShiftLeft', 'ShiftRight');
    const gp = gamepad();
    if (gp) {
        const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
        if (Math.hypot(ax, ay) > 0.2) { mx = ax; my = ay; }
        const bt = (i: number) => !!gp.buttons[i]?.pressed;
        a ||= bt(0) || bt(7); b ||= bt(2) || bt(1); sprint ||= bt(4) || bt(5) || bt(6);
    }
    if (Math.hypot(touch.moveX, touch.moveY) > 0.1) { mx = touch.moveX; my = -touch.moveY; }
    a ||= courtTouch.a || mouse.has(0); b ||= courtTouch.b || mouse.has(2); sprint ||= courtTouch.sprint || touch.run;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    // to a hundredth, as it goes on the wire: what we move ahead with is what the server gets
    return { mx: Math.round(mx * 100) / 100, my: Math.round(my * 100) / 100, b: (a ? A : 0) | (b ? B : 0) | (sprint ? SPRINT : 0) };
}

function myCourtGame(): GameInfo | null {
    return play.games.find((g) => isMatch(g.kind) && isTeamSport(g.kind) && g.players.includes(play.myId) && (g.phase === 'playing' || g.phase === 'counting')) ?? null;
}

function banner(text: string, team: number, s: number) {
    court.banner = text; court.bannerTeam = team; court.bannerUntil = performance.now() + s * 1000;
}

// Only events received by this page count. Snapshots can begin mid-match.
export const chances = [{ shot: 0, save: 0 }, { shot: 0, save: 0 }];
export const courtEvents = { on: (_e: TeamEvent[], _seat: number) => {} };
function happened(events: TeamEvent[], seat: number) {
    for (const e of events) {
        const team = chances[e.team ?? -1];
        if (team && (e.k === 'shot' || e.k === 'save')) team[e.k]++;
        if (e.k === 'goal') banner('MÅL!', e.team ?? -1, 2.4);
        else if (e.k === 'ot') banner('Sudden death!', -1, 2.2);
        else if (e.k === 'post' && court.kind === 'fotboll') banner('Stolpen!', -1, .7);
        else if (e.k === 'save' && (court.kind === 'fotboll' || Math.random() < 0.3)) banner('Räddning!', e.team ?? -1, 1);
    }
    if (events.length) courtEvents.on(events, seat);
}

function begin(g: GameInfo): Live | null {
    const board = BOARDS.find((b) => b.id === g.board && b.court);
    if (!board) return null;
    const rules = rulesFor(board);
    live = { game: g.id, board, rules, men: rules.team * 2, follow: null, sent: null, sentAt: -1e9, resting: false, told: -1, ended: false, left: false };
    for (const team of chances) team.shot = team.save = 0;
    court.on = true; court.kind = g.kind; court.name = board.name; court.seat = sideOf(g, play.myId);
    court.two = g.players.some((p) => p !== play.myId && sideOf(g, p) !== court.seat); court.mates = g.players.some((p) => p !== play.myId && sideOf(g, p) === court.seat); court.result = null; court.score = [0, 0]; court.banner = '';
    courtSeats.who = []; courtSeats.here = []; courtSeats.mine = -1;
    listen(true);
    const e = early;
    early = null;
    if (e && e.game === g.id) seated(live, e, performance.now());
    return live;
}

/** Who sits where, as the server last said, for a match our snapshots don't list yet: the seats
 *  can come before the game list says it has started. */
let early: MatchOutMsg | null = null;

courtWire.onMsg = (m) => {
    const g = myCourtGame();
    // a match we left is over for this page: joined again, it begins anew
    let l = live && !(live.ended && live.left) ? live : null;
    if (m.act === 'seats' && (!l || l.game !== m.game) && g?.id !== m.game) { early = m; return; }
    if (m.game !== (l?.game ?? g?.id)) return;
    if (!l && g) l = begin(g);
    if (!l) return;
    seated(l, m, performance.now());
};

function seated(l: Live, m: MatchOutMsg, now: number) {
    if (m.act === 'seats') {
        const who = m.who ?? [], here = m.here ?? [];
        const mine = who.indexOf(play.myId);
        const def = TEAM_GAMES.find((d) => d.kind === m.kind);
        if (!def || mine < 0) return;
        // we are seated anew (we came back, or the tab is shown again): our pads count from 1 again
        const anew = mine !== courtSeats.mine || !courtSeats.here[mine];
        courtSeats.who = who; courtSeats.here = here; courtSeats.mine = mine;
        court.seat = mine % def.sides;
        // people on the other side, and on ours
        court.two = here.some((h, i) => h && i % def.sides !== court.seat);
        court.mates = here.some((h, i) => h && i !== mine && i % def.sides === court.seat);
        if (!l.follow) l.follow = new Follower(def, teamView(l.men), m.opts ?? [l.rules.len, l.rules.wid]);
        else if (anew) l.follow.anew();
        if (anew) l.sent = null;
    } else if (m.act === 'frame') {
        const f = readFrame(m.d);
        if (!f || !l.follow) return;
        l.follow.take(f, now);
        const evs: TeamEvent[] = [];
        let newest = l.told;
        for (const t of f.told) {
            if (t.tick <= l.told) continue;
            newest = Math.max(newest, t.tick);
            const e = happening(t.k, t.side, t.who);
            if (e) evs.push(e);
        }
        l.told = newest;
        happened(evs, court.seat);
    } else if (m.act === 'end') {
        const [a, b] = m.d.split(',').map(Number);
        finish([a ?? 0, b ?? 0]);
    }
}

function finish(score: [number, number], aborted = false) {
    const l = live;
    if (!l || l.ended) return;
    l.ended = true;
    endScreen.open(performance.now());
    court.result = { score, seat: court.seat, two: court.two, mates: court.mates, aborted };
    court.score = score;
}

/** Leave the end screen (and the court). */
export function closeResult() { court.result = null; }

/** Sends our pad when it changes: a button at once, the stick at most every STICK_EVERY ms. */
function sendPad(l: Live, pad: Pad, now: number) {
    const s = l.sent, follow = l.follow;
    if (!follow || courtSeats.mine < 0 || l.resting) return;
    const buttons = !s || s.b !== pad.b;
    const stick = !s || Math.abs(s.mx - pad.mx) > 0.001 || Math.abs(s.my - pad.my) > 0.001;
    if (!(buttons || (stick && now - l.sentAt >= STICK_EVERY) || now - l.sentAt >= STILL_EVERY)) return;
    const n = follow.press(pad, now);
    courtWire.send({ type: 'match', act: 'pad', n, d: padText(pad) });
    l.sent = pad; l.sentAt = now;
}

/** The picture before the first frame (the countdown): the match as it begins. */
function opening(l: Live): Frame {
    const p = new TeamPlay(sized(sportOf(l.board.kind).rules, l.rules.len, l.rules.wid), 2, 1);
    return readTeam(p.pack(), l.men)!;
}

/**
 * One frame: start or stop following the match we play, send our pad, and say what to draw (null:
 * nothing).
 */
export function courtFrame(_dt: number, now: number): { frame: Frame; rules: TeamRules; board: Board } | null {
    const g = myCourtGame();
    if (g && (!live || live.game !== g.id || (live.ended && live.left))) begin(g);
    const l = live;
    if (!l) return null;
    if (!g && !l.ended) finish([...court.score], true);   // the game is gone, and no end came: we left
    if (!g) l.left = true;
    const f = l.follow?.shown(l.ended ? -1 : courtSeats.mine, now) ?? null;
    if (l.ended) {
        if (court.result) {
            if (endScreen.goes(performance.now(), moving(keys))) court.result = null;
        }
        if (!court.result) { live = null; court.on = false; listen(false); return null; }
        return { frame: f ?? opening(l), rules: l.rules, board: l.board };
    }
    sendPad(l, readPad(), now);
    if (!f) {
        court.phase = 'face'; court.clock = l.rules.seconds;
        return { frame: opening(l), rules: l.rules, board: l.board };
    }
    show(f, court.seat);
    return { frame: f, rules: l.rules, board: l.board };
}

function show(f: Frame, seat: number) {
    if (court.phase !== f.phase) court.phase = f.phase;
    const c = Math.ceil(f.clock);
    if (Math.ceil(court.clock) !== c) court.clock = f.clock;
    if (court.ot !== f.ot) court.ot = f.ot;
    if (court.score[0] !== f.score[0] || court.score[1] !== f.score[1]) court.score = [f.score[0], f.score[1]];
    const mine = f.ctl[courtSeats.mine] ?? -1;
    const has = f.ball.owner >= 0 && f.ball.owner === mine;
    if (court.hasBall !== has) court.hasBall = has;
    const charge = f.p[mine]?.charge ?? -1;
    const ch = charge < 0 ? -1 : Math.round(charge * 20) / 20;
    if (court.charge !== ch) court.charge = ch;
    if (court.banner && performance.now() > court.bannerUntil) court.banner = '';
    void seat;
}

/** For the browser check (probe.ts): the match we play, our seat, who sits where, the newest step heard. */
export function courtProbe() {
    const l = live;
    return { on: court.on, game: l?.game ?? -1, seat: courtSeats.mine, who: [...courtSeats.who], here: [...courtSeats.here], tick: l?.follow?.newest?.tick ?? -1, phase: court.phase, ended: l?.ended ?? false, result: !!court.result };
}

/** Whether a court match holds the player (no walking, the court's camera). */
export const onCourt = () => court.on;

// dev builds: the match and the pad, for checks
if (import.meta.env.DEV) (window as unknown as { __court: unknown }).__court = { live: () => live, court, seats: courtSeats, pad: readPad, keys, drawn: null, send: (m: ClientMessage) => courtWire.send(m) };
