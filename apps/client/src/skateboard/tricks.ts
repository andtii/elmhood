// Tricks in the air and the score of a run: what a press starts, how far round the board has gone,
// whether it lands clean, and the combo they make. Pure, tested.
import { BOARDS, trickName, type BoardKind } from './kinds.ts';

export type TrickId = '' | 'flip' | 'heel' | 'shove' | 'grab';
/** How long each takes (s); a grab is held as long as the key is. */
export const TRICK_TIME: Record<Exclude<TrickId, ''>, number> = { flip: 0.42, heel: 0.42, shove: 0.38, grab: 0.3 };
/** A trick this far round when the wheels touch lands (the feet catch the board). */
export const CATCH = 2 / 3;

export type Air = { t: number; trick: TrickId; p: number; held: boolean; done: string[]; height: number; from: number };
export const newAir = (from: number): Air => ({ t: 0, trick: '', p: 0, held: false, done: [], height: 0, from });

/** The anim others see for what is happening in the air. */
export const ANIM: Record<TrickId, string> = { '': 'sb-air', flip: 'sb-flip', heel: 'sb-heel', shove: 'sb-shove', grab: 'sb-grab' };

export function flipOf(steer: number): TrickId {
    return steer < -0.3 ? 'heel' : steer > 0.3 ? 'shove' : 'flip';
}

/** A press in the air: F (`steer` picks: none flip, left heel, right shove), G a grab. */
export function startTrick(kind: BoardKind, a: Air, which: 'flip' | 'grab', steer: number): boolean {
    if (a.trick && a.p < 1) return false;
    if (which === 'flip') {
        if (!BOARDS[kind].flips) return false;
        a.trick = flipOf(steer);
    } else a.trick = 'grab';
    a.p = 0; a.held = true;
    return true;
}

/** A step in the air: `y` the feet's height now; `grabHeld` the grab key. */
export function stepAir(a: Air, y: number, grabHeld: boolean, dt: number) {
    a.t += dt;
    a.height = Math.max(a.height, y - a.from);
    if (!a.trick) return;
    if (a.trick === 'grab') {
        a.held = grabHeld;
        a.p = Math.min(1, a.p + dt / TRICK_TIME.grab);
        if (!grabHeld && a.p >= 1) finish(a);
        return;
    }
    a.p = Math.min(1, a.p + dt / TRICK_TIME[a.trick]);
    if (a.p >= 1) finish(a);
}
function finish(a: Air) { a.done.push(a.trick); a.trick = ''; a.p = 0; }

/** The wheels touch: clean or not, and the tricks done (one being caught counts). */
export function land(a: Air): { clean: boolean; tricks: string[] } {
    if (!a.trick) return { clean: true, tricks: a.done };
    // a grab still held lets go as one lands; a flip must be nearly round
    if (a.trick === 'grab' || a.p >= CATCH) { a.done.push(a.trick); a.trick = ''; return { clean: true, tricks: a.done }; }
    return { clean: false, tricks: a.done };
}

/** How the board turns in a trick at `p` (0..1): roll about its length, spin about up (rad). */
export function boardTurn(kind: BoardKind, trick: TrickId, p: number): { roll: number; spin: number; lift: number } {
    const e = p * p * (3 - 2 * p);
    if (BOARDS[kind].bars) {
        // a tailwhip spins the deck round the bars; a barspin the bars
        if (trick === 'flip') return { roll: 0, spin: 2 * Math.PI * e, lift: 0.1 * Math.sin(Math.PI * p) };
        if (trick === 'heel' || trick === 'shove') return { roll: 0, spin: 0, lift: 0 };
    }
    switch (trick) {
        case 'flip': return { roll: 2 * Math.PI * e, spin: 0, lift: 0.18 * Math.sin(Math.PI * p) };
        case 'heel': return { roll: -2 * Math.PI * e, spin: 0, lift: 0.18 * Math.sin(Math.PI * p) };
        case 'shove': return { roll: 0, spin: Math.PI * e, lift: 0.1 * Math.sin(Math.PI * p) };
        default: return { roll: 0, spin: 0, lift: 0 };
    }
}

// ---------- the score ----------

export const POINTS: Record<string, number> = { ollie: 50, flip: 200, heel: 200, shove: 150, grab: 120, air: 100, grind: 100 };
/** A combo ends after this long rolling on the ground without a trick (s). */
export const COMBO_GAP = 1.6;

export type Combo = { names: string[]; points: number; mult: number; quiet: number; best: number; last: string; lastAt: number };
export const newCombo = (best = 0): Combo => ({ names: [], points: 0, mult: 0, quiet: 0, best, last: '', lastAt: -1e9 });

/** Adds a trick to the combo: its name as the banner says it. */
export function score(c: Combo, kind: BoardKind, what: string, extra = 0, now = 0): string {
    const anim = what === 'grind' ? 'sb-grind' : what === 'slide' ? 'sb-slide' : `sb-${what}`;
    const name = what === 'ollie' ? (BOARDS[kind].bars ? 'Bunny hop' : 'Ollie') : what === 'air' ? 'Air' : trickName(kind, anim) || what;
    c.names.push(name);
    c.points += (POINTS[what === 'slide' ? 'grind' : what] ?? 50) + Math.round(extra);
    c.mult++;
    c.quiet = 0;
    c.last = name; c.lastAt = now;
    return name;
}
/** A step on the ground without tricks; true when the combo has just ended (and counted). */
export function quiet(c: Combo, dt: number): number {
    if (!c.mult) return 0;
    c.quiet += dt;
    if (c.quiet < COMBO_GAP) return 0;
    return endCombo(c);
}
/** The combo ends: what it was worth (and the best kept). */
export function endCombo(c: Combo): number {
    const total = c.points * c.mult;
    if (total > c.best) c.best = total;
    c.names = []; c.points = 0; c.mult = 0; c.quiet = 0;
    return total;
}
/** A fall: the combo is lost. */
export function loseCombo(c: Combo) { c.names = []; c.points = 0; c.mult = 0; c.quiet = 0; }
