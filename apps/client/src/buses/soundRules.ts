// When a bus makes which sound (pure, tested in soundRules.test.ts): the engine's revs through its
// gears, and the moments of a stop: brakes squealing as it comes to a halt, the air let out once it
// stands, the body kneeling to the kerb, the doors' chime and hiss, the indicator as it pulls out
// and turns, the next stop said once it is under way. sound.ts plays them.

/** An automatic gearbox's upshifts (m/s) and the revs (rpm) it idles at and shifts at. */
const SHIFTS = [0, 4, 8.5, 14, 21];
export const IDLE = 650, TOP = 1900;

/** The engine's revs at speed v (m/s), pulling (`load` 0..1, from how hard it speeds up). */
export function revs(v: number, accel: number): { rpm: number; load: number; gear: number } {
    const load = Math.max(0, Math.min(1, 0.25 + accel * 0.8));
    if (v < 0.3) return { rpm: IDLE, load: Math.min(load, 0.3), gear: 0 };
    let g = 1;
    while (g < SHIFTS.length - 1 && v > SHIFTS[g]!) g++;
    const lo = SHIFTS[g - 1]!, hi = SHIFTS[g]!, u = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
    // each gear from just over idle to near the top; the last gear only cruises
    const rpm = g === SHIFTS.length - 1 ? 1100 + 500 * u : 900 + (TOP - 900) * u;
    return { rpm, load, gear: g };
}

/** What a bus is doing at a moment, as the sounds care. */
export type BusState = { v: number; standing: boolean; open: number; yaw: number; t: number };

export type BusEvent = 'squeal' | 'air' | 'kneel' | 'open' | 'chime' | 'close' | 'rise' | 'leave';

/** What happened between two moments of one bus (`a` before `b`). */
export function busEvents(a: BusState, b: BusState): BusEvent[] {
    const out: BusEvent[] = [];
    // braking hard at the end: the brakes squeal as it slows through walking pace
    if (a.v > 1.6 && b.v <= 1.6 && b.v < a.v && b.v > 0.05) out.push('squeal');
    if (!a.standing && b.standing) out.push('air', 'kneel');
    if (a.open < 0.05 && b.open >= 0.05 && b.open > a.open) out.push('open');
    // the doors start to close: the chime, the hiss, and it rises off its knees
    if (a.open > 0.95 && b.open <= 0.95 && b.open < a.open) out.push('chime', 'close', 'rise');
    if (a.standing && !b.standing) out.push('leave');
    return out;
}

/** Is the indicator on: pulling out (the first `PULL` s after leaving a stop), or turning at a junction (slowly, turning hard)? */
export const PULL = 5;
export function blinking(sinceLeft: number, v: number, yawRate: number): boolean {
    return sinceLeft < PULL || (v < 8 && v > 0.5 && Math.abs(yawRate) > 0.12);
}

/** Which side: -1 left, 1 right (pulling out from the kerb on the right is to the left). */
export function blinkSide(sinceLeft: number, yawRate: number): -1 | 1 {
    if (sinceLeft < PULL) return -1;
    // rotation.y grows turning left
    return yawRate > 0 ? -1 : 1;
}

/** What the voice says as the bus leaves a stop: the next one, or that this is the end. */
export function announcement(next: string): string {
    return next.startsWith('Nästa: ') ? `Nästa hållplats: ${next.slice(7).replace(' · Slutstation', '')}` : '';
}
