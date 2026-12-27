// Utegymmet, a training pass at the outdoor gym (docs/agents/86-utegym.md): four stations of a good twenty
// seconds, each played another way with the same three things to press (left, right, the big one). Pure, stepped at
// STEP, seeded; tested in game.test.ts. The page's half is state.ts, the figure's gym/pose.ts.
//   Räcket    press as the ring closes: one pull-up on the beat
//   Hänga     press the side whose hand slips
//   Plankan   hold left or right against what tips you
//   Burpees   hold the big one, let go on the green
import { rand } from '../games/seeded.ts';

/** One step of the rules (s). */
export const STEP = 1 / 60;
/** A station: what to do is shown, then it is played, then its stars (s). */
export const READY = 3.6, GO = 23, DONE = 1.9;
/** The last seconds of READY are counted down. */
export const COUNT = 3;

export type StationId = 'racket' | 'hang' | 'planka' | 'burpee';
/** `how`: what one does, in a few words; `stars`: the points for one, two and three stars. */
export type Station = { id: StationId; name: string; icon: string; how: string; stars: readonly [number, number, number] };
export const STATIONS: readonly Station[] = [
    { id: 'racket', name: 'Räcket', icon: '💪', how: 'Tryck när ringen når cirkeln', stars: [70, 140, 200] },
    { id: 'hang', name: 'Hänga kvar', icon: '✊', how: 'Tryck på sidan där handen glider', stars: [70, 140, 200] },
    { id: 'planka', name: 'Plankan', icon: '⚖️', how: 'Håll emot så att du inte välter', stars: [80, 145, 195] },
    { id: 'burpee', name: 'Burpees', icon: '🚀', how: 'Håll inne, släpp på grönt', stars: [60, 120, 165] },
];
/** A whole pass, from the first second to the last (s). */
export const PASS_S = STATIONS.length * (READY + GO + DONE);

/** The bar: how near the beat (s) is spot on and good, and how long before it a press still is a try at it. */
export const ON = 0.11, NEAR = 0.27, TRY = 0.5;
/** The ring begins to close so long before its beat (s). */
export const LEAD = 1;
/** When each pull-up's beat comes, from the station's start (s): a little closer each time. */
export const BEATS: readonly number[] = (() => {
    const out: number[] = [];
    for (let t = 1.2, gap = 1.35; t < GO - 0.4; t += gap, gap = Math.max(0.92, gap - 0.03)) out.push(t);
    return out;
})();

/** Hanging: this many slips before one falls, and so long until one hangs again (s). */
export const GRIPS = 3, UP_AGAIN = 1.8;
/** How long a hand slips before it lets go, and the rest between two, at the station's start and its end (s). */
export const SLIP = [1.45, 0.8] as const, REST = [0.9, 0.4] as const;

/** The plank: green within the first, still points within the second, over at 1. A second in each gives so many points. */
export const LEVEL = 0.3, TIPSY = 0.65, PER_S = [9, 2] as const, DOWN = 1.7;

/** Burpees: how long the meter takes to fill (s), first and last, and the green on it (0..1); past `MOST` one can hold no longer. */
export const FILL = [0.95, 0.62] as const, GREEN = [0.62, 0.86] as const, SOME = 0.36, MOST = 1.15;
/** How long a jump takes (s): right on, nearly, a hop. */
export const LEAP = [0.75, 0.62, 0.5] as const;

export type Pad = { left: boolean; right: boolean; act: boolean };
/** What happened in a step, for the sounds and the words on the screen. */
export type Say = {
    k: 'count' | 'go' | 'beat' | 'perfect' | 'good' | 'small' | 'miss' | 'slip' | 'fall' | 'up' | 'hold' | 'done' | 'over';
    pts?: number;
    /** count: 3, 2, 1; done: the stars; small, miss: why */
    n?: number;
    text?: string;
};
export type Phase = 'ready' | 'go' | 'done' | 'over';
export type Run = {
    seed: number;
    /** seconds in all */
    t: number;
    station: number;
    phase: Phase;
    /** seconds into this phase */
    clock: number;
    score: number;
    parts: number[];
    /** right ones in a row */
    streak: number;
    longest: number;
    says: Say[];
    was: Pad;
    // the bar
    beat: number;
    /** when the last pull-up began, from the station's start */
    pulled: number;
    reps: number;
    // hanging: which hand slips (−1 the left on the screen), for how long yet, of how long; seconds to the next
    slip: -1 | 0 | 1;
    left: number;
    of: number;
    grips: number;
    /** on the ground after a fall, seconds left (the plank too) */
    down: number;
    /** parts of a point not yet given */
    drip: number;
    // the plank: how far over (−1..1), how fast, what tips it and for how long yet, how long it has been level
    tilt: number;
    spin: number;
    push: number;
    pushFor: number;
    level: number;
    // burpees: the meter (0: not held), whether the button was let go since the last jump, the jump under way
    held: number;
    armed: boolean;
    leap: number;
    /** which of LEAP it is */
    size: number;
};

