// The names over the others in Live (game.ts), kept apart: the nearest one's stands over its rider, and a name that would
// lie on one already placed goes up over it. Pure.

/** A name: `x`, `y`: where it stands by itself (px, its lower middle), `d`: how far off its rider is (m), `w`, `h`: its size. */
export type Name = { id: number; x: number; y: number; d: number; w: number; h: number; /** px over its own place, as drawn */ up: number; /** px over its own place, where it is going; what is left of the way there, and how fast that goes */ want: number; left: number; v: number; /** no room for it on the page */ out: boolean; /** those it was put over */ over: Set<number> };
export const newName = (id: number): Name => ({ id, x: 0, y: 0, d: 0, w: 0, h: 0, up: 0, want: NaN, left: 0, v: 0, out: false, over: new Set() });

/** Air between two names; one that went over another stays there until it is `ASIDE` clear of it, or has its own place `BELOW` under it. */
const GAP_X = 8, GAP_Y = 3, ASIDE = 30, BELOW = 80;
/** Who stands lower changes only when the farther one has come so much nearer (m, and a part of the way). */
const SLACK = 5, PART = 0.12;
/** A want that changes by more than `LEAP` px at once is gone to softly (`SOFT`: 1/s); what is less is followed as it is. */
const LEAP = 3, SOFT = 15;
/** No name is lifted higher than this from the page's top, and one that had no room needs so much more to come back (px). */
const TOP = 8, BACK = 24;

/** Gives each its `up` and `out`, `dt` s after the last time. `names` is the caller's, in the order it was left in. */
export function apart(names: Name[], dt: number): void {
    for (let i = 1; i < names.length; i++) for (let k = i; k > 0; k--) { const a = names[k - 1]!, b = names[k]!; if (b.d >= a.d - SLACK - a.d * PART) break; names[k - 1] = b; names[k] = a; }
    const put: { n: Name; y: number }[] = [];
    for (const n of names) {
        let y = n.y; const over = new Set<number>();
        for (let again = true; again;) {
            again = false;
            for (const p of put) {
                if (over.has(p.n.id)) continue;
                const was = n.over.has(p.n.id), wide = (n.w + p.n.w) / 2 + GAP_X + (was ? ASIDE : 0);
                if (Math.abs(n.x - p.n.x) >= wide || y <= p.y - p.n.h - GAP_Y || y - n.h >= p.y + (was ? BELOW : GAP_Y)) continue;
                y = p.y - p.n.h - GAP_Y; over.add(p.n.id); again = true;
            }
        }
        n.over = over; n.out = y < n.y && y - n.h < TOP + (n.out ? BACK : 0);
        if (n.out) continue; // (it is in nobody's way, and stays where it was while it fades)
        put.push({ n, y }); const want = n.y - y; if (Math.abs(want - n.want) > LEAP) n.left += n.want - want;
        const a = n.v + SOFT * n.left, k = Math.exp(-SOFT * dt); n.left = (n.left + a * dt) * k; n.v = (n.v - SOFT * a * dt) * k; // (a spring without swing)
        n.want = want; n.up = want + n.left;
    }
}
