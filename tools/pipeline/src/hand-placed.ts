// What the pipeline would put in the streets (street-things.ts) but leaves to a tile furnished by hand: things its
// tile.tsx or a building.tsx places itself. Everything else the pipeline places stays, also in such a tile.
// An author who places one of them asks for a line here in the claim's notes (AGENTS.md, section 28).
import type { XZ } from './osm.ts';
import type { Thing } from './street-things.ts';

export type HandPlaced = {
  tile: string; k: Thing['k'];
  /** where the pipeline puts it: the thing of this kind nearest here, within REACH */
  at: XZ;
  /** the file in the tile's folder that places what stands there instead */
  by: string;
  /** what that is */
  instead: string;
};
export const REACH = 4;

export const HAND_PLACED: HandPlaced[] = [
  { tile: '+0_-1', k: 'shelter', at: [73.17, 41.4], by: 'buildings/w554354771/building.tsx', instead: 'the bus terminal\'s long canopy' },
  { tile: '+0_-1', k: 'rack', at: [44.92, 91.98], by: 'street.ts', instead: 'the bicycle hoops at (54, 83.6), by the same door' },
  { tile: '+4_+0', k: 'rack', at: [1225.15, -101.23], by: 'tile.tsx', instead: 'the six hoops before the swimming hall, 10 m away' },
  { tile: '+0_+0', k: 'rack', at: [88.43, -104.56], by: 'buildings/w378370298/building.tsx', instead: 'the blue door, which the stand would stand in front of' },
];

/** The things that are the pipeline's to place, and the entries that match none of them (they say nothing any more). */
export function withoutHandPlaced(things: Thing[], entries: HandPlaced[]): { things: Thing[]; unmatched: HandPlaced[] } {
  const gone = new Set<Thing>(), unmatched: HandPlaced[] = [];
  for (const e of entries) {
    const d = (t: Thing) => Math.hypot(t.p[0] - e.at[0], t.p[1] - e.at[1]);
    const [t] = things.filter((t) => t.k === e.k && !gone.has(t) && d(t) < REACH).sort((a, b) => d(a) - d(b));
    if (t) gone.add(t); else unmatched.push(e);
  }
  return { things: things.filter((t) => !gone.has(t)), unmatched };
}