const NONE: Pad = { left: false, right: false, act: false };
const mix = (a: readonly [number, number], k: number) => a[0] + (a[1] - a[0]) * Math.min(1, Math.max(0, k));

export const newRun = (seed: number): Run => ({
    seed, t: 0, station: 0, phase: 'ready', clock: 0, score: 0, parts: STATIONS.map(() => 0), streak: 0, longest: 0, says: [], was: { ...NONE },
    beat: 0, pulled: -9, reps: 0, slip: 0, left: 0.9, of: 1, grips: GRIPS, down: 0, drip: 0, tilt: 0, spin: 0, push: 0, pushFor: 0.8, level: 0,
    held: 0, armed: false, leap: 0, size: 0,
});

/** The stars for `pts` at a station: 0..3. */
export const starsOf = (station: number, pts: number) => STATIONS[station]!.stars.filter((s) => pts >= s).length;
export const starsIn = (g: Pick<Run, 'parts'>) => g.parts.reduce((n, p, i) => n + starsOf(i, p), 0);
/** What the whole pass is called afterwards. */
export function verdict(stars: number): string {
    return stars >= 11 ? 'Utegymmets stjärna!' : stars >= 8 ? 'Vilket pass!' : stars >= 4 ? 'Bra kämpat!' : 'Bra början!';
}

function chance(g: Run): number {
    const [r, s] = rand(g.seed);
    g.seed = s;
    return r;
}
function give(g: Run, pts: number) { g.score += pts; g.parts[g.station]! += pts; }
/** A right one: its points, and a little more the longer the row. */
function hit(g: Run, k: 'perfect' | 'good', base: number) {
    g.streak++;
    g.longest = Math.max(g.longest, g.streak);
    const pts = base + Math.min(4, Math.floor(g.streak / 3));
    give(g, pts);
    g.says.push({ k, pts });
}
function miss(g: Run, text: string) { g.streak = 0; g.says.push({ k: 'miss', text }); }

function racket(g: Run, act: boolean) {
    const at = BEATS[g.beat];
    if (at === undefined) return;
    const off = g.clock - at;
    if (off >= 0 && off < STEP) g.says.push({ k: 'beat' });
    if (act && off > -TRY) {
        g.beat++;
        if (Math.abs(off) > NEAR) return miss(g, 'För tidigt');
        g.pulled = g.clock;
        g.reps++;
        return hit(g, Math.abs(off) <= ON ? 'perfect' : 'good', Math.abs(off) <= ON ? 10 : 6);
    }
    if (off > NEAR) { g.beat++; miss(g, 'För sent'); }
}

/** A second of something gives `n` points. */
function trickle(g: Run, n: number) {
    g.drip += n * STEP;
    if (g.drip >= 1) { g.drip--; give(g, 1); }
}

function hang(g: Run, left: boolean, right: boolean) {
    if (g.down > 0) {
        g.down -= STEP;
        if (g.down <= 0) { g.grips = GRIPS; g.slip = 0; g.left = 0.7; g.says.push({ k: 'up' }); }
        return;
    }
    const k = g.clock / GO;
    trickle(g, 1.5);
    g.left -= STEP;
    const lose = (text: string) => {
        g.slip = 0; g.left = mix(REST, k);
        g.grips--;
        if (g.grips > 0) return miss(g, text);
        g.streak = 0; g.down = UP_AGAIN;
        g.says.push({ k: 'fall', text: 'Hoppsan! Upp igen' });
    };
    if (!g.slip) {
        if (g.left > 0) return;
        g.slip = chance(g) < 0.5 ? -1 : 1;
        g.left = g.of = mix(SLIP, k);
        g.says.push({ k: 'slip' });
        return;
    }
    if (left || right) {
        if (left && right || (left ? -1 : 1) !== g.slip) return lose('Andra handen!');
        const quick = g.left > g.of * 0.5;
        g.slip = 0; g.left = mix(REST, k);
        return hit(g, quick ? 'perfect' : 'good', quick ? 6 : 4);
    }
    if (g.left <= 0) lose('Handen gled av');
}

