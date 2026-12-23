// Swimming (docs/design/swim.md), the sums: when one swims, how fast, how cold it is, how far out one may be,
// and what the others are told. Pure, tested in rules.test.ts. The rule is the same at every water with a level.

/** Feet this far under the surface (m) when one floats: the head and shoulders are over it. */
export const FLOAT = 1.15;
/** Deeper than this the feet leave the bottom, and shallower than STAND they are on it again (m). */
export const DEEP = 1.15, STAND = 1.0;
/** Swimming and swimming fast (m/s); walking is 3. */
export const SWIM = 1.7, SWIM_FAST = 2.7;
/** Minimum depth for a dive. */
export const DIVE_AT = 1.5;
/** So far from where one can stand one may swim (m). */
export const REACH = 70;
/** Colder water than this is cold (°C), and after so long in it one swims ashore (s). */
export const COLD = 12, COLD_S = 12;

/** How warm a lake is on a date (YYYY-MM-DD): 2 °C in late January, 20 in late July. */
export function waterTemp(date: string): number {
    const day = (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${date.slice(0, 4)}-01-01T00:00:00Z`)) / 86_400_000;
    return Number.isFinite(day) ? 11 + 9 * Math.cos(((day - 204) / 365) * Math.PI * 2) : 20;
}

/** How much of the walking pace is left in water so deep (m): half of it at the chest. */
export const wadePace = (depth: number) => 1 - 0.5 * Math.min(1, Math.max(0, (depth - 0.05) / (DEEP - 0.05))) ** 1.6;

/** Whether one swims: `was` a moment ago, the water's `depth` and how far the feet are under its surface (`under`, m). */
export const swims = (was: boolean, depth: number, under: number) => (was ? depth > STAND : depth > DEEP && under > 0.3);

/** Part of the approach speed turns down with a dive. The same impact drives the splash. */
export const entrySpeed = (vy: number, across: number) => Math.hypot(Math.min(0, vy), 0.55 * across);

/** A full pull every 1.4 seconds. The crawl has two catches in the same time. */
export function strokePhase(seconds: number, playerId = 0): number {
    // A golden turn between successive IDs, so neighbours do not pull in unison.
    const turns = (seconds % 1.4) / 1.4 + (playerId * 0.61803398875) % 1;
    return (turns - Math.floor(turns)) * 2 * Math.PI;
}
export const crawl = (speed: number) => Math.min(1, Math.max(0, (speed - 1.9) / 0.55));

/** Linear resistance when coasting, pressure drag at speed. Implicit drag keeps a hard entry stable. */
export const drag = (speed: number) => 0.85 + 1.18 * speed;

/** Thrust along the requested direction per unit of stick speed. Cancel mean drag at cruising speed.
 *  Start promptly from rest even when the hands are returning. */
export function pull(want: number, speed: number, phase: number): number {
    const fast = crawl(want);
    const pulse = (1 - fast) * Math.sin(phase) - fast * Math.cos(2 * phase);
    return drag(want) * (1 + 0.57 * pulse * Math.min(1, speed));
}

/** The submerged volume grows until the body is completely under. Net lift then stays constant.
 *  On exit only gravity remains. Drag opposes both the plunge and the rise. */
export function buoyancy(vy: number, y: number, target: number, dt: number): number {
    const lift = Math.min(5.5, Math.max(-9.81, (target - y) * 23));
    return (vy + lift * dt) / (1 + dt * (2.9 + 0.46 * Math.abs(vy)));
}

/** The way (vx, vz) one may swim at (x, z), when `shore` is the nearest place to stand: at REACH from it, no farther out. */
export function within(x: number, z: number, vx: number, vz: number, shore: readonly [number, number] | null, reach = REACH, out: [number, number] = [0, 0]): [number, number] {
    out[0] = vx; out[1] = vz;
    if (!shore) return out;
    const dx = x - shore[0], dz = z - shore[1], d = Math.hypot(dx, dz);
    if (d < reach || d === 0) return out;
    const away = (vx * dx + vz * dz) / d;
    if (away > 0) { out[0] -= (dx / d) * away; out[1] -= (dz / d) * away; }
    return out;
}

/** What a swimmer does, as the others hear it (`anim`). */
export type SwimAnim = 'swim' | 'swim-float' | 'swim-under' | 'swim-dive' | 'swim-bomb';
export const isSwim = (anim: string) => anim.startsWith('swim');
/** In the water, not in the air over it. */
export const inWater = (anim: string) => isSwim(anim) && anim !== 'swim-dive' && anim !== 'swim-bomb';
