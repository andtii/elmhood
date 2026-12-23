// The town's own sounds, the parts that only need numbers (pure, tested): what is underfoot and
// what a step on it sounds like, when the church bell strikes, and how much traffic there is.
import type { GenTile, XZ } from '@elmhood/town-kit';
import type { Grain } from './engine.ts';
import { carry } from './mix.ts';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { segDist } from '../../../../packages/protocol/src/segment.ts';

// ---------- footsteps ----------

export type Surface = 'asphalt' | 'stone' | 'gravel' | 'grass' | 'forest' | 'snow';

const STONE = new Set(['paving_stones', 'sett', 'concrete', 'cobblestone', 'pebblestone', 'concrete:plates', 'metal', 'wood']);
const LOOSE = new Set(['gravel', 'fine_gravel', 'compacted', 'unpaved', 'dirt', 'ground', 'sand']);
const LOOSE_KIND = new Set(['path', 'track', 'bridleway']);
const HARD_AREA = new Set(['paved', 'parking', 'bus_station', 'pedestrian']);

function onLine(pts: XZ[], x: number, z: number, half: number): boolean {
    for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!;
        if (x < Math.min(ax, bx) - half || x > Math.max(ax, bx) + half || z < Math.min(az, bz) - half || z > Math.max(az, bz) + half) continue;
        if (segDist(x, z, pts[i]!, pts[i + 1]!) <= half) return true;
    }
    return false;
}

/** What is underfoot at (x, z) in a tile, with `snow` on the ground (0..1). */
export function surfaceAt(t: GenTile, x: number, z: number, snow = 0): Surface {
    for (const a of t.areas) if (a.kind === 'platform' && inRing(a.ring, x, z)) return 'stone'; // swept
    if (snow > 0.35) return 'snow';
    let road: Surface | null = null;
    for (const r of t.roads) {
        // the pavements beside a street are the street's too
        const half = r.width / 2 + (LOOSE_KIND.has(r.kind) || r.kind === 'footway' || r.kind === 'cycleway' ? 0.3 : 1.8);
        if (r.tunnel || !onLine(r.pts, x, z, half)) continue;
        const s: Surface = STONE.has(r.surface ?? '') ? 'stone' : LOOSE.has(r.surface ?? '') || (!r.surface && LOOSE_KIND.has(r.kind)) ? 'gravel' : 'asphalt';
        if (s !== 'gravel') return s;
        road = s;
    }
    if (road) return road;
    let out: Surface = 'grass';
    for (const a of t.areas) {
        const s: Surface | null = HARD_AREA.has(a.kind) ? (a.kind === 'pedestrian' ? 'stone' : 'asphalt') : a.kind === 'sand' ? 'gravel' : a.kind === 'forest' || a.kind === 'wood' ? 'forest' : null;
        if (!s || !inRing(a.ring, x, z) || a.holes?.some((h) => inRing(h, x, z))) continue;
        if (s !== 'forest') return s;
        out = s;
    }
    return out;
}

/** How long a stride is (m) at a speed (m/s): longer the faster. */
export const stride = (v: number) => 0.5 + 0.17 * v;

/** One step as puffs of noise; `r` makes each a little different, `wet` splashes. */
export function step(s: Surface, r: () => number, wet = 0): Grain[] {
    const k = 0.9 + r() * 0.2;
    const splash: Grain[] = wet > 0.5 && s !== 'snow' ? [{ t: 0.015, d: 0.09, f: 4200 * k, q: 0.8, g: 0.35 * wet }] : [];
    switch (s) {
        case 'asphalt': return [{ t: 0, d: 0.06, f: 190 * k, q: 0.7, g: 1.2, low: true }, { t: 0.005, d: 0.05, f: 1500 * k, q: 0.9, g: 0.5 }, ...splash];
        case 'stone': return [{ t: 0, d: 0.05, f: 240 * k, q: 0.7, g: 1, low: true }, { t: 0.004, d: 0.045, f: 2400 * k, q: 1.2, g: 0.7 }, ...splash];
        case 'gravel': return [0, 1, 2, 3].map((i) => ({ t: i * 0.028 + r() * 0.02, d: 0.05, f: (2600 + r() * 1800) * k, q: 1.1, g: 0.9 + r() * 0.6 })).concat(splash as never[]);
        case 'grass': return [{ t: 0, d: 0.14, f: 900 * k, q: 0.5, g: 0.8 }, { t: 0.02, d: 0.06, f: 160 * k, q: 0.7, g: 0.6, low: true }, ...splash];
        case 'forest': return [{ t: 0, d: 0.13, f: 1300 * k, q: 0.5, g: 0.8 }, ...(r() < 0.25 ? [{ t: 0.03 + r() * 0.05, d: 0.025, f: 3600 * k, q: 3, g: 1.1 }] : [])];
        case 'snow': return [0, 1, 2].map((i) => ({ t: i * 0.045, d: 0.07, f: (850 + 350 * i) * k, q: 1.6, g: 1.3 - 0.25 * i }));
    }
}

// ---------- the church bell ----------

export type Church = { name: string; x: number; z: number; reach: number; note: number };
/** The churches whose clocks strike the hour, each with a bell of its own: Älmhults kyrka (OSM
 *  w343321680). */