function planka(g: Run, pad: Pad) {
    if (g.down > 0) {
        g.down -= STEP;
        if (g.down <= 0) { g.tilt = g.spin = g.push = 0; g.pushFor = 0.7; g.says.push({ k: 'up' }); }
        return;
    }
    const k = g.clock / GO, by = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
    g.pushFor -= STEP;
    if (g.pushFor <= 0) {
        // now to one side, now to the other, harder towards the end
        const side = chance(g) < 0.65 ? -Math.sign(g.push || 1) : Math.sign(g.push || 1);
        g.push = side * (0.55 + 0.35 * chance(g)) * (0.8 + 0.6 * k);
        g.pushFor = 0.9 + 0.9 * chance(g);
    }
    g.spin += (1.7 * g.tilt + g.push + 3 * by) * STEP;
    g.spin *= 1 - 1.9 * STEP;
    g.tilt += g.spin * STEP;
    const over = Math.abs(g.tilt);
    if (over >= 1) {
        g.tilt = Math.sign(g.tilt); g.spin = 0; g.streak = 0; g.level = 0; g.down = DOWN;
        g.says.push({ k: 'fall', text: 'Hoppsan! Upp igen' });
        return;
    }
    if (over < TIPSY) trickle(g, over < LEVEL ? PER_S[0] : PER_S[1]);
    g.level = over < LEVEL ? g.level + STEP : 0;
    if (g.level >= 3) { g.level = 0; hit(g, 'perfect', 5); }
}

function burpee(g: Run, pad: Pad) {
    if (g.leap > 0) { g.leap -= STEP; if (!pad.act) g.armed = true; return; }
    if (!pad.act && !g.held) { g.armed = true; return; }
    const k = g.clock / GO;
    const jump = (size: number) => { g.size = size; g.leap = LEAP[size]!; g.held = 0; };
    if (pad.act) {
        if (!g.armed && !g.held) return;
        if (!g.held) g.says.push({ k: 'hold' });
        g.armed = false;
        g.held += STEP / mix(FILL, k);
        if (g.held > MOST) { jump(2); g.streak = 0; give(g, 2); g.says.push({ k: 'small', pts: 2, text: 'Släpp lite tidigare' }); }
        return;
    }
    const at = g.held;
    g.armed = true;
    g.reps++;
    if (at >= GREEN[0] && at <= GREEN[1]) { jump(0); hit(g, 'perfect', 12); }
    else if (at >= SOME) { jump(1); hit(g, 'good', 7); }
    else { jump(2); g.streak = 0; give(g, 2); g.says.push({ k: 'small', pts: 2, text: 'Håll lite längre' }); }
}

/** Another station's things as they are when it begins. */
function clear(g: Run) {
    g.streak = 0; g.beat = 0; g.pulled = -9; g.slip = 0; g.left = 0.9; g.grips = GRIPS; g.down = 0; g.drip = 0;
    g.tilt = g.spin = g.push = 0; g.pushFor = 0.8; g.level = 0; g.held = 0; g.armed = false; g.leap = 0;
}

/** The pass one STEP on (in place), with what is held; what happened is in `says` until the next. */
export function step(g: Run, pad: Pad): Run {
    g.says.length = 0;
    if (g.phase === 'over') return g;
    const left = pad.left && !g.was.left, right = pad.right && !g.was.right, act = pad.act && !g.was.act;
    g.was.left = pad.left; g.was.right = pad.right; g.was.act = pad.act;
    const before = g.clock;
    g.t += STEP; g.clock += STEP;
    if (g.phase === 'ready') {
        for (let n = COUNT; n > 0; n--) { const at = READY - n * 0.8; if (before < at && g.clock >= at) g.says.push({ k: 'count', n }); }
        if (g.clock >= READY) { g.phase = 'go'; g.clock = 0; clear(g); g.armed = !pad.act; g.says.push({ k: 'go' }); }
    } else if (g.phase === 'go') {
        if (g.clock >= GO) {
            // (a jump just taken still counts, a held one doesn't)
            const pts = g.parts[g.station]!;
            clear(g);
            g.phase = 'done'; g.clock = 0;
            g.says.push({ k: 'done', n: starsOf(g.station, pts), pts });
            return g;
        }
        switch (STATIONS[g.station]!.id) {
            case 'racket': racket(g, act); break;
            case 'hang': hang(g, left, right); break;
            case 'planka': planka(g, pad); break;
            case 'burpee': burpee(g, pad); break;
        }
    } else if (g.clock >= DONE) {
        if (g.station === STATIONS.length - 1) { g.phase = 'over'; g.says.push({ k: 'over', n: starsIn(g) }); }
        else { g.station++; g.phase = 'ready'; g.clock = 0; }
    }
    return g;
}
