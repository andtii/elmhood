// The basketball match we play (docs/design/basket-match.md): the game server runs it; this page sends
// what we hold and follows the frames it gets. Keys, mouse, hand controller and touch are the other
// court games' (court/input.ts). Match.tsx draws it, LiveHud.tsx shows the score.
import { signal } from 'sigx';
import type { Board, ClientMessage, GameInfo, MatchOutMsg } from '@elmhood/protocol';
import { Follower, readFrame, type Pad } from '@elmhood/gamekit';
import { basketball as K } from '@elmhood/sports';
import { BOARDS } from '../games/boards.ts';
import { play } from '../games/state.ts';
import { sendPad } from '../games/sendPad.ts';
import { keys, listener, readPad } from '../court/input.ts';
import { moving } from '../court/moving.ts';
import { EndScreen, sideOf } from '../court/sides.ts';
import { view } from './frame.ts';

/** What the HUD shows. */
export const live3 = signal({
    on: false, name: '', error: '',
    seat: 0, two: false, mates: false,
    clock: K.SECONDS as number, extra: false, shotClock: 0,
    score: [0, 0] as [number, number],
    banner: '', bannerSide: -1, bannerUntil: 0,
    /** our player: has the ball; is near enough to the one who has it to reach for it */
    ball: false, near: false,
    result: null as null | { score: [number, number]; seat: number; two: boolean; mates: boolean; aborted: boolean },
});
/** What each side has done since we came in: shots, baskets, threes, dunks, blocks. */
export type Tally = { shots: number; baskets: number; threes: number; dunks: number; blocks: number };
export const tally: Tally[] = [];
const fresh = (): Tally => ({ shots: 0, baskets: 0, threes: 0, dunks: 0, blocks: 0 });

export const liveWire = { send: (_m: ClientMessage) => {}, onMsg: (_m: MatchOutMsg) => {} };
export const liveSeats = { who: [] as number[], mine: -1 };
export const liveEvents = { on: (_k: number, _side: number, _who: number) => {} };

type Live = {
    game: number; board: Board; follow: Follower<K.Basketball>; last: K.Basketball; here: boolean;
    ended: boolean; left: boolean; resting: boolean; sent: Pad | null; sentAt: number; told: number;
};
let live: Live | null = null;
let early: MatchOutMsg | null = null;
const endScreen = new EndScreen();
const listen = listener({
    playing: () => !!live && !live.ended, ended: () => !!live?.ended, escape: () => endScreen.escape(),
    away(on) {
        if (!live || live.ended || live.resting === on) return;
        live.resting = on;
        liveWire.send({ type: 'match', act: on ? 'rest' : 'back' });
    },
});

const myGame = (): GameInfo | null =>
    play.games.find((g) => g.kind === 'basketmatch' && g.players.includes(play.myId) && (g.phase === 'playing' || g.phase === 'counting')) ?? null;

function say(text: string, side: number, s: number) { live3.banner = text; live3.bannerSide = side; live3.bannerUntil = performance.now() + s * 1000; }

function happened(k: number, side: number, who: number, l: Live) {
    const t = tally[side], mine = who >= 0 && who === l.last.ctl[liveSeats.mine];
    if (t) {
        if (k === K.SHOT || k === K.LEAP) t.shots++;
        if (k === K.TWO || k === K.THREE || k === K.SLAM) t.baskets++;
        if (k === K.THREE) t.threes++;
        if (k === K.SLAM) t.dunks++;
        if (k === K.BLOCK) t.blocks++;
    }
    if (k === K.THREE) say('Trea!', side, 1.5);
    else if (k === K.SLAM) say('Dunk!', side, 1.5);
    else if (k === K.TWO) say('Korg!', side, 1.1);
    else if (k === K.BLOCK) say('Blockad!', side, .9);
    else if (k === K.STEAL) say('Snodd!', side, .8);
    else if (k === K.OUT) say(side === live3.seat ? 'Er boll' : 'Deras boll', side, .9);
    else if (k === K.LATE) say('Skottiden slut', side, 1.1);
    else if (k === K.EXTRA) say('Nästa korg vinner!', -1, 2.2);
    else if (k === K.PERFECT && mine) say('Perfekt!', side, .7);
    liveEvents.on(k, side, who);
}