export const CHURCHES: Church[] = [
    { name: 'Älmhults kyrka', x: -492, z: -219, reach: 950, note: 311 },
];
/** The church whose bell is heard at (x, z), nearest first; null when none carries there. */
export function churchAt(x: number, z: number, list: Church[] = CHURCHES): { church: Church; d: number } | null {
    let best: { church: Church; d: number } | null = null;
    for (const church of list) {
        const d = Math.hypot(church.x - x, church.z - z);
        if (d < church.reach && (!best || d < best.d)) best = { church, d };
    }
    return best;
}
const STRIKE_EVERY = 2.4; // s

/** How many strokes the clock has begun since the hour, `sec` seconds past it (0 once a
 *  minute has passed); it strikes the hour (1..12) from 7 to 21, and sleeps at night. */
export function strokes(hour: number, sec: number): number {
    if (hour < 7 || hour > 21 || sec < 0 || sec >= 60) return 0;
    return Math.min(((hour + 11) % 12) + 1, 1 + Math.floor(sec / STRIKE_EVERY));
}

// ---------- traffic ----------

/** One car's share of the traffic hum, `d` metres off at `v` m/s. */
export const hum = (d: number, v: number) => carry(d, 260) * Math.min(1, v / 8) * 0.35;

/** How loud a car passing `d` metres away at `v` m/s is, and how bright (Hz): tyres hiss on a wet street. */
export const carSound = (d: number, v: number, wet = 0) => ({ gain: carry(d, 55) * (0.04 + 0.24 * Math.min(1, v / 16)) * (1 + 0.3 * wet), bright: 250 + v * (85 + 170 * wet) });
/** How far a rare car's engine carries (m). */
export const RARE_EAR = 110;
/** Its engine, `d` metres away at `v` m/s: a V8 rumbles standing still too, an electric one whines the faster it goes. */
export function rareSound(kind: 'v8' | 'whine' | 'putter', d: number, v: number): { gain: number; bright: number } {
    const c = carry(d, RARE_EAR), f = Math.min(1, v / 16);
    if (kind === 'whine') return { gain: c * 0.16 * f, bright: 500 + v * 90 };
    return kind === 'v8' ? { gain: c * (0.2 + 0.24 * f), bright: 170 + v * 26 } : { gain: c * (0.09 + 0.13 * f), bright: 320 + v * 45 };
}
/** A balloon's burner `d` m away, burning `fire` (0..1). */
export const BURNER_EAR = 320;
export const burnerSound = (d: number, fire: number) => carry(d, BURNER_EAR) * 0.42 * fire;
/** The jump plane's engine `d` m away: at full power while it climbs (`power` 0..1). */
export const PLANE_EAR = 1400;
export const planeSound = (d: number, power: number) => ({ gain: carry(d, PLANE_EAR) * (0.12 + 0.26 * power), bright: 260 + 520 * power });
/** How much is left of the town's sounds `up` m over it (the wind's own is not less). */
export const aloft = (up: number) => 1 / (1 + Math.max(0, up - 12) / 45);
/** A boat `d` m away at `v` m/s: its engine, and the wash along its hull. */
export const BOAT_EAR = 180;
export function boatSound(d: number, v: number): { gain: number; bright: number; wash: number; hiss: number } {
    const c = carry(d, BOAT_EAR), f = Math.min(1, v / 18);
    return { gain: c * (0.08 + 0.12 * f), bright: 180 + 550 * Math.sqrt(f), wash: c * 0.14 * f, hiss: 650 + 2450 * f };
}
/** The same for a train at `v` m/s: standing, its fans. */
/** How far off a mower is heard, and a rake, a broom or a shovel (m). */
export const MOWER_EAR = 95, TOOL_EAR = 32;
/** A garden mower's engine; it goes harder in the grass (`works`) than on its way. */
export const mowerSound = (d: number, works: boolean) => ({ gain: carry(d, MOWER_EAR) * (works ? 0.2 : 0.13), bright: works ? 900 : 620 });
/** One stroke with a tool as puffs of noise; `r` makes each a little different. */
export function toolStroke(work: 'rake' | 'broom' | 'shovel', r: () => number): Grain[] {
    const w = 0.85 + 0.3 * r();
    // the shovel: in under the snow over the stones, and the soft heap as it lands
    if (work === 'shovel') return [{ t: 0, d: 0.75 * w, f: 2300 * w, q: 0.8, g: 0.5 }, { t: 0.05, d: 0.6, f: 700, q: 0.6, g: 0.35 }, { t: 2.05, d: 0.28, f: 420 * w, q: 0.5, g: 0.55, low: true }];
    if (work === 'broom') return [{ t: 0, d: 0.85 * w, f: 3300 * w, q: 0.5, g: 0.42 }];
    // the rake: its teeth, one after the other, in grass and leaves
    return [{ t: 0, d: 0.9 * w, f: 2500 * w, q: 0.6, g: 0.3 }, ...[0.1, 0.27, 0.45, 0.6].map((t) => ({ t: t * w, d: 0.09, f: 4200 * (0.8 + 0.4 * r()), q: 1.6, g: 0.3 }))];
}
export const trainSound = (d: number, v: number) => ({ gain: carry(d, 260) * (0.1 + 0.5 * Math.min(1, v / 30)), bright: 300 + v * 70 });

/** Is a train braking for a stop at `t`: in a moving phase that ends where it stands? Älmhult's,
 *  a town's on the line, or any stop of its run on the line (trains/line.ts adds those phases). */
export function braking(phases: readonly { from: number; to: number; stand?: boolean }[], t: number): boolean {
    const ph = phases.find((p) => t >= p.from && t < p.to);
    if (!ph || ph.stand) return false;
    return phases.some((q) => q.stand && Math.abs(q.from - ph.to) < 50);
}
