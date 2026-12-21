// Disc golf on the client (docs/design/games.md): the card the server sends to the players of a
// round, and what this player is doing with the bag. The server keeps the turns and strokes; the
// throwing and flying is DiscGolf.tsx's, the HUD GolfHud.tsx's.
import { signal } from 'sigx';
import { discSpec, MISSED, type CourseHole, type DiscKind, type DiscSpec, type GolfCard, type GolfMsg, type GolfPlayer, type ThrowStyle } from '@elmhood/protocol';
import { BOARDS } from '../games/boards.ts';
import { Cards } from '../games/cards.ts';
import { myGame, play } from '../games/state.ts';
import type { HoleRow } from './rules.ts';

/** Each player's colour, by their place in the game (the card's order changes from hole to hole):
 *  their discs, beams, name tags and HUD dots. */
export const PLAYER_COLOURS = ['#e8463a', '#f2c14e', '#3c8dde', '#5bbf6a'];
export function colourFor(c: GolfCard, id: number): string {
    const seat = play.games.find((g) => g.id === c.game)?.players.indexOf(id) ?? -1;
    const i = seat >= 0 ? seat : c.players.findIndex((p) => p.id === id);
    return PLAYER_COLOURS[Math.max(0, i) % PLAYER_COLOURS.length]!;
}

export const golf = signal({
    /** my round's card (null: in no round) */
    card: null as GolfCard | null,
    /** the disc in my hand */
    disc: 'fairway' as DiscKind,
    /** backhand or forehand (F); within PUTT_NEAR of the basket it is a putt */
    hand: 'bh' as 'bh' | 'fh',
    /** how this throw goes: the hand, or a putt near the basket */
    style: 'bh' as ThrowStyle,
    /** my turn, standing at my lie, disc not in the air: a press throws */
    ready: false,
    /** holding the throw: the meter runs */
    charging: false,
    /** the on-screen disc is being dragged: the drag sets power and tilt, not the meter */
    dragging: false,
    /** 0..1: how hard */
    power: 0,
    /** radians, + hyzer (curves left) */
    tilt: 0,
    /** how far (px) the disc on the screen is pulled from where it lay */
    px: 0, py: 0,
    /** my disc is in the air (or skidding) */
    flying: false,
    /** The camera still shows the landing. Leave the disc clear of the result card. */
    landingView: false,
    /** how far (m) it has flown */
    flown: 0,
    /** metres from me to my lie while it is my turn (0 when there) */
    toLie: 0,
    /** where I throw from next while I am not there, also while others throw: the tee or my disc */
    way: { to: '' as '' | 'tee' | 'disc', dist: 0 },
    /** why the server said no */
    note: '',
});

/** What the HUD shows for a while (GolfHud.tsx). */
export type Toast = { title: string; text: string; colour: string; key: number };
export type ResultCard =
    /** my disc lies: how far it went, how far it is to the basket; `go`: offer a jump or wait for the landing */
    | { kind: 'lie'; title: string; text: string; button: string; go?: 'disc' | 'waiting' }
    /** the hole is over: alone `text`, else everyone's `rows` */
    | { kind: 'hole'; title: string; text: string; button: string; rows: (HoleRow & { colour: string })[] };
export const round = signal({
    bag: false,
    toast: null as Toast | null,
    result: null as ResultCard | null,
});

// The round owns the screen from countdown, even before its first score card arrives.
export function golfRoundActive() {
    const g = myGame();
    return g?.kind === 'discgolf' && (g.phase === 'counting' || g.phase === 'playing') && !myCard()?.over;
}

/** aim: at my lie, my turn; pull: the meter runs or the disc is pulled; fly: mine is in the air;
 *  walk: everything else in a round being played; '': in none. */
export type GolfMode = '' | 'aim' | 'pull' | 'fly' | 'walk';
export const golfAiming = (mode = golfMode()) => mode === 'aim' || mode === 'pull';

export function golfMode(): GolfMode {
    const c = myCard();
    if (!c || c.over || myGame()?.phase !== 'playing') return '';
    return golf.flying ? 'fly' : golf.charging ? 'pull' : golf.ready && !round.result ? 'aim' : 'walk';
}

