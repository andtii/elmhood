// What is left of the round through town (issue #891), street by street: how many homes have been looked at in life and how
// much of each, and how many are made up from their id alone. Pure; `pnpm audit:town --streets` prints it.
import { nearestOnSeg } from '../../packages/protocol/src/segment.ts';
import type { XZ } from '../../packages/protocol/src/street.ts';

export type Home = { id: string; tile: string; x: number; z: number; address?: string; /** a building.tsx */ hand: boolean; /** a line in looks.ts */ line: boolean; openings: boolean; garden: boolean };
export type StreetLeft = {
  street: string; homes: number; left: number; hand: number; line: number; openings: number; garden: number;
  /** the tiles its homes lie in with how many are left in each, the most first */
  tiles: [string, number][];
  /** a home in the middle of those left (or of all), and the point of the street before it */
  at: { x: number; z: number; from: XZ };
};
type Way = { name?: string; drivable: boolean; pts: XZ[] };

/** A home is of no street farther off than this (m). */
const FAR = 120;
export const NO_STREET = '(no street near)';

/** "Storgatan 12B" is on Storgatan; else the nearest named street. */
function streetOf(h: Home, ways: readonly Way[], names: ReadonlySet<string>): { name: string; from: XZ } {
  const said = h.address?.replace(/\s+\d.*$/, '');
  let best = { d: Infinity, name: NO_STREET, q: [h.x, h.z] as XZ }, own = { ...best };
  for (const w of ways) for (let i = 1; i < w.pts.length; i++) {
    const n = nearestOnSeg(h.x, h.z, w.pts[i - 1]!, w.pts[i]!);
    if (n.d < best.d && n.d < FAR) best = { d: n.d, name: w.name!, q: n.q };
    if (w.name === said && n.d < own.d) own = { d: n.d, name: w.name!, q: n.q };
  }
  const s = said && names.has(said) ? own : best;
  return { name: s.name, from: s.q };
}

/** Every street with a home on it, the one with most left first. */
export function streetsLeft(homes: readonly Home[], edges: readonly Way[]): StreetLeft[] {
  const ways = edges.filter((e) => e.drivable && e.name), names = new Set(ways.map((w) => w.name!)), by = new Map<string, { h: Home; from: XZ }[]>();
  for (const h of homes) {
    const s = streetOf(h, ways, names), l = by.get(s.name);
    if (l) l.push({ h, from: s.from }); else by.set(s.name, [{ h, from: s.from }]);
  }
  const count = (l: { h: Home }[], f: (h: Home) => boolean) => l.filter((o) => f(o.h)).length, made = (h: Home) => !h.hand && !h.line;
  return [...by].map(([street, l]): StreetLeft => {
    const rest = l.filter((o) => made(o.h)), of = rest.length ? rest : l, tiles = new Map<string, number>();
    for (const o of l) tiles.set(o.h.tile, (tiles.get(o.h.tile) ?? 0) + (made(o.h) ? 1 : 0));
    const mx = of.reduce((s, o) => s + o.h.x, 0) / of.length, mz = of.reduce((s, o) => s + o.h.z, 0) / of.length;
    const mid = of.reduce((a, b) => (Math.hypot(b.h.x - mx, b.h.z - mz) < Math.hypot(a.h.x - mx, a.h.z - mz) ? b : a));
    return {
      street, homes: l.length, left: rest.length, hand: count(l, (h) => h.hand), line: count(l, (h) => h.line && !h.hand), openings: count(l, (h) => h.openings && !h.hand), garden: count(l, (h) => h.garden && !h.hand),
      tiles: [...tiles].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), at: { x: mid.h.x, z: mid.h.z, from: mid.from },
    };
  }).sort((a, b) => b.left - a.left || b.homes - a.homes || a.street.localeCompare(b.street, 'sv'));
}
