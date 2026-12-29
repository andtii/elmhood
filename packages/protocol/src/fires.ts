// The fireplaces one can light (docs/agents/88-grill.md): where they are, how long a fire burns, and what is said of them.
// The server (server/src/fires.velt) keeps till when each burns, so everybody sees the same fire.
//
// Written as plain TypeScript that the Velt server compiles too (like bodies.ts).

/** `id`: its name on the wire; `x`, `z`: its middle; `open`: which way from it lies the gap one comes in by (radians from east
 *  towards south), the benches stand round the rest. */
export type FirePlace = { id: string; x: number; z: number; open: number };
export const FIRE_PLACES: FirePlace[] = [
  // by the path from Strandvägen along Möckeln, where a player who knows the place says there is one; how it looks is a guess
  { id: 'strandvagen', x: 501.4, z: -2803.3, open: 1.02 },
];

/** How long a fire burns once lit (ms), the last of it dying down. */
export const FIRE_MS = 600000;
/** It takes so long to catch, and to die down (ms). */
export const FIRE_CATCH = 5000;
export const FIRE_FADE = 90000;
/** How near its middle one has to be to light it (m); the server takes it from FIRE_SLACK farther. */
export const FIRE_REACH = 2.3;
export const FIRE_SLACK = 4;

/** A fire that burns, till `until` (ms, the server's clock). */
export type Fire = { place: string; until: number };
/** Client -> server: light the one at `place`. */
export type FireMsg = { type: 'fire'; place: string };
/** Server -> client: every fire that has been lit, when one is, and to whoever comes. */
export type FiresMsg = { type: 'fires'; list: Fire[] };

/** How strongly a fire burns at `now`, 0..1. */
export function fireAt(until: number, now: number): number {
  const left = until - now;
  if (left <= 0 || left > FIRE_MS + FIRE_CATCH) {
    return 0;
  }
  return Math.min(1, Math.min((FIRE_MS - left) / FIRE_CATCH + 0.05, left / FIRE_FADE));
}
