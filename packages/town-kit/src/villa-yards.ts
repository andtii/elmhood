// What stands round the garden of a house nobody has looked at, and what its drive is laid with, in the words a seen garden is
// told in (looks-garden.ts). The street's side and the sides towards the neighbours are told apart, as in life: a dark fence to the
// street, a hedge, a low wall, or boulders with a hedge behind. apps/client/src/world/gardens/plan.ts lays it out. Pure, tested.
import { chance, weighted } from './house-look.ts';
import type { Boundary, Edging, Paving } from './looks-garden.ts';
import type { Era } from './villa-areas.ts';

/** `street`: towards the street; `sides`: towards the neighbours and behind; `drive`: is there one also where the house has no garage; `paving`: what a drive is laid with. */
export type HomeYard = { street?: Edging; sides?: Boundary; drive: boolean; paving: Paving };
type Mix<T> = readonly (readonly [T, number])[];

/** To the street, and what drives are laid with. By the 85 gardens seen in Street View in five tiles of Älmhult (looks.ts, December 2026):
 *  a fence 32 %, a hedge 25, a wall 20, boulders 15, nothing 7, bushes 1; drives of asphalt 32, slabs 19, gravel 16, blocks 9, none seen 24.
 *  To the street neighbours had the same in 25 % of the pairs, as often as chance gives (23): each home chooses for itself. Their drives
 *  were alike in 38 (chance: 23): there a home does as its neighbourhood does so often (HABIT).
 *  Count again when more are seen (`pnpm audit:town --alike`). */
export const STREET: Mix<'fence' | 'hedge' | 'wall' | 'stones' | 'shrubs' | 'open'> = [['fence', 32], ['hedge', 25], ['wall', 20], ['stones', 14], ['open', 7], ['shrubs', 2]];
const PAVINGS: Mix<Paving> = [['asphalt', 32], ['slabs', 19], ['gravel', 16], ['blocks', 9]];
const HABIT = 0.7;
/** Blocks came late, gravel is oldest: so much more or less of them. */
const PAVED: Partial<Record<Era, Partial<Record<Paving, number>>>> = { old: { gravel: 1.6, blocks: 0.5 }, new: { blocks: 3, gravel: 0.6 } };
/** Between the plots nobody has noted: a guess. */
const SIDES: Mix<'hedge' | 'fence' | 'open'> = [['hedge', 45], ['fence', 25], ['open', 30]];
/** Fences as seen: half of them black or nearly, some white, some brown, a few of bare wood. */
const FENCES: Mix<string> = [['#26282a', 11], ['#efeeea', 8], ['#1e1f21', 5], ['#6b4a35', 5], ['#3a2a22', 3], ['#8b8378', 2], ['#a98a62', 2], ['#a8483f', 1], ['#2f4a36', 1]];

/** The yard of the house `own` of this age in the neighbourhood `area`. */
export function yardOf(era: Era, area: string, own: string): HomeYard {
  const pick = <T>(what: string, m: Mix<T>) => weighted(m, chance(own, `yard ${what}`)), tall = chance(own, 'yard high'), often = (what: string, share: number) => chance(own, `yard ${what}`) < share;
  const hedge = { hedge: 0.9 + 1.1 * tall * tall }, fence = { fence: 0.7 + 0.2 * tall, colour: pick('colour', FENCES), ...(often('rails', 0.29) ? { rails: true as const } : {}) };
  const street = pick('street', STREET), sides = pick('sides', SIDES);
  return {
    street: street === 'fence' ? fence : street === 'hedge' ? hedge : street === 'wall' ? { wall: 0.35 + 0.45 * tall * tall, ...(often('behind', 0.13) ? { behind: 0.8 + 0.6 * tall } : {}) }
      : street === 'stones' ? { stones: 0.4 + 0.3 * tall, ...(often('behind', 0.57) ? { behind: 0.9 + 0.6 * tall } : {}) } : street === 'shrubs' ? { shrubs: 0.8 + 0.6 * tall } : undefined,
    sides: sides === 'hedge' ? hedge : sides === 'fence' ? fence : undefined,
    drive: often('drive', 0.7), paving: weighted(PAVINGS.map(([k, w]) => [k, w * (PAVED[era]?.[k] ?? 1)] as const), chance(often('habit', HABIT) ? `${area} ${era}` : own, 'yard paving')),
  };
}
