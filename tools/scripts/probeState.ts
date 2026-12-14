// What a script that plays the game (pnpm news picture, pnpm photos compare, pnpm perf) waits for: the
// ground round the player. In a town that is its tiles; between the towns, where there are none, the light
// ground's cells (AGENTS.md section 44). Pure, tested.

/** The part of `__elmhood.state()` these scripts read (`lightShown` is missing from a build before it). */
export type LoadState = { tilesLoaded: number; lightShown?: number };

/** How much ground is loaded: tiles and light cells together. */
export const groundLoaded = (s: LoadState): number => s.tilesLoaded + (s.lightShown ?? 0);
