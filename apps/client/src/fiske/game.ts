// Fishing off a jetty (Fiske.tsx, FiskeHud.tsx): one round of a minute, pure and seeded, tested in
// game.test.ts. The float lies still, a fish nibbles (small bobs), then bites: the float goes under,
// and pulling then (Dra!) lands it. Pulling too early scares it off; waiting too long lets it go.

/** A round lasts this long (s). */
export const ROUND_S = 60;
/** The fish in Möckeln, how much each is worth, how often it bites (weights), and how long it keeps
 *  the float under (s): the bigger, the quicker. */
export const FISH = [
    { id: 'mort', name: 'Mört', pts: 10, w: 55, under: 1.1 },
    { id: 'abborre', name: 'Abborre', pts: 25, w: 35, under: 0.85 },
    { id: 'gadda', name: 'Gädda', pts: 80, w: 10, under: 0.65 },
] as const;
export type FishId = (typeof FISH)[number]['id'];

/** How long each wait is (s): the float lying still before a nibble, the nibbles, a fish shown, a
 *  fish scared or gone. */
export const WAIT = { min: 1.5, max: 4 }, NIBBLE = { min: 0.6, max: 1.4 }, SHOW = 1.2, AWAY = 1.2;

export type Phase = 'wait' | 'nibble' | 'bite' | 'caught' | 'scared' | 'gone' | 'over';
export type Round = {
    seed: number;
    /** seconds played */
    t: number;
    phase: Phase;
    /** seconds left of this phase */
    left: number;
    /** the fish on the hook (nibbling, biting, just caught) */
    fish: FishId | null;
    score: number;
    caught: number;
    /** the best fish caught this round */
    best: FishId | null;
};

/** A seeded random number in [0, 1), and the next seed (mulberry32). */
export function rand(seed: number): [number, number] {
    const s = (seed + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return [((x ^ (x >>> 14)) >>> 0) / 4294967296, s];
}
const between = (r: number, a: { min: number; max: number }) => a.min + r * (a.max - a.min);
/** The fish for a random number in [0, 1), by the weights. */
export function fishFor(r: number): FishId {
    const all = FISH.reduce((s, f) => s + f.w, 0);
    let k = r * all;
    for (const f of FISH) { if (k < f.w) return f.id; k -= f.w; }
    return FISH[0].id;
}
export const fishOf = (id: FishId) => FISH.find((f) => f.id === id)!;

/** A new round, the float just cast. */
export function newRound(seed: number): Round {
    const [r, s] = rand(seed);
    return { seed: s, t: 0, phase: 'wait', left: between(r, WAIT), fish: null, score: 0, caught: 0, best: null };
}

function waitAgain(g: Round): Round {
    const [r, s] = rand(g.seed);
    return { ...g, seed: s, phase: 'wait', left: between(r, WAIT), fish: null };
}

/** The round `dt` seconds on; `pull`: the player pulled (Dra!) in this step. */
export function step(g: Round, dt: number, pull: boolean): Round {
    if (g.phase === 'over') return g;
    let n: Round = { ...g, t: g.t + dt, left: g.left - dt };
    if (pull) {
        if (n.phase === 'bite') {
            const f = fishOf(n.fish!);
            const best = !n.best || f.pts > fishOf(n.best).pts ? f.id : n.best;
            n = { ...n, phase: 'caught', left: SHOW, score: n.score + f.pts, caught: n.caught + 1, best };
        } else if (n.phase === 'wait' || n.phase === 'nibble') {
            n = { ...n, phase: 'scared', left: AWAY, fish: null };
        }
    }
    // the minute is up: a fish being shown still counts, one on the way doesn't
    if (n.t >= ROUND_S) return { ...n, t: ROUND_S, phase: 'over', left: 0 };
    if (n.left > 0) return n;
    switch (n.phase) {
        case 'wait': {
            const [r1, s1] = rand(n.seed), [r2, s2] = rand(s1);
            return { ...n, seed: s2, phase: 'nibble', left: between(r1, NIBBLE), fish: fishFor(r2) };
        }
        case 'nibble': return { ...n, phase: 'bite', left: fishOf(n.fish!).under };
        case 'bite': return { ...n, phase: 'gone', left: AWAY, fish: null };
        default: return waitAgain(n);
    }
}

/** How far the float is pulled down (m) at `t` (s, any clock), in this phase: still but for a ripple,
 *  small bobs while a fish nibbles, under while it bites. */
export function floatDip(g: Pick<Round, 'phase'>, t: number): number {
    switch (g.phase) {
        case 'nibble': return Math.max(0, Math.sin(t * 17)) * 0.06;
        case 'bite': return 0.22;
        default: return 0.012 * Math.sin(t * 2.1);
    }
}

/** What the screen says now. */
export function line(g: Round): string {
    switch (g.phase) {
        case 'wait': return 'Vänta på napp…';
        case 'nibble': return 'Något nafsar…';
        case 'bite': return 'NAPP! Dra!';
        case 'caught': return `${fishOf(g.fish!).name}! +${fishOf(g.fish!).pts}`;
        case 'scared': return 'För tidigt: fisken simmade iväg.';
        case 'gone': return 'För sent: fisken slapp loss.';
        case 'over': return g.caught ? `Tiden är slut: ${g.caught} ${g.caught === 1 ? 'fisk' : 'fiskar'}, ${g.score} poäng.` : 'Tiden är slut: inget napp den här gången.';
    }
}
