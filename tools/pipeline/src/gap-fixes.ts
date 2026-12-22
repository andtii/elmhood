import type { XZ } from './osm.ts';

// Small pieces of ground in a town's middle that stay as they are though gaps.ts would pave them: a bed, a lawn or a
// thing a tile's author has made there. `at`: a point in the piece.
export const GAPS_LEFT: Record<string, { at: XZ; seen: string }> = {
};

/** Where the islands in a car park (gaps.ts, `islands`) are paved, not grass. `ring`: round them. */
export const ISLANDS_PAVED: { ring: XZ[]; seen: string }[] = [
    { ring: [[1500, 60], [1500, 30], [1540, -20], [1585, -50], [1640, -90], [1690, -90], [1690, -60], [1610, -15], [1560, 5]],
        seen: "IKEA's car park, the ends of the rows along the drive before the store: small grey blocks inside a kerb (Street View, October 2019)" },
];
