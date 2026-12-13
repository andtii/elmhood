// The lit tracks (elljusspår) and what being on one means (pure, tested in track.test.ts).
// In summer you jog on it, with a headband, out of breath; at +2 °C and colder it is a groomed ski
// track and you ski. Nothing is sent: every client sees a player on a track from where the player
// is and the shared weather (`anim` 'jog' or 'ski' goes out with the snapshots as any other).
import data from '../../../../town/elljus.gen.json';

export type Track = { id: string; name: string; len: number; pts: number[] };

/** Within this (m) of a track's middle you are on it. */
export const ON = 3.2;
/** At this temperature (°C) and colder a track is a ski track; it thaws back above THAW. */
export const SKI_AT = 2, THAW = 2.5;
/** The speeds (m/s): jogging, and skiing with Shift. Walking is 3, running 7 (player/Player.tsx). */
export const JOG = 3.6, SKI = 4.6, SKI_FAST = 7.5;

export const TRACKS: Track[] = (data as { tracks: Track[] }).tracks;

export type Near = { track: Track; d: number; i: number; t: number; x: number; z: number; ux: number; uz: number; along: number };

/** The nearest point of any track to (x, z): its segment `i`, how far along it (`t` 0..1, `along` m
 *  from the start), the direction it runs there (`ux`, `uz`) and the distance `d`. */
export function nearest(x: number, z: number, tracks = TRACKS): Near | null {
    let best: Near | null = null;
    for (const track of tracks) {
        const p = track.pts;
        let along = 0;
        for (let i = 0; i + 3 < p.length; i += 2) {
            const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, l2 = dx * dx + dz * dz, l = Math.sqrt(l2);
            if (l2 > 0) {
                const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
                const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
                if (!best || d < best.d) best = { track, d, i: i / 2, t, x: px, z: pz, ux: dx / l, uz: dz / l, along: along + l * t };
            }
            along += l;
        }
    }
    return best;
}

/** Whether the tracks are ski tracks: from SKI_AT down, until it is warmer than THAW (so a
 *  temperature hovering at +2 doesn't flick them to and fro). */
export function skiWeather(temp: number, was: boolean): boolean {
    return was ? temp <= THAW : temp <= SKI_AT;
}

export type Mode = '' | 'jog' | 'ski';

/** What a player at (x, z) does there: on a track they jog, or ski in winter; elsewhere nothing. */
export function modeAt(x: number, z: number, winter: boolean, tracks = TRACKS): Mode {
    const n = nearest(x, z, tracks);
    return n && n.d <= ON ? (winter ? 'ski' : 'jog') : '';
}

/** How fast (m/s) a player wants to go: jogging instead of walking on a track, skiing faster than
 *  walking; running stays running. */
export function speedFor(mode: Mode, run: boolean, walk: number, runSpeed: number): number {
    if (mode === 'jog') return run ? runSpeed : JOG;
    if (mode === 'ski') return run ? SKI_FAST : SKI;
    return run ? runSpeed : walk;
}

/** Skis glide: the push you give (`ahead`, -1..1) builds up and dies away slowly, so letting go of
 *  W glides on for a few seconds. Returns the new glide (what the motor gets in place of `ahead`). */
export function glide(cur: number, ahead: number, dt: number): number {
    const rate = Math.abs(ahead) > Math.abs(cur) || Math.sign(ahead) !== Math.sign(cur) && ahead !== 0 ? 1.6 : 0.45;
    return cur + (ahead - cur) * Math.min(1, dt * rate);
}

/** Points along a track every `step` metres (lamps, markers): x, z and the direction there. */
export function every(track: Track, step: number, from = step / 2): { x: number; z: number; ux: number; uz: number; along: number }[] {
    const p = track.pts, out: { x: number; z: number; ux: number; uz: number; along: number }[] = [];
    let along = 0, next = from;
    for (let i = 0; i + 3 < p.length; i += 2) {
        const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, l = Math.hypot(dx, dz);
        while (l > 0 && next <= along + l) {
            const t = (next - along) / l;
            out.push({ x: ax + dx * t, z: az + dz * t, ux: dx / l, uz: dz / l, along: next });
            next += step;
        }
        along += l;
    }
    return out;
}
