// Tricks in the air and the score of a run: what a press starts, how far round the board has gone,
// whether it lands clean, and the combo they make. Pure, tested.
import { catchSpin, newSpin, type Spin } from './rotation.ts';
import { BOARDS, trickName, type BoardKind } from './kinds.ts';

export type TrickId = '' | 'flip' | 'heel' | 'shove' | 'varial' | 'double' | 'grab' | 'melon' | 'nosegrab' | 'tailgrab' | 'airwalk';
/** How long each takes (s); a grab is held as long as the key is. */
export const TRICK_TIME: Record<Exclude<TrickId, ''>, number> = { flip: 0.42, heel: 0.42, shove: .38, varial: .47, double: .55, grab: .3, melon: .3, nosegrab: .3, tailgrab: .3, airwalk: .35 };
/** A trick this far round when the wheels touch lands (the feet catch the board). */
export const CATCH = 2 / 3;

export type Air = { spin: Spin; tweak: number; t: number; trick: TrickId; p: number; held: boolean; done: string[]; height: number; from: number };
export const newAir = (from: number): Air => ({ spin: newSpin(), tweak: 0, t: 0, trick: '', p: 0, held: false, done: [], height: 0, from });

/** The anim others see for what is happening in the air. */
export const ANIM: Record<TrickId, string> = {
    '': 'sb-air', flip: 'sb-flip', heel: 'sb-heel', shove: 'sb-shove', varial: 'sb-varial', double: 'sb-double',
    grab: 'sb-grab', melon: 'sb-melon', nosegrab: 'sb-nosegrab', tailgrab: 'sb-tailgrab', airwalk: 'sb-airwalk',
};

export function isGrab(id: TrickId) {
    return id === 'grab' || id === 'melon' || id === 'nosegrab' || id === 'tailgrab' || id === 'airwalk';
}

export function flipOf(steer: number, ahead = 0, special = false): TrickId {
    if (ahead < -.35) return special ? 'double' : 'varial';
    return steer < -.3 ? 'heel' : steer > .3 ? 'shove' : 'flip';
}

export function grabOf(steer: number, ahead: number, special: boolean): TrickId {
    if (ahead < -.35) return special ? 'airwalk' : 'tailgrab';
    return steer < -.3 ? 'melon' : steer > .3 ? 'nosegrab' : 'grab';
}

export function startTrick(kind: BoardKind, a: Air, which: 'flip' | 'grab', steer: number, ahead = 0, special = false): boolean {
    if (a.trick) return false;
    const bars = BOARDS[kind].bars;
    if (which === 'flip') {
        if (!BOARDS[kind].flips) return false;
        a.trick = flipOf(steer, bars ? 0 : ahead, special);
    } else a.trick = bars ? 'grab' : grabOf(steer, ahead, special);
    a.p = 0; a.held = true;
    return true;
}

/** A step in the air: `y` the feet's height now; `grabHeld` the grab key. */
export function stepAir(a: Air, y: number, grabHeld: boolean, dt: number) {
    a.t += dt;
    a.height = Math.max(a.height, y - a.from);
    if (!a.trick) return;
    if (isGrab(a.trick)) {
        a.held = grabHeld;
        a.p = Math.min(1, a.p + dt / TRICK_TIME[a.trick]);
        if (grabHeld && a.p >= 1) a.tweak += dt;
        if (!grabHeld && a.p >= 1) finish(a);
        return;
    }
    a.p = Math.min(1, a.p + dt / TRICK_TIME[a.trick]);
    if (a.p >= 1) finish(a);
}
function finish(a: Air) { a.done.push(a.trick); a.trick = ''; a.p = 0; }

