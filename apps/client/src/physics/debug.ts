// Hooks for headless checks (exposed as window.__physics by physics/loop.ts in
// `pnpm dev`), and cheap event counters. No dependencies, so plain modules and tests can use it.
import type RAPIER from '@dimforge/rapier3d-compat';

/** The read-only probe hooks (src/probe.ts) are on: `?probe=1` in the URL, or `pnpm dev`. */
export const PROBE: boolean = !!import.meta.env?.DEV
    || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('probe') === '1');

export const debug: {
    place?: (x: number, y: number, z: number) => void;
    world?: () => RAPIER.World | null;
    /** counts of player events: carrier get-on / get-off, knocks, push-outs */
    events: Record<string, number>;
    player?: () => unknown;
    turn?: (yaw: number) => void;
    props?: () => { id: number; kind: string; x: number; y: number; z: number; awake: boolean; owner: number; remote: boolean }[];
    onTick?: (phase: 'pre' | 'post', fn: (dt: number, world: RAPIER.World) => void) => () => void;
} = { events: {} };

/** Count an event (read by headless checks and tests). */
export const count = (k: string) => { debug.events[k] = (debug.events[k] ?? 0) + 1; };
