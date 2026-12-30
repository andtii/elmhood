// Where things stand on the beach round the bodega (a player's wish: a hut of palm leaves, a man at a synth who seems to play the
// song, sun loungers to sit in): u metres east and v metres south of the beach's middle, as place.ts has it. Pure, tested.
import type { NamedSeat } from '../seats/types.ts';
import { MID } from './place.ts';

type Spot = { u: number; v: number; yaw: number };
/** The hut, its counter to whoever comes: its own +z is its front. Half its width and depth. */
export const BODEGA = { u: -13.5, v: 10, yaw: 0.5, w: 2.2, d: 1.5 } as const;
/** From the hut's own frame to the beach's. */
export const fromHut = (x: number, z: number) => ({ u: BODEGA.u + x * Math.cos(BODEGA.yaw) + z * Math.sin(BODEGA.yaw), v: BODEGA.v - x * Math.sin(BODEGA.yaw) + z * Math.cos(BODEGA.yaw) });
/** The man at the synth, beside the counter; he looks (yaw as a player's) at whoever comes out on the beach. */
export const PLAYER: Spot = { ...fromHut(4.1, 1.5), yaw: 3.45 };
/** The stools at the counter: the sitter faces it. */
export const STOOLS: readonly Spot[] = [-1.25, 0, 1.25].map((x) => ({ ...fromHut(x, BODEGA.d + 0.75), yaw: BODEGA.yaw }));
export const STOOL_H = 0.72;
/** The loungers stand two and two under a parasol of palm leaves, their feet to the sea. */
export const PARASOLS: readonly { u: number; v: number }[] = [{ u: -4.6, v: 11.5 }, { u: 0.4, v: 12 }, { u: 5.2, v: 11.6 }];
export const LOUNGERS: readonly Spot[] = PARASOLS.flatMap((p) => [-1, 1].map((s) => ({ u: p.u + s * 1.05, v: p.v - 0.1, yaw: 0 })));
/** How high a lounger's frame is (m); one sits on the pad on it. */
export const LOUNGER_H = 0.4;

/** All one can sit on, on the ground as `ground` has it: the server settles whose each is (seats/). */
export const strandSeats = (ground: (x: number, z: number) => number): NamedSeat[] =>
    [...LOUNGERS.map((s) => ({ ...s, h: LOUNGER_H + 0.1 })), ...STOOLS.map((s) => ({ ...s, h: STOOL_H }))].map((s, i) => {
        const x = MID.x + s.u, z = MID.z + s.v;
        return { x, z, y: ground(x, z), h: s.h, yaw: s.yaw, key: `room/strand/${i}` };
    });

/** The song's length (song.md), and how long he rests before he plays it again (s): round after round by the clock all share. */
export const SONG_S = 154.3, REST_S = 5;
/** When the round that is on at `now` began, or while he rests, when the next one begins (shared clock, ms). */
export function roundAt(now: number): number {
    const round = (SONG_S + REST_S) * 1000, at = Math.floor(now / round) * round;
    return now < at + SONG_S * 1000 ? at : at + round;
}

/** The song's beat (song.md): beats a second. */
export const BEAT = 113 / 60;
/** His hands on the keys `t` s into the song: how far to the side of the synth's middle each is (m) and how far up from the keys. */
export function hands(t: number): { rx: number; ry: number; lx: number; ly: number } {
    const at = (i: number, k: number) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
    // the right one: a note on most half beats, from one to the next in between; the left one a chord on every beat
    const move = (beat: number, k: number, wide: number, high: number) => {
        const i = Math.floor(beat), f = beat - i, a = at(i, k), b = at(i + 1, k), go = Math.min(1, Math.max(0, (f - 0.35) / 0.5));
        return { x: wide * (a + (b - a) * go * go * (3 - 2 * go)), y: high * Math.sin(Math.PI * f) };
    };
    const r = move(t * BEAT * 2, 1, 0.26, 0.055), l = move(t * BEAT, 2, 0.12, 0.07);
    return { rx: 0.06 + r.x, ry: r.y, lx: -0.34 + l.x, ly: l.y };
}

/** How loud the song is `d` m from the man (a player's wish: heard some way off as one comes out, louder as one walks up to him; 1 beside
 *  him, never gone while one is on the beach), how much of its treble the air leaves (Hz), and from which side it comes. */
export const songAt = (d: number) => 0.14 + 0.86 / (1 + (d / 7.5) ** 2);
export const songClear = (d: number) => 1500 + 14500 / (1 + (d / 8) ** 2);
export const songPan = (dx: number, dz: number, yaw: number) => { const d = Math.hypot(dx, dz); return d < 0.5 ? 0 : 0.7 * Math.min(1, d / 5) * (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d; };
