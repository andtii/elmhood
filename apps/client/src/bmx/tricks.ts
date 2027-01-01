// What a trick is worth, and how tricks make a combo: each new one raises what they all count for, landing one and
// beginning another soon enough keeps it alive, and a fall takes it away. Pure.
export type Trick = 'whip' | 'bar' | 'hands';
export const TRICKS: Record<Trick, { name: string; /** how long once round takes (s) */ time: number; points: number }> = {
    whip: { name: 'Tailwhip', time: 0.56, points: 400 }, bar: { name: 'Barspin', time: 0.44, points: 300 }, hands: { name: 'No-hander', time: 0.34, points: 250 },
};
/** How long after a landing the next trick still belongs to the same combo (s). */
export const LINK = 1.8;
export type Combo = { names: string[]; points: number; times: number; /** until it is counted in; only runs on the ground */ left: number };
export const newCombo = (): Combo => ({ names: [], points: 0, times: 0, left: 0 });
/** The same trick again in one combo is worth less each time. */
export function add(c: Combo, name: string, points: number): number {
    const same = c.names.filter((n) => n === name).length, p = Math.round((points / (1 + same)) / 10) * 10;
    c.names.push(name); c.points += p; c.times++; c.left = LINK; return p;
}
export const worth = (c: Combo) => Math.round(c.points * (1 + 0.5 * Math.max(0, c.times - 1)) / 10) * 10;
/** The jump's own names: how far it was spun and flipped (radians), and how long it was. */
export function flown(spin: number, flip: number, air: number): [string, number][] {
    const out: [string, number][] = [], half = Math.round(Math.abs(spin) / Math.PI), over = Math.round(Math.abs(flip) / (2 * Math.PI));
    if (over) out.push([`${over > 1 ? (over === 2 ? 'Dubbel ' : `${over} × `) : ''}${flip < 0 ? 'backflip' : 'frontflip'}`.replace(/^./, (c) => c.toUpperCase()), 600 * over * over]);
    if (half) out.push([`${half * 180}`, 120 * half * (1 + 0.25 * (half - 1))]);
    if (air > 1.1) out.push(['Stor luft', Math.round(air * 250)]);
    return out;
}
