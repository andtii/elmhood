// The map's sports pitches (leisure=pitch) as what stands on them needs them (town/play.gen.json, build-play.ts): each a box, and what is
// played on it. One the map doesn't say the game of, or that isn't a box, is left out. Pure.
import { r2 } from '../../../packages/protocol/src/num.ts';
import { areaOf } from './play.ts';
import type { OsmArea, XZ } from './osm.ts';

/** What a pitch is laid with, when it isn't grass. */
export type Court = 'asphalt' | 'court' | 'clay';
/** `s`: f football, b basketball, t tennis (more than one: `fb`); `on`: not on grass; its middle, the way its long side runs, half its length and half its width (m). */
export type PitchBox = { id: string; s: string; on?: Court; at: [x: number, z: number, angle: number, hl: number, hw: number] };

/** The smallest box round a ring. */
export function boxOf(r: readonly XZ[]): PitchBox['at'] {
  let best: PitchBox['at'] | null = null;
  r.forEach((p, i) => {
    const q = r[(i + 1) % r.length]!, a = Math.atan2(q[1] - p[1], q[0] - p[0]), c = Math.cos(a), s = Math.sin(a), us = r.map((e) => e[0] * c + e[1] * s), vs = r.map((e) => e[1] * c - e[0] * s);
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)], [u, v, hu, hv] = [(u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2, (v1 - v0) / 2];
    if (best && hu * hv > best[3] * best[4] - 0.05) return;
    const long = hu >= hv, turned = long ? a : a + Math.PI / 2;
    // (one of the two ways it can be said: -90° to 90°)
    best = [u * c - v * s, u * s + v * c, Math.atan(Math.tan(turned)), long ? hu : hv, long ? hv : hu];
  });
  return best!.map(r2) as PitchBox['at'];
}

const LETTER: Record<string, string> = { soccer: 'f', football: 'f', basketball: 'b', tennis: 't' };

const SAID: Record<string, Court | 'grass'> = { asphalt: 'asphalt', concrete: 'asphalt', paved: 'asphalt', acrylic: 'court', tartan: 'court', clay: 'clay', gravel: 'clay', fine_gravel: 'clay', grass: 'grass', artificial_turf: 'grass' };
/** Where the map doesn't say: tennis is played on red clay, basketball on asphalt, football by itself on grass (a guess). */
const courtOf = (s: string, surface: string | undefined): Court | 'grass' => SAID[surface ?? ''] ?? (s === 'f' ? 'grass' : s.includes('b') ? 'asphalt' : 'clay');

export function pitchesOf(areas: readonly Pick<OsmArea, 'id' | 'tags' | 'outer'>[]): PitchBox[] {
  return areas.flatMap(({ id, tags, outer }) => {
    const games = new Set((tags.sport ?? '').split(';').map((s) => LETTER[s.trim()] ?? '')), s = [...'fbt'].filter((l) => games.has(l)).join('');
    if (tags.leisure !== 'pitch' || !s) return [];
    const at = boxOf(outer), on = courtOf(s, tags.surface);
    return areaOf(outer) > 0.9 * 4 * at[3] * at[4] ? [{ id, s, ...(on === 'grass' ? {} : { on }), at }] : [];
  }).sort((a, b) => (a.id < b.id ? -1 : 1));
}
