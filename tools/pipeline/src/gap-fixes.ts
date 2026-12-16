import type { XZ } from './osm.ts';

// Small pieces of ground in a town's middle that stay as they are though gaps.ts would pave them: a bed, a lawn or a
// thing a tile's author has made there. `at`: a point in the piece.
export const GAPS_LEFT: Record<string, { at: XZ; seen: string }> = {
};
