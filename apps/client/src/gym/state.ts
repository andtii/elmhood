// The outdoor gym on the page: whether X offers it here, the pass being played (game.ts), what is pressed, where the
// player stands meanwhile and what the figure does, and the end: this device's best and the shared top list. The pass
// runs on this page alone; the others see the figure train (anims.ts) and a place of its own beside them (place.ts).
import { signal } from 'sigx';
import { me } from '../state.ts';
import { othersIn } from '../net/others.ts';
import { followTop, refreshTop } from '../arcade/top.ts';
import { bestShown, endScore } from '../games/pageScore.ts';
import { newSeed } from '../games/seeded.ts';
import type { Place } from '../player/beside.ts';
import { animOf, isGym } from './anims.ts';
import { newRun, STATIONS, step, STEP, type Pad, type Phase, type Run, type Say } from './game.ts';
import { at, freeLane, LANES, placeOf, TURF_Y, yawOf } from './place.ts';
import { gymSound, hopSound, leapSound } from './sound.ts';

export const GAME = 'utegym';

/** What the HUD draws anew when it changes; what moves every frame it reads from `now.run` (GymHud.tsx). */
export const gym = signal({
    /** one stands by the gym, where nothing else is offered */
    near: false,
    on: false,
    station: 0,
    phase: 'ready' as Phase,
    score: 0,
    /** 3, 2, 1 before a station; 0 otherwise */
    count: 0,
    grips: 0,
    /** which hand slips (−1 the left on the screen) */
    slip: 0,
    down: false,
    /** the word over the figure, what it means for its colour, and its number, so the same word comes anew */
    word: '',
    mood: '' as '' | 'top' | 'fine' | 'bad',
    words: 0,
    /** after the pass: a new best on this device, the place on the shared list (0: not on it) */
    record: false,
    place: 0,
    best: 0,
    /** which pass this is */
    n: 0,
    /** a press begins anew only a moment after the end (AGAIN_MS) */
    again: false,
});
export const AGAIN_MS = 1200;
/** X by the gym, or its prompt tapped. */
export const gymPress = { start: false };
/** The pass, which of the places one has, and whether the HUD is there: it comes after the page's first download, and the pass waits for it. */
export const now = { run: null as Run | null, lane: 0, hud: false };

/** Held by the keys and by the fingers; `taps`: pressed since the last step, so a quick one isn't lost. */
const pad = (): Pad => ({ left: false, right: false, act: false });
export const keys = pad(), touches = pad(), taps = pad();
/** What a hand controller holds (GymHud.tsx reads it). */
export const buttons = pad();
export function letGo() { for (const p of [keys, touches, taps, buttons]) p.left = p.right = p.act = false; }

/** A hop from one place to the next takes so long (s). */
const HOP = 0.5;
const trip = { from: { x: 0, z: 0 } as Place, k: 1 };
/** Where the player is now, between the places. */
export function spot(): Place {
    const to = placeOf(now.lane, STATIONS[now.run?.station ?? 0]!.id), k = trip.k * trip.k * (3 - 2 * trip.k);
    return { x: trip.from.x + (to.x - trip.from.x) * k, z: trip.from.z + (to.z - trip.from.z) * k };
}
function hop(from: Place) {
    const to = placeOf(now.lane, STATIONS[now.run!.station]!.id);
    trip.from = from;
    trip.k = Math.hypot(to.x - from.x, to.z - from.z) < 0.1 ? 1 : 0;
    if (!trip.k) hopSound();
}

export function gymBest(): { score: number; name: string } | null {
    void gym.best;
    return bestShown(GAME);
}

/** Those who train here too. */
const training = () => { const m = at(0, 1.6); return othersIn((e) => (isGym(e.anim) && Math.hypot(e.x - m.x, e.z - m.z) < 9 ? { x: e.x, z: e.z } : null)); };
/** Two who began at the same moment took the same place: before the first station whoever was in town last goes to another. */
function makeRoom() {
    const o = training(), p = LANES[now.lane]!.bar;
    if (!o.some((q) => q.first && Math.hypot(q.x - p.x, q.z - p.z) < 0.7)) return;
    const from = spot();
    now.lane = freeLane(o);
    hop(from);
}

