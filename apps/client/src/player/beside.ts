// Beside whoever stands there already, never in them: on a trampoline's mat, just within a door. Every page works it out for
// its own player from what the others' states say, and nothing more is sent. Pure, tested.
export type Place = { x: number; z: number };
export type Other = Place & { /** when both came at once, this one stays where they are */ first: boolean };

/** How far from the nearest of them `p` is (m). */
export const room = (p: Place, others: readonly Place[]) => others.reduce((s, o) => Math.min(s, Math.hypot(o.x - p.x, o.z - p.z)), Infinity);

/** The first of `places` that is `apart` from all of them, else the one with most room; null: there are none. */
export function choose(places: Iterable<Place>, others: readonly Place[], apart: number): Place | null {
    let best: Place | null = null, most = -1;
    for (const p of places) {
        const f = room(p, others);
        if (f >= apart) return p;
        if (f > most) { most = f; best = p; }
    }
    return best;
}
/** Where one goes who stands in somebody that was first (two came in the same moment), `to` choosing the place; null: one stays.
 *  Where it is full nobody goes from place to place for a little more room. */
export function giveWay(p: Place, others: readonly Other[], apart: number, to: () => Place): Place | null {
    if (room(p, others.filter((o) => o.first)) >= apart * 0.9) return null;
    const q = to();
    return room(q, others) > room(p, others) + 0.1 ? q : null;
}
/** The places round (x, z), ring by ring, each from the way `a` (0: along x, a quarter turn: along z) and out to both sides. */
export function* rings(x: number, z: number, a: number, radii: readonly number[]): Generator<Place> {
    for (const r of radii) for (let k = 0; k < 16; k++) {
        const t = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
        yield { x: x + Math.cos(t) * r, z: z + Math.sin(t) * r };
    }
}

/** Two just in through a door stand this far apart (m): a figure's width. */
export const APART = 0.7;
/** The place for whoever comes in at `at`: there, or beside those who stand there, towards `to` (the middle of the floor) first; `ok`: one can stand there. */
export function beside(at: Place, to: Place, others: readonly Place[], ok: (p: Place) => boolean): Place {
    if (room(at, others) >= APART) return at;
    const free = [at, ...rings(at.x, at.z, Math.atan2(to.z - at.z, to.x - at.x), [APART + 0.02, 1.1, 1.5])].filter((p) => p === at || ok(p));
    return choose(free, others, APART)!;
}

/** So long after coming in (s) one still gives way to somebody who came in the same moment: their state is on its way. */
const JUST = 1.5;
/** Whoever has just come in: until they walk. */
export class JustIn {
    private left = 0;
    start() { this.left = JUST; }
    /** A tick of it, standing at `at`: where to give way to, null: stay. */
    tick(dt: number, walks: boolean, at: Place, to: Place, others: () => readonly Other[], ok: (p: Place) => boolean): Place | null {
        if (this.left <= 0) return null;
        this.left = walks ? 0 : this.left - dt;
        if (this.left <= 0) return null;
        const o = others();
        return giveWay(at, o, APART, () => beside(at, to, o, ok));
    }
}