/** What net.ts hands in: how to send, and when we last did (for its errors). */
export const golfWire = { send: (_m: GolfMsg) => {}, lastSent: -1e9, /** a new card after `old` (news.ts) */ news: (_old: GolfCard | null, _now: GolfCard) => {} };

export function sendGolf(m: GolfMsg) {
    golfWire.lastSent = performance.now();
    golf.note = '';
    golfWire.send(m);
}

/** Which card is kept (games/cards.ts); throw.ts sets its `back`. */
export const golfCards = new Cards<GolfCard>(() => golf.card, (c) => { golf.card = c; });
export function onGolfCard(c: GolfCard) {
    const old = golf.card;
    if (golfCards.on(c)) golfWire.news(old, c);
}

/** The card, while I am still in its game (the server stops sending when I leave). */
export function myCard(): GolfCard | null {
    const c = golf.card, g = myGame();
    return c && g && g.id === c.game ? c : null;
}

export function holesOf(c: GolfCard): CourseHole[] {
    return BOARDS.find((b) => b.id === c.board)?.holes ?? [];
}

export function holeOf(c: GolfCard): CourseHole | null {
    return holesOf(c)[c.hole] ?? null;
}

export function meOn(c: GolfCard): GolfPlayer | null {
    return c.players.find((p) => p.id === play.myId) ?? null;
}

/** Still on the tee of this hole: no throw yet. */
export const onTee = (c: GolfCard, p: GolfPlayer) => (p.strokes[c.hole] ?? 0) === 0;

export function myTurn(c: GolfCard | null = myCard()): boolean {
    return !!c && !c.over && c.turn === play.myId && !c.flight;
}

export const specOf = (k: DiscKind) => discSpec(k) as DiscSpec;

/** "+2", "−1", "±0": over or under par. */
export function parText(n: number): string {
    return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0';
}

/** Each player's strokes so far, and how many over (+) or under par on the holes they have finished. */
export function totals(c: GolfCard): { id: number; name: string; strokes: number; par: number }[] {
    const holes = holesOf(c);
    return c.players.map((p) => {
        let strokes = 0, over = 0;
        p.strokes.forEach((s, k) => {
            if (s === MISSED) return;                       // a hole before they joined
            strokes += s;
            if (holes[k] && (k < c.hole || c.over || p.done)) over += s - holes[k].par;
        });
        return { id: p.id, name: p.name, strokes, par: over };
    });
}

/** Within this far (m) of the basket a throw is a putt (as a real player putts inside the circle). */
export const PUTT_NEAR = 12;

/** The disc a player would pick for a throw this far (m) from the basket. */
export function discFor(dist: number): DiscKind {
    return dist <= PUTT_NEAR ? 'putter' : dist < 45 ? 'mid' : dist < 80 ? 'fairway' : 'turndriver';
}

/** The release angle: most either way (45°), one step of Z / X or the d-pad (5°). */
export const TILT_MAX = Math.PI / 4, TILT_STEP = Math.PI / 36;
/** The meter runs to 110 %: 85..100 % is the green zone; past 100 % the throw goes off line. */
export const OVER = 1.1, GREEN_FROM = 0.85;
/** Past 100 %: most error (radians) in the release angle and in the direction, at 110 %. */
export const OVER_TILT = (6 * Math.PI) / 180, OVER_AIM = (3 * Math.PI) / 180;

/** "Hyzer 15°", "Platt", "Anhyzer 10°": + tilt curves left, which is hyzer for a backhand and anhyzer for a forehand. */
export function angleName(tilt: number, style: ThrowStyle): string {
    const deg = Math.round((Math.abs(tilt) * 180) / Math.PI);
    if (deg < 3 || style === 'putt') return 'Platt';
    const left = tilt > 0;
    return `${left === (style !== 'fh') ? 'Hyzer' : 'Anhyzer'} ${deg}°`;
}

/** "Bakhand", "Forehand", "Putt". */
export const styleName = (s: ThrowStyle) => (s === 'putt' ? 'Putt' : s === 'fh' ? 'Forehand' : 'Bakhand');

/** A disc's flight numbers as printed on it: "7 · 5 · −1 · 2". */
export const numbersOf = (s: DiscSpec) => [s.speed, s.glide, s.turn, s.fade].map((n) => (n < 0 ? `−${-n}` : `${n}`)).join(' · ');