/** The wheels touch: clean or not, and the tricks done (one being caught counts). */
export function land(a: Air): { clean: boolean; tricks: string[] } {
    const spin = catchSpin(a.spin);
    if (!spin.clean) return { clean: false, tricks: a.done };
    if (spin.degrees) a.done.push(String(spin.degrees));
    if (!a.trick) return { clean: true, tricks: a.done };
    // a grab still held lets go as one lands; a flip must be nearly round
    if (isGrab(a.trick) || a.p >= CATCH) { a.done.push(a.trick); a.trick = ''; return { clean: true, tricks: a.done }; }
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
        case 'double': return { roll: 4 * Math.PI * e, spin: 0, lift: .21 * Math.sin(Math.PI * p) };
        case 'varial': return { roll: 2 * Math.PI * e, spin: Math.PI * e, lift: .18 * Math.sin(Math.PI * p) };
        case 'flip': return { roll: 2 * Math.PI * e, spin: 0, lift: 0.18 * Math.sin(Math.PI * p) };
        case 'heel': return { roll: -2 * Math.PI * e, spin: 0, lift: 0.18 * Math.sin(Math.PI * p) };
        case 'shove': return { roll: 0, spin: Math.PI * e, lift: 0.1 * Math.sin(Math.PI * p) };
        default: return { roll: 0, spin: 0, lift: 0 };
    }
}

// ---------- the score ----------

export const POINTS: Record<string, number> = { ollie: 50, flip: 200, heel: 200, shove: 150, grab: 120, air: 100, grind: 100, slide: 130,
    nose: 160, tail: 160, crook: 170, five: 150, manual: 65, nmanual: 80, revert: 90, melon: 150, nosegrab: 145,
    tailgrab: 155, varial: 290, double: 620, airwalk: 580, 180: 120, 360: 315, 540: 570 };
/** A combo ends after this long rolling on the ground without a trick (s). */
export const COMBO_GAP = 1.6;

export type Combo = { repeats: Map<string, number>; special: number; names: string[]; points: number; mult: number; quiet: number; best: number; last: string; lastAt: number };
export const newCombo = (best = 0): Combo => ({ repeats: new Map(), special: 0, names: [], points: 0, mult: 0, quiet: 0, best, last: '', lastAt: -1e9 });

/** Adds a trick to the combo: its name as the banner says it. */
export function score(c: Combo, kind: BoardKind, what: string, extra = 0, now = 0): string {
    const anim = `sb-${what}`;
    const name = what === 'ollie' ? (BOARDS[kind].bars ? 'Bunny hop' : 'Ollie') : what === 'air' ? 'Air' : trickName(kind, anim) || what;
    const seen = c.repeats.get(name) ?? 0;
    c.repeats.set(name, seen + 1);
    c.names.push(name);
    if (c.names.length > 4) c.names.shift();
    const points = Math.max(1, Math.round(((POINTS[what] ?? 50) + extra) * Math.max(.25, 1 - seen * .25)));
    addPoints(c, points);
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
    clearLine(c);
    return total;
}
/** A fall: the combo is lost. */
export function loseCombo(c: Combo) { clearLine(c); c.special = 0; }

function clearLine(c: Combo) {
    c.names.length = 0; c.repeats.clear(); c.points = 0; c.mult = 0; c.quiet = 0;
}

/** One award per contact. Staying balanced adds points but never another multiplier. */
export function balancePoints(c: Combo, elapsed: number, dt: number, rate: number) {
    const n = Math.floor(elapsed * rate) - Math.floor((elapsed - dt) * rate);
    addPoints(c, n);
}

function addPoints(c: Combo, n: number) {
    c.points += n;
    c.special = Math.min(1, c.special + n / 900);
}

/** Spend only once a move has actually started, never on a buffered key. */
export function attempt(kind: BoardKind, a: Air, c: Combo, button: 'flip' | 'grab', side: number, ahead: number) {
    if (!startTrick(kind, a, button, side, ahead, c.special >= 1)) return false;
    if (a.trick === 'double' || a.trick === 'airwalk') c.special = 0;
    return true;
}

/** Settle the air once, whether the next contact is coping, rail or pavement. */
export function catchAir(kind: BoardKind, a: Air, c: Combo, contact: 'flat' | 'rail' | 'quarter', now: number) {
    const result = land(a);
    if (!result.clean) return false;
    if (contact === 'quarter') score(c, kind, 'air', a.height * 120, now);
    if (contact === 'flat' && !result.tricks.length && a.t > .3 && a.height > .15)
        score(c, kind, a.height > .8 ? 'air' : 'ollie', a.height * 100, now);
    for (const t of result.tricks) score(c, kind, t, 0, now);
    addPoints(c, Math.round(a.tweak * 130));
    return true;
}
