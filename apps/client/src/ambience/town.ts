// The town's own sounds, the parts that only need numbers (pure, tested): what is underfoot and
// what a step on it sounds like, when the church bell strikes, what the station announces, and how
// much traffic there is.
import type { GenTile, XZ } from '@elmhood/town-kit';
import type { TrainCall } from '@elmhood/protocol';
import type { Grain } from './engine.ts';
import { carry } from './mix.ts';

// ---------- footsteps ----------

export type Surface = 'asphalt' | 'stone' | 'gravel' | 'grass' | 'forest' | 'snow';

const STONE = new Set(['paving_stones', 'sett', 'concrete', 'cobblestone', 'pebblestone', 'concrete:plates', 'metal', 'wood']);
const LOOSE = new Set(['gravel', 'fine_gravel', 'compacted', 'unpaved', 'dirt', 'ground', 'sand']);
const LOOSE_KIND = new Set(['path', 'track', 'bridleway']);
const HARD_AREA = new Set(['paved', 'parking', 'bus_station', 'pedestrian']);

function inRing(ring: XZ[], x: number, z: number): boolean {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, az] = ring[j]!, [bx, bz] = ring[i]!;
        if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    }
    return inside;
}

function onLine(pts: XZ[], x: number, z: number, half: number): boolean {
    for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!;
        if (x < Math.min(ax, bx) - half || x > Math.max(ax, bx) + half || z < Math.min(az, bz) - half || z > Math.max(az, bz) + half) continue;
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
        const u = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
        if (Math.hypot(x - ax - u * dx, z - az - u * dz) <= half) return true;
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

/** Älmhults kyrka (OSM w343321680). */
export const CHURCH = { x: -492, z: -219, reach: 950, note: 311 };
const STRIKE_EVERY = 2.4; // s

/** How many strokes the clock has begun since the hour, `sec` seconds past it (0 once a
 *  minute has passed); it strikes the hour (1..12) from 7 to 21, and sleeps at night. */
export function strokes(hour: number, sec: number): number {
    if (hour < 7 || hour > 21 || sec < 0 || sec >= 60) return 0;
    return Math.min(((hour + 11) % 12) + 1, 1 + Math.floor(sec / STRIKE_EVERY));
}

// ---------- the station's loudspeakers ----------

/** ms before a train comes that it is announced. */
export const BEFORE = 75_000;
/** How late (ms) an announcement may still start. */
const LATE = 8_000;

/** "Malmö C" -> "malmo": the name of a destination's clip (clips/mot-malmo.mp3). */
export function slug(name: string): string {
    return name.toLowerCase().replace(/\s+(c|h|central|centralstation)$/, '').replace(/[åä]/g, 'a').replace(/ö/g, 'o').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** The clips that announce a train (names without .mp3), of those there are; null: nothing to say. */
export function announcement(c: TrainCall, has: (clip: string) => boolean): string[] | null {
    if (c.canceled) return null;
    if (c.pass || c.kind === 'freight') return ['passerar'];
    if (c.arr == null || !has(`spar-${c.track}`)) return null;
    const to = `mot-${slug(c.to)}`;
    return [has(to) ? to : 'ett-tag', `spar-${c.track}`];
}

/** When a train comes: by its GPS, the latest estimate, or the timetable. */
export const comesAt = (c: TrainCall) => c.arrGps ?? c.arrEst ?? c.arr ?? c.depEst ?? c.dep ?? 0;

/** The train to announce now, if any, of those not yet in `said` (adds it). */
export function toAnnounce(trains: TrainCall[], now: number, said: Set<string>): TrainCall | null {
    for (const c of trains) {
        const at = comesAt(c) - BEFORE;
        if (!(now >= at && now < at + LATE) || said.has(c.id)) continue;
        said.add(c.id);
        return c;
    }
    return null;
}

// ---------- traffic ----------

/** One car's share of the traffic hum, `d` metres off at `v` m/s. */
export const hum = (d: number, v: number) => carry(d, 260) * Math.min(1, v / 8) * 0.35;

/** How loud a car passing `d` metres away at `v` m/s is, and how bright (Hz): tyres hiss on a wet street. */
export const carSound = (d: number, v: number, wet = 0) => ({ gain: carry(d, 55) * (0.04 + 0.24 * Math.min(1, v / 16)) * (1 + 0.3 * wet), bright: 250 + v * (85 + 170 * wet) });
/** The same for a train at `v` m/s: standing, its fans. */
export const trainSound = (d: number, v: number) => ({ gain: carry(d, 260) * (0.1 + 0.5 * Math.min(1, v / 30)), bright: 300 + v * 70 });