function begin(g: GameInfo): Live | null {
    const board = BOARDS.find((b) => b.id === g.board && b.court);
    if (!board) return null;
    const { len, wid } = board.court!;
    live = {
        game: g.id, board, follow: new Follower(K.BASKETBALL, view, [len, wid]), last: new K.Basketball(len, wid, 1), here: false,
        ended: false, left: false, resting: false, sent: null, sentAt: -1e9, told: -1,
    };
    tally[0] = fresh(); tally[1] = fresh();
    const seat = sideOf(g, play.myId), others = g.players.filter((p) => p !== play.myId).map((p) => sideOf(g, p));
    Object.assign(live3, {
        on: true, name: board.name, error: '', seat, two: others.includes(1 - seat), mates: others.includes(seat),
        clock: K.SECONDS, extra: false, shotClock: K.SHOT_CLOCK, score: [0, 0], banner: '', result: null, ball: false, near: false,
    });
    liveSeats.who = []; liveSeats.mine = -1;
    listen(true);
    if (early?.game === g.id) take(live, early);
    early = null;
    return live;
}

liveWire.onMsg = (m) => {
    // (joined again, a match we left begins anew)
    let l = live && !(live.ended && live.left) ? live : null;
    const g = myGame();
    if (!l || l.game !== m.game) {
        if (g?.id === m.game) l = begin(g);
        else { if (m.act === 'seats' && m.kind === 'basketmatch') early = m; return; }
    }
    if (l) take(l, m);
};

function take(l: Live, m: MatchOutMsg) {
    if (m.act === 'seats') {
        const who = m.who ?? [], here = m.here ?? [], mine = who.indexOf(play.myId);
        if (mine < 0) return;
        // seated anew, the server counts our pads from the start
        if (mine !== liveSeats.mine || !l.here) { l.follow.anew(); l.sent = null; }
        l.here = !!here[mine];
        liveSeats.who = who; liveSeats.mine = mine;
        live3.seat = mine % 2;
        live3.two = here.some((h, i) => h && i % 2 !== live3.seat);
        live3.mates = here.some((h, i) => h && i !== mine && i % 2 === live3.seat);
    } else if (m.act === 'end') {
        const [a, b] = m.d.split(',').map(Number);
        finish([a ?? 0, b ?? 0], false);
    } else {
        const f = readFrame(m.d);
        if (!f) return;
        l.follow.take(f, performance.now());
        let newest = l.told;
        for (const t of f.told) {
            if (t.tick <= l.told) continue;
            newest = Math.max(newest, t.tick);
            happened(t.k, t.side, t.who, l);
        }
        l.told = newest;
    }
}

function finish(score: [number, number], aborted: boolean) {
    if (!live || live.ended) return;
    live.ended = true;
    endScreen.open(performance.now());
    live3.score = score;
    live3.result = { score, seat: live3.seat, two: live3.two, mates: live3.mates, aborted };
}
export function closeLive() { live3.result = null; }

/** One picture: follows the match we play, sends our pad, and says what to draw (null: nothing). */
export function liveFrame(now: number): { frame: K.Basketball; board: Board; seat: number } | null {
    const g = myGame();
    if (g && (!live || live.game !== g.id || (live.ended && live.left))) begin(g);
    const l = live;
    if (!l) return null;
    if (!g && !l.ended) finish([...live3.score], true);
    if (!g) l.left = true;
    if (l.ended) {
        if (live3.result && endScreen.goes(now, moving(keys))) live3.result = null;
        if (!live3.result) { live = null; live3.on = false; listen(false); return null; }
        l.last = l.follow.shown(-1, now) ?? l.last;
    } else {
        sendPad(liveWire, liveSeats.mine, l, readPad(), now);
        l.last = l.follow.shown(liveSeats.mine, now) ?? l.last;
        show(l.last, now);
    }
    return { frame: l.last, board: l.board, seat: liveSeats.mine };
}

function show(m: K.Basketball, now: number) {
    const s = live3, i = m.ctl[liveSeats.mine] ?? -1, q = m.p[i], b = m.ball;
    if (Math.ceil(s.clock) !== Math.ceil(m.clock)) s.clock = m.clock;
    if (s.extra !== m.extra) s.extra = m.extra;
    const left = b.owner >= 0 && m.only < 0 ? Math.max(0, Math.ceil(m.shotClock)) : 0;
    if (s.shotClock !== left) s.shotClock = left;
    if (s.score[0] !== m.scores[0] || s.score[1] !== m.scores[1]) s.score = [m.scores[0]!, m.scores[1]!];
    const ball = i >= 0 && b.owner === i, near = !!q && Math.hypot(b.x - q.x, b.y - q.y) < 1.6;
    if (s.ball !== ball) s.ball = ball;
    if (s.near !== near) s.near = near;
    if (s.banner && now > s.bannerUntil) s.banner = '';
}

// dev builds: the match and the pad, for checks
if (import.meta.env.DEV) Object.assign(window, { __live3: { live: () => live, live3, seats: liveSeats, tally, keys } });
