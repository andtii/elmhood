// The foot that pushes a board or a kick scooter on (pure, tested): put down beside the front one, swept
// back along the ground as the board rolls on past it, and lifted forward again.

/** How far back the foot is, 0 (beside the front one) .. 1 (trailing), and how high over the ground (m). */
export type Kick = { back: number; lift: number };

/** The foot at `turn` (radians, a kick is one whole turn). The first half is on the ground. */
export function kickAt(turn: number, out: Kick): Kick {
    const a = turn - Math.floor(turn / (2 * Math.PI)) * 2 * Math.PI;
    out.back = 0.5 - 0.5 * Math.cos(a);
    out.lift = a > Math.PI ? 0.1 * Math.sin(a - Math.PI) : 0;
    return out;
}
