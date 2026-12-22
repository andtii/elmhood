import { BK_AIM_ZONE, bkIdealPower, bkPerfect, type BkCue, type BkShot } from '@elmhood/protocol';

/** A distance-specific release window. The actual result always comes from the card. */
export function releaseHint(c: BkCue): string {
    if (Math.abs(c.aim) >= BK_AIM_ZONE) return c.aim < 0 ? 'Mer åt höger' : 'Mer åt vänster';
    if (bkPerfect(c.spot, c.power)) return 'Bra släpp';
    return c.power < bkIdealPower(c.spot) ? 'Mer kraft' : 'Mindre kraft';
}

export function shotWord(s: BkShot): string {
    if (!s.made) return 'Miss · ' + releaseHint(s.cue);
    const word = s.swish ? 'Swish!' : s.bank ? 'Via plankan!' : 'Korg!';
    return word + ' +' + s.pts;
}

/** One full upstroke in 900 ms. Use the actual release time even between frames. */
export function meter(elapsed: number) {
    const cycle = Math.max(0, elapsed) / 900 % 2;
    return Math.min(cycle, 2 - cycle);
}
