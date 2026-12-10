// The bird flocks being drawn now (Birds.tsx keeps these up to date), for the sounds they make
// (ambience/Ambience.tsx).
import type { Flock } from './birds.ts';

/** Per loaded tile. */
export const liveFlocks = new Map<string, Flock[]>();
/** Flocks this player flushed: during which move, and when (birdPose's `scare`). */
export const scaredFlocks = new Map<string, { k: number; at: number }>();
