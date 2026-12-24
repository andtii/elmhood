// Fishing on the page: whether X offers it here (player/Player.tsx sets `fiske.spot`), the round being
// played, and its end: this device's best and the shared top list (arcade/top.ts, as the arcade's
// machines; /api/scores keeps 'fiske' too). The round itself is game.ts.
import { signal } from 'sigx';
import { hud } from '../state.ts';
import { say } from '../hud/say.ts';
import { bests, keepBest } from '../arcade/store.ts';
import { bestOf, followTop, refreshTop, sendScore } from '../arcade/top.ts';
import { isHeldBack } from '../account/members.ts';
import { newRound, step, type Round } from './game.ts';
import type { Spot } from './spots.ts';

export const GAME = 'fiske';

export const fiske = signal({
    /** the jetty's end one stands at, where nothing else is offered ('' otherwise) */
    spot: '',
    /** the round, while one fishes */
    round: null as Round | null,
    /** after the round: a new best on this device, and the place on the shared list (0: not on it) */
    record: false,
    place: 0,
    /** bumped when the best shown may have changed */
    best: 0,
    /** which round this is: a signal hands back a proxy, so a round is told by its number, not by === */
    n: 0,
    /** the round is over and a press would cast anew only after a moment (AGAIN_MS), so a late Dra! shows the result */
    again: false,
});
/** After a round a press casts anew only this long after its end (ms). */
export const AGAIN_MS = 1000;
let overAt = 0;
/** Pressed: X before the jetty, Dra! while fishing (the HUD's button, Space or A). */
export const fiskePress = { start: false, pull: false };
/** Where one fishes from, for the drawing (Fiske.tsx). */
export const at = { spot: null as Spot | null };

/** The best to show: the shared list's, else this device's. */
export function fiskeBest(): { score: number; name: string } | null {
    void fiske.best;
    return bestOf(GAME) ?? bests()[GAME] ?? null;
}

/** Casts: a new round from the jetty's end. */
export function startFishing(s: Spot) {
    at.spot = s;
    fiske.record = false; fiske.place = 0; fiske.again = false;
    fiske.n++;
    fiske.round = newRound((Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0);
    followTop(true); refreshTop();
}
/** Reels in and walks off (Esc, B, walking away, a game). */
export function stopFishing() {
    if (!fiske.round) return;
    fiske.round = null;
    at.spot = null;
    followTop(false);
}

/** One frame of the round (player/Player.tsx, while fishing). */
let last = 0;
export function fishTick() {
    const g = fiske.round, now = performance.now();
    // by the clock, not the frame's dt (which a slow page cuts short): a minute is a minute
    const dt = last ? Math.min(0.25, (now - last) / 1000) : 0;
    last = g && g.phase !== 'over' ? now : 0;
    if (!g) return;
    const pull = fiskePress.pull;
    fiskePress.pull = false;
    if (g.phase === 'over') {
        const ready = now - overAt >= AGAIN_MS;
        if (fiske.again !== ready) fiske.again = ready;
        if (pull && ready) startFishing(at.spot!);
        return;
    }
    const n = step(g, dt, pull);
    fiske.round = n;
    if (n.phase === 'over') { overAt = now; gameOver(n); }
}

/** The round is over: this device's best, and the score sent; its place on the list is shown only
 *  while that same round (by its number) is still on the screen. */
export function gameOver(g: Round) {
    if (g.score <= 0) return;
    const round = fiske.n;
    fiske.record = keepBest(GAME, g.score, hud.name || 'DU');
    fiske.best++;
    if (isHeldBack()) { say('Skaffa ett konto för att komma med på topplistan.', 4000); return; }
    return sendScore(GAME, g.score, g.t * 1000).then((p) => { if (p && fiske.n === round && fiske.round) { fiske.place = p; fiske.best++; } });
}
