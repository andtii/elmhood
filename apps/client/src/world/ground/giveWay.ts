// Who gives way where streets meet, for the towns' streets (tools/pipeline/src/streets.ts, which paints and signs it) and
// for the roads between them (light/countrySigns.ts). Pure, and imports nothing: the pipeline reads it too.

/** Road classes that carry traffic, as packages/traffic's graph.ts ranks them. */
export const RANK: Record<string, number> = { motorway: 7, trunk: 6, primary: 5, primary_link: 4, secondary: 4, secondary_link: 3,
  tertiary: 3, tertiary_link: 2, unclassified: 2, residential: 1, road: 1, living_street: 0 };
/** Streets of this class and up have priority over smaller ones that meet them. */
export const MAIN = 3;

/** One way out of a junction: its road's class (RANK), is it part of a roundabout, does traffic come in on it? */
export type Arm = { rank: number; round: boolean; inward: boolean };

/** The arms of a junction that give way, and those they give way to: a smaller street into a main one that goes on past
 *  it, and every way into a roundabout. Null: nobody does by the map. */
export function givingWay<A extends Arm>(arms: readonly A[]): { yields: A[]; main: A[] } | null {
  if (arms.length < 3) return null;
  const round = arms.filter((a) => a.round), top = Math.max(...arms.map((a) => a.rank));
  const main = round.length >= 2 ? round : arms.filter((a) => a.rank === top);
  if (main.length < 2 || (!round.length && top < MAIN)) return null;
  return { yields: arms.filter((a) => a.inward && !main.includes(a)), main };
}