/** Begins a pass from where one stands, in a place nobody trains in. */
export function startGym() {
    const from = { x: me.position.x, z: me.position.z };
    if (!gym.on) now.lane = freeLane(training());
    now.run = newRun(newSeed());
    letGo();
    Object.assign(gym, { on: true, station: 0, phase: 'ready', score: 0, count: 0, grips: 0, slip: 0, down: false, word: '', mood: '', record: false, place: 0, again: false, n: gym.n + 1 });
    last = 0; rest = 0; asked = 0;
    hop(from);
    followTop(true); refreshTop();
}
/** Out of it (Lämna, Esc, B, a jump). */
export function stopGym() {
    if (!gym.on) return;
    gym.on = false;
    now.run = null;
    letGo();
    followTop(false);
}

const WORD: Partial<Record<Say['k'], [string, typeof gym.mood]>> = { perfect: ['Perfekt!', 'top'], good: ['Bra!', 'fine'], small: ['', 'fine'], miss: ['', 'bad'], fall: ['', 'bad'], go: ['Kör!', 'fine'] };
function heard(s: Say, g: Run) {
    gymSound(s, g.streak);
    if (s.k === 'count') gym.count = s.n ?? 0;
    const w = WORD[s.k];
    if (w) { gym.word = `${s.text || w[0]}${s.pts ? ` +${s.pts}` : ''}`; gym.mood = w[1]; gym.words++; }
    if (s.k === 'over') over(g);
}
/** The pass is over: the best kept and the score sent; its place shows only while that same pass is on the screen. */
export function over(g: Run) {
    const n = gym.n, { record, place } = endScore(GAME, g.score, g.t * 1000);
    gym.record = record;
    gym.best++;
    return place.then((p) => { if (p && gym.on && gym.n === n) { gym.place = p; gym.best++; } });
}

let last = 0, rest = 0, overFor = 0, asked = 0;
/** One frame of it (player/Player.tsx): by the clock, not the frame's dt, which a slow page cuts short. A hidden page rests. */
export function gymTick() {
    const g = now.run, t = performance.now();
    if (!g) return;
    const dt = last ? Math.min(0.25, (t - last) / 1000) : 0;
    last = t;
    trip.k = Math.min(1, trip.k + dt / HOP);
    const held = { left: keys.left || touches.left || buttons.left, right: keys.right || touches.right || buttons.right, act: keys.act || touches.act || buttons.act };
    if (g.phase === 'over') {
        overFor += dt; g.clock += dt;
        const ready = overFor * 1000 >= AGAIN_MS;
        if (gym.again !== ready) gym.again = ready;
        if (ready && (taps.act || (buttons.act && !g.was.act))) startGym();
        else g.was.act = buttons.act;
        taps.left = taps.right = taps.act = false;
        return;
    }
    overFor = 0;
    if (!now.hud) return;
    if (g.station === 0 && g.phase === 'ready' && g.clock > asked + 0.5) { asked = g.clock; makeRoom(); }
    for (rest += dt; rest >= STEP; rest -= STEP) {
        const station = g.station, leap = g.leap;
        step(g, { left: held.left || taps.left, right: held.right || taps.right, act: held.act || taps.act });
        taps.left = taps.right = taps.act = false;
        for (const s of g.says) heard(s, g);
        if (g.leap > leap) leapSound(g.size);
        if (g.station !== station) hop(placeOf(now.lane, STATIONS[station]!.id));
    }
    if (g.phase !== 'ready' && gym.count) gym.count = 0;
    if (gym.station !== g.station) { gym.station = g.station; gym.word = ''; }
    if (gym.phase !== g.phase) gym.phase = g.phase;
    if (gym.score !== g.score) gym.score = g.score;
    if (gym.grips !== g.grips) gym.grips = g.grips;
    if (gym.slip !== g.slip) gym.slip = g.slip;
    if (gym.down !== g.down > 0) gym.down = g.down > 0;
}

/** What the figure does, and which way it faces. */
export const gymAnim = () => animOf(now.run!, trip.k >= 1);
export const gymYaw = () => yawOf(STATIONS[now.run!.station]!.id);

/** One tick of the physics: the body is kept on the turf where one trains. */
export function gymHold(b: { reset(): void; moveTo(x: number, y: number, z: number, dt: number): void }, foot: number, heightAt: (x: number, z: number) => number | null, dt: number) {
    const p = spot(), h = heightAt(p.x, p.z);
    b.reset();
    if (h != null) b.moveTo(p.x, h + TURF_Y + foot, p.z, dt);
}
