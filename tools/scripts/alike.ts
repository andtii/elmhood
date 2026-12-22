// How alike neighbours are, in the homes seen in life (looks.ts) and in those the game makes up: what town-kit's villa-areas.ts
// sets its HABIT and its shares by. Colours are compared by family, as nobody sees the same shade twice. Pure;
// `pnpm audit:town --alike` prints it.

import type { GenBuilding, SeenGarden } from '../../packages/town-kit/src/index.ts';

/** A home's traits; what nobody has said of a seen one is left out. */
export type Traits = { roof?: string; wall?: string; make?: string; porch?: string; windows?: string; garage?: string; street?: string; sides?: string; drive?: string };
export type Alike = { x: number; z: number; row?: string; traits: Traits };
export const TRAITS = ['roof', 'wall', 'make', 'porch', 'windows', 'garage', 'street', 'sides', 'drive'] as const;


const LINES = ['hedge', 'fence', 'wall', 'stones', 'shrubs', 'bed'] as const;
const kind = (s: object | undefined) => LINES.find((k) => s && k in s) ?? 'open';
/** What a seen garden has: the most of what runs along the street (drives and paths apart), what a side of it has, and what its drive is laid with. */
export function gardenTraits(g: SeenGarden): Pick<Traits, 'street' | 'sides' | 'drive'> {
  const along = new Map<string, number>();
  for (const s of g.street ?? []) if (!('drive' in s) && !('path' in s)) along.set(kind(s), (along.get(kind(s)) ?? 0) + s.m);
  const drive = g.street?.find((s) => 'drive' in s);
  return { street: [...along].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'open', sides: [kind(g.left), kind(g.right)].sort((a) => (a === 'open' ? 1 : -1))[0], drive: drive && 'drive' in drive ? drive.drive : 'none' };
}

/** The same of a made-up one (villa-yards.ts). */
export const yardTraits = (b: Pick<GenBuilding, 'yard' | 'garageDoor' | 'carport'>): ReturnType<typeof gardenTraits> =>
  ({ street: kind(b.yard?.street), sides: kind(b.yard?.sides), drive: b.yard && (b.yard.drive || b.garageDoor || b.carport) ? b.yard.paving : 'none' });

/** A colour's family by eye, of a wall or (`roof`) a roof. */
export function family(hex: string, roof = false): string {
  const n = parseInt(hex.slice(1), 16), [r, g, b] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255], most = Math.max(r, g, b), least = Math.min(r, g, b);
  const light = (most + least) / 2, strong = most - least, hue = strong === 0 ? 0 : 60 * (most === r ? ((g - b) / strong + 6) % 6 : most === g ? (b - r) / strong + 2 : (r - g) / strong + 4);
  if (roof) return strong < 0.07 ? (light < 0.62 ? 'dark' : 'light') : hue < 50 || hue > 330 ? (light < 0.24 || strong < 0.13 ? 'brown' : 'red') : 'dark';
  if (light > 0.8 || (light > 0.72 && strong < 0.12)) return strong > 0.17 ? 'yellow' : 'white';
  if (strong < 0.09) return light < 0.3 ? 'black' : 'grey';
  if (hue < 18 || hue > 330) return 'red';
  if (hue < 62) return light > (hue < 33 ? 0.6 : 0.5) ? 'yellow' : 'brown';
  return hue < 170 ? 'green' : 'blue';
}

/** Of a home's nearest neighbours, so many, no farther than this (m). */
const NEAREST = 3, NEAR = 45;
export type Count = { trait: string; pairs: number; same: number; /** what chance alone would give */ chance: number; shares: [string, number][] };
/** For each trait: in how many of the pairs of neighbours it is the same (0..1), and what the homes have. */
export function alike(homes: readonly Alike[]): Count[] {
  return TRAITS.map((trait) => {
    const known = homes.filter((h) => h.traits[trait] !== undefined), shares = [...Map.groupBy(known, (h) => h.traits[trait]!)].map(([k, l]): [string, number] => [k, l.length / known.length]).sort((a, b) => b[1] - a[1]);
    let pairs = 0, same = 0;
    for (const h of known) for (const [o] of known.filter((o) => o !== h && !(h.row && o.row === h.row)).map((o) => [o, Math.hypot(o.x - h.x, o.z - h.z)] as const).filter(([, d]) => d < NEAR).sort((a, b) => a[1] - b[1]).slice(0, NEAREST)) {
      pairs++;
      if (o.traits[trait] === h.traits[trait]) same++;
    }
    return { trait, pairs, same: pairs ? same / pairs : 0, chance: shares.reduce((s, [, p]) => s + p * p, 0), shares };
  });
}
