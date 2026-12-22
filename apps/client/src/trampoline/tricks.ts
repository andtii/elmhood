// The tricks on a trampoline: what others hear of them (a player's `anim`), how long each takes and how far round
// it goes, for the bouncing (bounce.ts) and for the figure that does them (kuller/animate.ts). Pure, tested.

export type Trick = 'front' | 'back' | 'left' | 'right';

/** A player's `anim` while they bounce: just bouncing, or in a trick. */
export const BOUNCE_ANIM = 'tramp';
export const animOf = (t: Trick | null) => (t ? `${BOUNCE_ANIM}-${t}` : BOUNCE_ANIM);
export const isBounce = (anim: string) => anim.startsWith(BOUNCE_ANIM);

type Turn = { name: string; /** round the figure's own axis: over (x) or on the spot (y) */ axis: 'x' | 'y'; /** the way round */ way: 1 | -1; /** s for one turn */ time: number };
export const TRICKS: Record<Trick, Turn> = {
    front: { name: 'Framåtvolt', axis: 'x', way: -1, time: 0.62 },
    back: { name: 'Bakåtvolt', axis: 'x', way: 1, time: 0.62 },
    left: { name: 'Snurr', axis: 'y', way: 1, time: 0.5 },
    right: { name: 'Snurr', axis: 'y', way: -1, time: 0.5 },
};
/** The anim says it no longer this long (s) before the turn is done, so nobody who hears of it late starts another. */
export const TOLD_EARLY = 0.16;

export const trickOf = (anim: string): Trick | null => {
    // (on water skis the same ones: waterski/ski.ts)
    const t = anim.slice(anim.indexOf('-') + 1);
    return (isBounce(anim) || anim.startsWith('wski-')) && Object.hasOwn(TRICKS, t) ? t as Trick : null;
};

/** How far round (0..1) after `t` s of `time`: off gently, and gently in. */
export const roundAt = (t: number, time: number) => { const u = Math.max(0, Math.min(1, t / time)); return u + (u * u * (3 - 2 * u) - u) * 0.6; };

/** The trick the keys or the stick ask for (each -1..1), on a trampoline and on water skis: up and down a somersault, sideways a
 *  spin, by which is pushed the most; null when neither is pushed far enough. */
export function stickTrick(ahead: number, side: number, far = 0.45): Trick | null {
    if (Math.max(Math.abs(ahead), Math.abs(side)) < far) return null;
    return Math.abs(ahead) >= Math.abs(side) ? (ahead > 0 ? 'front' : 'back') : side < 0 ? 'left' : 'right';
}

/** What a figure turns: it finishes the turn it is in whatever is told meanwhile, and goes on into the next while the anim still says so. */
export class Turning {
    private trick: Trick | null = null;
    private t = 0;
    /** Radians over (x) and round (y) now, and how tucked the figure is (0..1). */
    readonly now = { x: 0, y: 0, tuck: 0 };

    update(dt: number, anim: string) {
        const asked = trickOf(anim), n = this.now;
        if (!this.trick) { this.trick = asked; this.t = 0; }
        else {
            this.t += dt;
            const { time } = TRICKS[this.trick];
            if (this.t >= time) { this.t = asked ? this.t - time : 0; this.trick = asked; }
        }
        n.x = n.y = n.tuck = 0;
        if (!this.trick) return n;
        const { axis, way, time } = TRICKS[this.trick], u = roundAt(this.t, time);
        n[axis] = way * u * Math.PI * 2;
        n.tuck = axis === 'x' ? Math.sin(Math.min(1, this.t / time) * Math.PI) : 0;
        return n;
    }
}
